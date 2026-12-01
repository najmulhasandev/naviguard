import * as SecureStore from 'expo-secure-store';
import { deserializeSlot, serializeSlot, type WrappedKeySlot } from './wrappedKeySlot';
import { generateInstallSalt } from './passwordMaterial';

const KEY_INSTALL_SALT = 'naviguard_install_salt';
const KEY_USER_SLOT = 'naviguard_user_slot';
// Storage key name kept from pre-1.1.0 builds so existing vaults migrate in
// place. It now holds the RECOVERY slot (per-install recovery key).
const KEY_RECOVERY_SLOT = 'naviguard_master_slot';
const KEY_RECOVERY_VERSION = 'naviguard_recovery_version';
const KEY_RECOVERY_ACK = 'naviguard_recovery_ack';
const KEY_SETUP_COMPLETE = 'naviguard_setup_complete';
const KEY_FORCE_PW_CHANGE = 'naviguard_force_pw_change';
const KEY_LANGUAGE = 'naviguard_language';
// Pre-1.1.0 builds collected an email for manual recovery. No longer
// collected; deleted from the device on first unlock after upgrade.
const KEY_LEGACY_RECOVERY_EMAIL = 'naviguard_recovery_email';

// expo-secure-store values are individually Keystore-encrypted on Android —
// no plaintext ever hits disk.

export async function getOrCreateInstallSalt(): Promise<string> {
  const existing = await SecureStore.getItemAsync(KEY_INSTALL_SALT);
  if (existing) return existing;
  const fresh = generateInstallSalt();
  await SecureStore.setItemAsync(KEY_INSTALL_SALT, fresh);
  return fresh;
}

export async function saveUserSlot(slot: WrappedKeySlot): Promise<void> {
  await SecureStore.setItemAsync(KEY_USER_SLOT, serializeSlot(slot));
}

export async function loadUserSlot(): Promise<WrappedKeySlot | null> {
  const raw = await SecureStore.getItemAsync(KEY_USER_SLOT);
  return raw ? deserializeSlot(raw) : null;
}

export async function saveRecoverySlot(slot: WrappedKeySlot, version: string): Promise<void> {
  await SecureStore.setItemAsync(KEY_RECOVERY_SLOT, serializeSlot(slot));
  await SecureStore.setItemAsync(KEY_RECOVERY_VERSION, version);
}

export async function loadRecoverySlot(): Promise<WrappedKeySlot | null> {
  const raw = await SecureStore.getItemAsync(KEY_RECOVERY_SLOT);
  return raw ? deserializeSlot(raw) : null;
}

/** null = vault created by a pre-1.1.0 build (legacy master-password slot). */
export async function getRecoveryVersion(): Promise<string | null> {
  return SecureStore.getItemAsync(KEY_RECOVERY_VERSION);
}

export async function isRecoveryKeyAcknowledged(): Promise<boolean> {
  return (await SecureStore.getItemAsync(KEY_RECOVERY_ACK)) === 'true';
}

export async function setRecoveryKeyAcknowledged(value: boolean): Promise<void> {
  await SecureStore.setItemAsync(KEY_RECOVERY_ACK, value ? 'true' : 'false');
}

export async function isSetupComplete(): Promise<boolean> {
  return (await SecureStore.getItemAsync(KEY_SETUP_COMPLETE)) === 'true';
}

export async function markSetupComplete(): Promise<void> {
  await SecureStore.setItemAsync(KEY_SETUP_COMPLETE, 'true');
}

export async function setForcePasswordChange(value: boolean): Promise<void> {
  await SecureStore.setItemAsync(KEY_FORCE_PW_CHANGE, value ? 'true' : 'false');
}

export async function isPasswordChangeForced(): Promise<boolean> {
  return (await SecureStore.getItemAsync(KEY_FORCE_PW_CHANGE)) === 'true';
}

export async function deleteLegacyRecoveryEmail(): Promise<void> {
  await SecureStore.deleteItemAsync(KEY_LEGACY_RECOVERY_EMAIL);
}

export async function getLanguage(): Promise<string | null> {
  return SecureStore.getItemAsync(KEY_LANGUAGE);
}

export async function setLanguage(lang: string): Promise<void> {
  await SecureStore.setItemAsync(KEY_LANGUAGE, lang);
}
