// Runs the app's actual crypto modules (src/crypto/*.ts) under Node 22.18+.
//   node scripts/crypto-selftest.mjs
import { register } from 'node:module';
import { Buffer } from 'node:buffer';
import assert from 'node:assert/strict';

register('./crypto-selftest-hooks.mjs', import.meta.url);
globalThis.Buffer ??= Buffer;

const km = await import('../src/crypto/guardKeyManager.ts');
const rk = await import('../src/crypto/recoveryKey.ts');
const pm = await import('../src/crypto/passwordMaterial.ts');
const { randomBytes } = await import('../src/crypto/randomBytes.ts');

let passed = 0;
const ok = (name) => {
  passed++;
  console.log(`PASS  ${name}`);
};

// 1. Recovery key encode/format/normalize
for (let i = 0; i < 200; i++) {
  const canonical = rk.encodeRecoveryKey(randomBytes(rk.RECOVERY_KEY_BYTES));
  assert.equal(canonical.length, 24);
  assert.match(canonical, /^[0-9A-HJKMNP-TV-Z]{24}$/);
  const shown = rk.formatRecoveryKey(canonical);
  assert.match(shown, /^([0-9A-Z]{4}-){5}[0-9A-Z]{4}$/);
  assert.equal(rk.normalizeRecoveryKey(shown), canonical);
  assert.equal(rk.normalizeRecoveryKey(' ' + shown.toLowerCase().replace(/-/g, ' ') + ' '), canonical);
}
ok('recovery key: 200 random keys round-trip through format/normalize');

assert.equal(rk.encodeRecoveryKey(new Uint8Array(15)), '0'.repeat(24));
assert.equal(rk.encodeRecoveryKey(new Uint8Array(15).fill(255)), 'Z'.repeat(24));
assert.equal(rk.normalizeRecoveryKey('OOOO-IIII-LLLL-0000-0000-0000'), '000011111111000000000000');
assert.equal(rk.normalizeRecoveryKey('ABCD-EFGH'), null);
assert.equal(rk.normalizeRecoveryKey('UUUU-UUUU-UUUU-UUUU-UUUU-UUUU'), null);
ok('recovery key: known vectors, look-alike mapping, invalid input rejected');

// 2. Slot wrap/unwrap with user password and recovery key
const vk = km.generateVaultKey();
const userSlot = await km.createUserSlot('correct horse battery', vk);
assert.deepEqual(Buffer.from(await km.tryUnlock('correct horse battery', userSlot)), vk);
assert.equal(await km.tryUnlock('wrong password', userSlot), null);
ok('user slot: correct password unwraps VK, wrong password rejected');

const canonical = rk.encodeRecoveryKey(randomBytes(rk.RECOVERY_KEY_BYTES));
const recSlot = await km.createMasterSlot(canonical, vk);
const typed = rk.formatRecoveryKey(canonical).toLowerCase();
const r1 = pm.recoverySecretFor(typed, pm.RECOVERY_VERSION_KEY, 'AAAAAAAAAAAAAAAAAAAAAA==');
assert.equal(r1.ok, true);
assert.deepEqual(Buffer.from(await km.tryUnlock(r1.secret, recSlot)), vk);
const other = rk.formatRecoveryKey(rk.encodeRecoveryKey(randomBytes(15)));
const r2 = pm.recoverySecretFor(other, pm.RECOVERY_VERSION_KEY, 'AAAAAAAAAAAAAAAAAAAAAA==');
assert.equal(await km.tryUnlock(r2.secret, recSlot), null);
assert.deepEqual(pm.recoverySecretFor('not a key', pm.RECOVERY_VERSION_KEY, 'AAAA'), { ok: false, reason: 'invalidFormat' });
ok('recovery slot (v2): typed key (lowercase) unwraps VK, other key rejected, bad format short-circuits');

// 2b. One-time use: re-wrapping under a new key kills the old key
const nextKey = rk.encodeRecoveryKey(randomBytes(rk.RECOVERY_KEY_BYTES));
const rotatedSlot = await km.createMasterSlot(nextKey, vk);
assert.equal(await km.tryUnlock(r1.secret, rotatedSlot), null);
assert.deepEqual(Buffer.from(await km.tryUnlock(nextKey, rotatedSlot)), vk);
ok('recovery rotation: used key rejected by replacement slot, new key unwraps VK');

// 3. Legacy (pre-1.1.0) master-password slot still recoverable without any secret in the app
const installSalt = pm.generateInstallSalt();
const legacySlot = await km.createMasterSlot(pm.combineWithInstallSalt('old-master-pw', installSalt), vk);
const r3 = pm.recoverySecretFor('old-master-pw', null, installSalt);
assert.deepEqual(Buffer.from(await km.tryUnlock(r3.secret, legacySlot)), vk);
assert.equal(await km.tryUnlock(pm.recoverySecretFor('guess', null, installSalt).secret, legacySlot), null);
ok('legacy slot (v1): old master password + install salt still unwraps; wrong guess rejected');

// 4. Slot serialization unchanged (existing installs keep working)
const { serializeSlot, deserializeSlot } = await import('../src/crypto/wrappedKeySlot.ts');
const roundTripped = deserializeSlot(serializeSlot(userSlot));
assert.deepEqual(Buffer.from(await km.tryUnlock('correct horse battery', roundTripped)), vk);
ok('slot JSON serialization round-trips');

// 5. Installed @noble/hashes scrypt matches RFC 7914 test vector (guards library upgrades)
const { scryptAsync } = await import('@noble/hashes/scrypt');
const rfc = await scryptAsync('password', 'NaCl', { N: 1024, r: 8, p: 16, dkLen: 64 });
assert.equal(
  Buffer.from(rfc).toString('hex'),
  'fdbabe1c9d3472007856e7190d01e9fe7c6ad7cbc8237830e77376634b3731622eaf30d92e22a3886ff109279d9830dac727afb94a83ee6d8360cbdfa2cc0640'
);
ok('scrypt matches RFC 7914 vector');

console.log(`\n${passed} checks passed`);
