import * as GuardKeyManager from './guardKeyManager';
import * as SecureVaultStore from './secureVaultStore';
import { RECOVERY_VERSION_KEY, recoverySecretFor } from './passwordMaterial';
import { randomBytes } from './randomBytes';
import { RECOVERY_KEY_BYTES, encodeRecoveryKey, formatRecoveryKey } from './recoveryKey';

export type UnlockResult =
  | { type: 'success'; vaultKey: Buffer; mustChangePassword: boolean }
  | { type: 'wrongCredential' }
  | { type: 'invalidFormat' }
  | { type: 'notSetUp' };

export async function isSetUp(): Promise<boolean> {
  return SecureVaultStore.isSetupComplete();
}

/**
 * Generates a fresh per-install recovery key, wraps the Vault Key under it
 * (replacing whatever recovery slot existed — including a legacy
 * master-password slot), and marks it un-acknowledged until the user
 * confirms they saved it. Returns the display-formatted key; it is never
 * persisted in plaintext.
 */
export async function issueRecoveryKey(vaultKey: Buffer): Promise<string> {
  const canonical = encodeRecoveryKey(randomBytes(RECOVERY_KEY_BYTES));
  const slot = await GuardKeyManager.createMasterSlot(canonical, vaultKey);
  await SecureVaultStore.setRecoveryKeyAcknowledged(false);
  await SecureVaultStore.saveRecoverySlot(slot, RECOVERY_VERSION_KEY);
  await SecureVaultStore.deleteLegacyRecoveryEmail();
  return formatRecoveryKey(canonical);
}

/**
 * Called after every successful unlock. Returns a NEW recovery key to show
 * if the vault still uses the legacy master-password slot, or if a
 * previously issued key was never confirmed as saved. Otherwise null.
 */
export async function recoveryKeyToIssue(vaultKey: Buffer): Promise<string | null> {
  const version = await SecureVaultStore.getRecoveryVersion();
  const acknowledged = await SecureVaultStore.isRecoveryKeyAcknowledged();
  if (version === RECOVERY_VERSION_KEY && acknowledged) return null;
  return issueRecoveryKey(vaultKey);
}

export async function acknowledgeRecoveryKey(): Promise<void> {
  await SecureVaultStore.setRecoveryKeyAcknowledged(true);
}

/** Called once, on first launch. Returns the Vault Key and its recovery key. */
export async function setupVault(
  userPassword: string
): Promise<{ vaultKey: Buffer; recoveryKey: string }> {
  const alreadySetUp = await SecureVaultStore.isSetupComplete();
  if (alreadySetUp) throw new Error('Vault already set up on this device');

  const vaultKey = GuardKeyManager.generateVaultKey();
  await SecureVaultStore.getOrCreateInstallSalt();
  const userSlot = await GuardKeyManager.createUserSlot(userPassword, vaultKey);
  await SecureVaultStore.saveUserSlot(userSlot);
  const recoveryKey = await issueRecoveryKey(vaultKey);
  await SecureVaultStore.setForcePasswordChange(false);
  await SecureVaultStore.markSetupComplete();
  return { vaultKey, recoveryKey };
}

export async function unlockWithPassword(password: string): Promise<UnlockResult> {
  const slot = await SecureVaultStore.loadUserSlot();
  if (!slot) return { type: 'notSetUp' };

  const vk = await GuardKeyManager.tryUnlock(password, slot);
  if (!vk) return { type: 'wrongCredential' };

  const mustChangePassword = await SecureVaultStore.isPasswordChangeForced();
  return { type: 'success', vaultKey: vk, mustChangePassword };
}

/**
 * Accepts the per-install recovery key (1.1.0+ vaults) or, for vaults
 * created by older builds that haven't been migrated yet, the old master
 * password. Either way the user must set a new password immediately.
 */
export async function unlockWithRecoveryInput(input: string): Promise<UnlockResult> {
  const slot = await SecureVaultStore.loadRecoverySlot();
  if (!slot) return { type: 'notSetUp' };

  const version = await SecureVaultStore.getRecoveryVersion();
  const installSalt = await SecureVaultStore.getOrCreateInstallSalt();
  const resolved = recoverySecretFor(input, version, installSalt);
  if (!resolved.ok) return { type: 'invalidFormat' };

  const vk = await GuardKeyManager.tryUnlock(resolved.secret, slot);
  if (!vk) return { type: 'wrongCredential' };

  // Flip both flags immediately so an app kill can't skip them:
  // - forced password change on every unlock until a new password is set
  // - the recovery key is ONE-TIME USE: marking it un-acknowledged makes
  //   the next afterUnlock() wrap the Vault Key under a brand-new key,
  //   which overwrites (and so permanently invalidates) the one just used.
  await SecureVaultStore.setForcePasswordChange(true);
  await SecureVaultStore.setRecoveryKeyAcknowledged(false);
  return { type: 'success', vaultKey: vk, mustChangePassword: true };
}

export async function isPasswordChangeForced(): Promise<boolean> {
  return SecureVaultStore.isPasswordChangeForced();
}

/** MUST be called right after a recovery unlock, before anything else is reachable. */
export async function rotatePassword(vaultKey: Buffer, newPassword: string): Promise<void> {
  const newSlot = await GuardKeyManager.rotateUserSlot(newPassword, vaultKey);
  await SecureVaultStore.saveUserSlot(newSlot);
  await SecureVaultStore.setForcePasswordChange(false);
}
