import * as LocalAuthentication from 'expo-local-authentication';
import * as SecureStore from 'expo-secure-store';

const BIOMETRIC_VK_KEY = 'naviguard_biometric_vault_key';
// Plain presence flag. Reading the auth-bound entry with
// requireAuthentication:false (what pre-1.1.0 did) uses a different
// Keystore alias on Android and never finds it, so "enabled" always read
// as off. A separate flag avoids touching the protected entry at all.
const BIOMETRIC_FLAG_KEY = 'naviguard_biometric_enabled';

/**
 * expo-secure-store's `requireAuthentication: true` ties the Keystore entry
 * to biometric auth natively: getItemAsync shows the system prompt and
 * only returns the value after a successful check.
 */

export async function isAvailable(): Promise<boolean> {
  const hasHardware = await LocalAuthentication.hasHardwareAsync();
  const isEnrolled = await LocalAuthentication.isEnrolledAsync();
  return hasHardware && isEnrolled && SecureStore.canUseBiometricAuthentication();
}

export async function isEnrolled(): Promise<boolean> {
  return (await SecureStore.getItemAsync(BIOMETRIC_FLAG_KEY)) === 'true';
}

/** Call while unlocked to opt into biometric unlock. */
export async function enroll(vaultKey: Buffer, prompt: string): Promise<void> {
  await SecureStore.setItemAsync(BIOMETRIC_VK_KEY, vaultKey.toString('base64'), {
    requireAuthentication: true,
    authenticationPrompt: prompt
  });
  await SecureStore.setItemAsync(BIOMETRIC_FLAG_KEY, 'true');
}

/** Triggers the system biometric prompt; resolves with the Vault Key on success. */
export async function unlockWithBiometric(prompt: string): Promise<Buffer | null> {
  try {
    const base64 = await SecureStore.getItemAsync(BIOMETRIC_VK_KEY, {
      requireAuthentication: true,
      authenticationPrompt: prompt
    });
    if (!base64) {
      // Keystore key invalidated (e.g. new fingerprint enrolled) — reset.
      await disable();
      return null;
    }
    return Buffer.from(base64, 'base64');
  } catch {
    return null; // cancelled or failed
  }
}

export async function disable(): Promise<void> {
  await SecureStore.deleteItemAsync(BIOMETRIC_VK_KEY, { requireAuthentication: true }).catch(() => undefined);
  await SecureStore.deleteItemAsync(BIOMETRIC_VK_KEY).catch(() => undefined);
  await SecureStore.deleteItemAsync(BIOMETRIC_FLAG_KEY);
}
