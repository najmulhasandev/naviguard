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

// 6. NVG2 chunked streaming format (vault + lock/unlock of large files)
const sc = await import('../src/crypto/streamCipher.ts');
const fk = randomBytes(32);
async function enc(plain, chunk) {
  const w = sc.bufferWriter();
  await sc.encryptStream(fk, randomBytes(8), sc.bufferReader(plain), w, undefined, chunk);
  return w.result();
}
async function dec(cipher, key = fk) {
  const w = sc.bufferWriter();
  await sc.decryptStream(key, sc.bufferReader(cipher), w);
  return w.result();
}
for (const [len, chunk] of [[0, 1024], [1, 1024], [1024, 1024], [1025, 1024], [5000, 1024], [3 * 512 * 1024 + 7, undefined]]) {
  const plain = randomBytes(len);
  const c = await enc(plain, chunk);
  assert.equal(c.length, sc.encryptedSize(len, chunk ?? sc.DEFAULT_CHUNK_SIZE));
  assert.notEqual(sc.parseHeader(c), null);
  assert.deepEqual(Buffer.from(await dec(c)), Buffer.from(plain));
}
ok('NVG2: round-trip at empty / 1 byte / exact chunk / chunk+1 / multi-chunk / 1.5 MiB');

const plain6 = randomBytes(5000);
const c6 = await enc(plain6, 1024);
const rejects = async (bytes, why, key) => {
  await assert.rejects(() => dec(bytes, key), undefined, why);
};
const flipped = Uint8Array.from(c6);
flipped[flipped.length - 20] ^= 1;
await rejects(flipped, 'bit flip');
await rejects(c6.subarray(0, c6.length - (5000 % 1024 + 16)), 'dropped final chunk at boundary');
await rejects(c6.subarray(0, c6.length - 3), 'partial final chunk');
const hdr = sc.NVG2_HEADER_LEN, cl = 1024 + 16;
const swapped = Uint8Array.from(c6);
swapped.set(c6.subarray(hdr + cl, hdr + 2 * cl), hdr);
swapped.set(c6.subarray(hdr, hdr + cl), hdr + cl);
await rejects(swapped, 'reordered chunks');
const hdrTamper = Uint8Array.from(c6);
hdrTamper[hdr - 1] ^= 1;
await rejects(hdrTamper, 'header tamper');
await rejects(c6, 'wrong key', randomBytes(32));
const appended = new Uint8Array(c6.length + 5);
appended.set(c6);
await rejects(appended, 'trailing garbage');
assert.equal(sc.parseHeader(randomBytes(64)), null);
ok('NVG2: bit flip, truncation, chunk reorder, header tamper, wrong key, trailing bytes all rejected');

// Zeroed session key (auto-lock mid-job) must abort, never produce output.
await assert.rejects(() => sc.encryptStream(new Uint8Array(32), randomBytes(8), sc.bufferReader(plain6), sc.bufferWriter()));
const live = Uint8Array.from(fk);
const wz = sc.bufferWriter();
const job = sc.encryptStream(live, randomBytes(8), sc.bufferReader(plain6), wz, undefined, 1024);
live.fill(0); // simulate lockAndClearSession while the job is running
await job;
assert.deepEqual(Buffer.from(await dec(wz.result())), Buffer.from(plain6));
ok('NVG2: zeroed key rejected; zeroing the session key mid-job does not corrupt output');

console.log(`\n${passed} checks passed`);
