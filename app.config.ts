import type { ConfigContext, ExpoConfig } from 'expo/config';

/**
 * NaviGuard — Expo SDK 55 (React Native 0.83, New Architecture only).
 *
 * New Architecture: SDK 55 removed the `newArchEnabled` flag — the New
 * Architecture is always on and cannot be disabled. Do NOT re-add
 * `newArchEnabled` here or in android/gradle.properties.
 *
 * No secrets live in this file. The old build-time master password
 * (`extra.masterPassword`) is gone: it was embedded in every APK's
 * manifest and readable by anyone. Recovery is now a per-install
 * recovery key generated on the device (src/crypto/recoveryKey.ts).
 *
 * APP_VARIANT is set per build profile in eas.json. Only `production`
 * serves live ads (src/monetization/config.ts); other variants use test ads.
 *
 * Network (since 1.3.0): INTERNET is used ONLY by Google Mobile Ads and
 * RevenueCat/Play Billing. Vault files, keys and passwords never leave the
 * device. Everything works offline; ads/billing just no-op.
 */
const APP_VARIANT = process.env.APP_VARIANT ?? 'development';

// Pulled in by libraries but never used by NaviGuard (all file access is
// via the Storage Access Framework picker, which needs no permission).
// READ_MEDIA_IMAGES in particular triggers Play's Photo & Video
// Permissions declaration — blocking it avoids that review entirely.
//
// Do NOT block android.permission.DETECT_SCREEN_CAPTURE: expo-screen-capture
// registers Activity.ScreenCaptureCallback in its OnCreate on Android 14+,
// which throws SecurityException at startup without it (crash seen on
// device, 2 Dec 2026). It is a normal install-time permission — no prompt,
// no Play declaration.
const BLOCKED_PERMISSIONS = [
  'android.permission.READ_EXTERNAL_STORAGE',
  'android.permission.WRITE_EXTERNAL_STORAGE',
  'android.permission.READ_MEDIA_IMAGES',
  'android.permission.READ_MEDIA_VIDEO',
  'android.permission.READ_MEDIA_AUDIO',
  'android.permission.READ_MEDIA_VISUAL_USER_SELECTED',
  'android.permission.MANAGE_EXTERNAL_STORAGE',
  'android.permission.SYSTEM_ALERT_WINDOW',
  'android.permission.RECORD_AUDIO',
  'android.permission.VIBRATE'
];

export default ({ config }: ConfigContext): ExpoConfig => ({
  ...config,
  name: 'NaviGuard',
  slug: 'naviguard',
  owner: 'najmulhasandev',
  version: '1.3.0',
  orientation: 'portrait',
  icon: './assets/icon.png',
  userInterfaceStyle: 'dark',
  android: {
    package: 'com.navicore.naviguard',
    adaptiveIcon: {
      foregroundImage: './assets/adaptive-icon.png',
      backgroundColor: '#0E203A'
    },
    // SecureStore entries are Keystore-encrypted and can't be decrypted
    // on another device; a cloud restore would bring back undecryptable
    // vault slots. Never back up.
    allowBackup: false,
    permissions: ['android.permission.USE_BIOMETRIC'],
    blockedPermissions: BLOCKED_PERMISSIONS
  },
  plugins: [
    [
      'expo-splash-screen',
      {
        image: './assets/splash-icon.png',
        imageWidth: 220,
        resizeMode: 'contain',
        backgroundColor: '#010A1E'
      }
    ],
    ['expo-secure-store', { configureAndroidBackup: true }],
    'expo-local-authentication',
    [
      'react-native-google-mobile-ads',
      {
        // AdMob app "NaviGuard" (publisher 3627680489054841).
        androidAppId: 'ca-app-pub-3627680489054841~6171485549',
        // Initialise only after UMP consent (src/monetization/ads.ts).
        delayAppMeasurementInit: true
      }
    ],
    [
      'expo-build-properties',
      {
        android: {
          // Explicit, so a future SDK bump can't silently change them.
          compileSdkVersion: 36,
          targetSdkVersion: 36
        }
      }
    ]
  ],
  extra: {
    appVariant: APP_VARIANT,
    privacyPolicyUrl: 'https://navicore.co/privacy/naviguard',
    eas: {
      // Re-link after `eas init` under najmulhasandev — see docs/PLAY_SUBMISSION.md step 2.
      projectId: '42ac7d21-2b09-4bda-b32f-74d2ee300190'
    }
  }
});
