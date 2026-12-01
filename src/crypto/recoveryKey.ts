/**
 * Per-install recovery key — replaces the old global master password.
 *
 * The old design wrapped every install's Vault Key under ONE master
 * password baked into the APK (app.config extra → readable by anyone who
 * unzips the APK). That was a shared backdoor across all users and could
 * never ship publicly.
 *
 * Now each install generates its own 120-bit random recovery key at setup,
 * shows it to the user exactly once, and wraps the Vault Key under it in
 * the "master" slot. Nobody else — including NAVICORE — can recover a
 * vault. Lose both the password and the recovery key and the data is gone,
 * which is the honest guarantee for an encryption app.
 *
 * Format: Crockford Base32, 24 chars, shown as 6 groups of 4
 * (e.g. 7KQ2-M9XA-...). Crockford avoids I/L/O/U so handwritten keys are
 * unambiguous; normalize() maps the common look-alikes back.
 *
 * Pure functions only (no React Native imports) so they run under Node in
 * scripts/crypto-selftest.mjs.
 */

const ALPHABET = '0123456789ABCDEFGHJKMNPQRSTVWXYZ';
export const RECOVERY_KEY_BYTES = 15; // 120 bits → exactly 24 base32 chars
export const RECOVERY_KEY_CHARS = 24;
const GROUP = 4;

export function encodeRecoveryKey(bytes: Uint8Array): string {
  if (bytes.length !== RECOVERY_KEY_BYTES) {
    throw new Error(`Recovery key must be ${RECOVERY_KEY_BYTES} bytes`);
  }
  let bits = 0;
  let value = 0;
  let out = '';
  for (let i = 0; i < bytes.length; i++) {
    value = (value << 8) | bytes[i];
    bits += 8;
    while (bits >= 5) {
      out += ALPHABET[(value >>> (bits - 5)) & 31];
      bits -= 5;
    }
    value &= (1 << bits) - 1;
  }
  return out; // 120 bits / 5 = 24 chars, no remainder
}

/** Canonical form fed to scrypt: uppercase, no separators, look-alikes mapped. */
export function normalizeRecoveryKey(input: string): string | null {
  const cleaned = input
    .toUpperCase()
    .replace(/[\s\-_]/g, '')
    .replace(/O/g, '0')
    .replace(/[IL]/g, '1');
  if (cleaned.length !== RECOVERY_KEY_CHARS) return null;
  for (const ch of cleaned) {
    if (!ALPHABET.includes(ch)) return null;
  }
  return cleaned;
}

/** Display form: XXXX-XXXX-XXXX-XXXX-XXXX-XXXX */
export function formatRecoveryKey(canonical: string): string {
  const groups: string[] = [];
  for (let i = 0; i < canonical.length; i += GROUP) {
    groups.push(canonical.slice(i, i + GROUP));
  }
  return groups.join('-');
}
