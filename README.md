# NaviGuard (Expo)
*by NAVICORE — "Guard what matters." · যা গুরুত্বপূর্ণ, তা সুরক্ষিত রাখুন।*

Android app that encrypts files and photos on a USB-OTG drive or phone storage behind a password, with a per-install recovery key. Fully offline: release builds have no INTERNET permission, no account, no ads, no data collection.

- **Stack:** Expo SDK 55 · React Native 0.83 (New Architecture only) · React 19.2 · targetSdk/compileSdk 36
- **Crypto:** scrypt (`@noble/hashes`) → AES-256-GCM (`@noble/ciphers`) envelope encryption; CSPRNG via `expo-crypto`; key slots in `expo-secure-store` (Android Keystore)
- **Storage access:** Storage Access Framework (`expo-file-system/legacy`) — no storage/media permissions
- **UI:** English + বাংলা (`src/i18n/strings.ts`)

## Docs
- `docs/PLAY_AUDIT.md` — Play readiness audit and what was fixed
- `docs/PLAY_SUBMISSION.md` — EAS build + Play Console runbook (start here to ship)
- `docs/privacy-policy.html` — host at `https://navicore.co/privacy/naviguard`

## Develop

```bash
nice -n 19 npm install      # never npm ci
npm run typecheck
npm run test:crypto         # runs the real src/crypto modules under Node 22.18+
eas build -p android --profile development   # dev client (screenshots allowed in this variant only)
npm start
```

Cannot run in Expo Go (native secure store + biometrics); use a development build.

## Key design

```
Vault Key (32 random bytes)  ← encrypts every file (.nvg = [12B nonce][ciphertext+tag])
 ├─ user slot      = AES-GCM(scrypt(password),      canary‖VK)
 └─ recovery slot  = AES-GCM(scrypt(recovery key),  canary‖VK)
```
- Recovery key: 120-bit, Crockford Base32, shown once at setup, must be acknowledged. **One-time use** — after a recovery the Vault Key is re-wrapped under a new key, which overwrites the old slot. Also rotatable in Settings. Per-install only: a leaked key exposes one vault, never anyone else's. NAVICORE cannot recover vaults.
- Recovery forces a new password before the vault opens.
- Vault Key lives only in memory while unlocked; leaving the app wipes it (except while a system picker / share sheet / biometric prompt opened by the app is showing — `src/store/autoLock.ts`).
- **Legacy vaults (pre-1.1.0)** used a global build-time master password. On first unlock with 1.1.0 they're migrated to a recovery key; until then the recovery screen accepts the typed old master password. No master password exists in the app or repo.

## Build variants (`APP_VARIANT`, set in `eas.json`)
| Profile | Output | INTERNET | Screenshots |
|---|---|---|---|
| development | APK (dev client) | yes (Metro) | allowed |
| preview | APK | stripped | blocked |
| production | AAB, versionCode auto-increment | stripped | blocked |

## Known limitations
- Whole-file encryption in JS memory: very large videos may run out of memory.
- Only top-level files of a picked folder are handled.
- Gallery thumbnails decrypt full-resolution images.
- iOS not supported (no SAF equivalent).
