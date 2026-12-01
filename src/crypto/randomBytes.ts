import { getRandomBytes } from 'expo-crypto';

/**
 * CSPRNG bytes from the platform (Android: SecureRandom via expo-crypto).
 * Replaces react-native-quick-crypto, which was the app's only consumer of
 * that native module and the root of the earlier New Architecture /
 * quick-base64 pinning problems. Wrapped in Buffer so callers keep the
 * Buffer API. expo-crypto caps a single call at 1024 bytes; NaviGuard
 * never asks for more than 32.
 */
export function randomBytes(size: number): Buffer {
  return Buffer.from(getRandomBytes(size));
}
