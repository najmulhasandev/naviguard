import { randomBytes } from './randomBytes';
import { normalizeRecoveryKey } from './recoveryKey';

const INSTALL_SALT_LENGTH_BYTES = 16;

/** Recovery-slot format markers stored in SecureStore. */
export const RECOVERY_VERSION_LEGACY_MASTER = '1'; // pre-1.1.0: global master password + install salt
export const RECOVERY_VERSION_KEY = '2'; // 1.1.0+: per-install recovery key

export function generateInstallSalt(): string {
  return randomBytes(INSTALL_SALT_LENGTH_BYTES).toString('base64');
}

/**
 * LEGACY ONLY (vaults created before 1.1.0). Old builds wrapped the
 * recovery slot under `masterPassword + hex(installSalt)`. The app no
 * longer contains any master password — but a user who still holds the
 * old one can type it, and this rebuilds the same scrypt input so their
 * vault stays recoverable until it's migrated to a recovery key.
 */
export function combineWithInstallSalt(masterPasswordInput: string, installSaltBase64: string): string {
  const saltHex = Buffer.from(installSaltBase64, 'base64').toString('hex');
  return masterPasswordInput + saltHex;
}

export type RecoverySecret =
  | { ok: true; secret: string }
  | { ok: false; reason: 'invalidFormat' };

/**
 * Turns what the user typed on the recovery screen into the exact secret
 * the stored recovery slot was wrapped under, based on that slot's version.
 */
export function recoverySecretFor(
  input: string,
  slotVersion: string | null,
  installSaltBase64: string
): RecoverySecret {
  if (slotVersion === RECOVERY_VERSION_KEY) {
    const canonical = normalizeRecoveryKey(input);
    return canonical ? { ok: true, secret: canonical } : { ok: false, reason: 'invalidFormat' };
  }
  // No version marker = vault created by a pre-1.1.0 build.
  return { ok: true, secret: combineWithInstallSalt(input, installSaltBase64) };
}
