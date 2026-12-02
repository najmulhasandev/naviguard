# NaviGuard — Google Play readiness audit

Audited: `main` @ `d6a8361` (1 Dec 2026). Fixes on branch `fix/play-store-readiness`.
Severity: **P0** = Play rejects or blocks submission · **P1** = security/data-loss risk · **P2** = quality/UX.

## Verified external requirements (checked 1 Dec 2026)

| Requirement | Source | Status after fix |
|---|---|---|
| New apps & updates must target **API 36** (Android 16) since 31 Aug 2026 — *not* API 35 | Play Help 11926878 | ✅ targetSdk 36 / compileSdk 36 (pinned via expo-build-properties; verified in prebuild `gradle.properties`) |
| 16 KB page-size support for apps targeting Android 15+ (since 1 Nov 2025) | Android Developers Blog, May 2025 | ✅ RN 0.83 / SDK 55; react-native-quick-crypto (the only third-party native lib) removed |
| Privacy policy required even for apps that collect no data; Data safety form required for every app | Play Help 10787469 | ⚠️ Policy written (`docs/privacy-policy.html`) — **you must host it** at `https://navicore.co/privacy/naviguard` |
| Personal dev accounts created after 13 Nov 2023: closed test, ≥12 testers opted in 14 continuous days before production | Play Help 14151465 | ⚠️ Applies only if `apps@navicore.co` is a **personal** account. Organization accounts are exempt |
| SDK 55 drops Legacy Architecture; `newArchEnabled` removed | Expo SDK 55 changelog / New Arch guide | ✅ |

## Blocker 1 — Expo SDK 51 → 55 (P0)

| # | Finding | Fix |
|---|---|---|
| 1.1 | SDK 51 / RN 0.74.5 targets API 34. Play now needs **36** (your brief said 35 — that was the 2025 rule). | Upgraded to **SDK 55.0.32 / RN 0.83.10 / React 19.2.0** (SDK 54 and 55 both target 36; 55 chosen because it makes New Arch non-optional, closing blocker 3 permanently). Latest stable is SDK 58 — not chosen to stay inside your stated range and minimise surface; revisit before the next Play bump (API 37, expected Aug 2027). |
| 1.2 | `expo-file-system` SDK 54+ moved `StorageAccessFramework` to `expo-file-system/legacy`. Old import would break the whole vault. | Imports switched in `fileCipher.ts`, `vaultFolderManager.ts`. Verified API present in installed `build/legacy/FileSystem.d.ts`. |
| 1.3 | `babel.config.js` referenced `babel-preset-expo`, which SDK 55 nests under `expo` → Metro failed: *Cannot find module 'babel-preset-expo'*. | File deleted; Expo's default Babel config applies (no custom plugins existed). |
| 1.4 | Root `splash` key is legacy. | Moved to `expo-splash-screen` config plugin. |
| 1.5 | `userInterfaceStyle` needs `expo-system-ui` on Android (prebuild warning). | Installed `expo-system-ui ~55.0.22`. |
| 1.6 | Android 15+ enforces edge-to-edge; screens used hard-coded `paddingTop: 56` and RN `StatusBar backgroundColor` (ignored). Bottom buttons could sit under the nav bar. | `react-native-safe-area-context` `SafeAreaView` at root; `expo-status-bar`; per-screen `Header` component. |
| 1.7 | `eas.json` `appVersionSource: local` with no `versionCode` → every build is versionCode 1; Play rejects duplicate versionCodes. | `appVersionSource: remote` + `autoIncrement` on production. |

## Blocker 2 — Hard-coded master password (P0 / P1)

| # | Finding | Fix |
|---|---|---|
| 2.1 | `app.config.ts` put the master password in `extra.masterPassword`. Expo embeds `extra` in the APK manifest JSON — **anyone who unzips any NaviGuard APK reads it**. One password unlocked the recovery slot of every install (combined with the per-device salt, which the app itself supplies on the recovery screen). Effectively a universal backdoor for anyone holding a user's phone. | Removed entirely: no `extra.masterPassword`, no `masterPasswordProvider.ts`, no `.env.example`, no `dotenv`. Verified 0 matches in the exported Hermes bundle. |
| 2.2 | Fallback literal `'change-me-before-building'` shipped if the EAS secret was missing. | Removed. |
| 2.3 | Recovery was "email support@navicore.co and we send you the master password" — handing one user the key to every user's vault, and requiring NAVICORE to run a manual identity process. | Replaced with a **per-install 120-bit recovery key** (Crockford Base32, `XXXX-XXXX-XXXX-XXXX-XXXX-XXXX`) generated on-device at setup, shown once, must be acknowledged. Settings → "Create a new recovery key" rotates it. |
| 2.4 | App collected a recovery email (personal data → Data safety disclosure). | No longer collected; legacy stored email is deleted on first unlock after upgrade. App now collects **no user data**. |
| 2.5 | Existing installs (friends' sideloaded builds) have a recovery slot wrapped under the old master password. | Migration: on first unlock with 1.1.0, a recovery key is issued and replaces the legacy slot. Until then, the recovery screen still accepts the **typed** old master password (nothing stored in the app) so no one is locked out. Covered by `scripts/crypto-selftest.mjs`. |
| 2.6 | **Action for you:** the real master password lives in old APKs and in the EAS secret `NAVIGUARD_MASTER_PASSWORD`. Treat it as public. | Delete the EAS variable (runbook step 6). Each legacy vault stops accepting it once its owner unlocks 1.1.0 once. Git history contains only the placeholder — verified with `git log -S`. |

## Blocker 3 — New Architecture inconsistency (P0)

| # | Finding | Fix |
|---|---|---|
| 3.1 | `app.config.ts` set `newArchEnabled: false`; the comment 20 lines below said "already satisfied by newArchEnabled: true"; commit `dbf7b63` disabled it to work around `react-native-quick-base64`; `react-native-quick-crypto` 0.7 needs the old bridge, 1.x needs New Arch. | Root cause removed: quick-crypto was used **only** for `randomBytes`. Replaced with `expo-crypto.getRandomBytes` (platform SecureRandom). `react-native-quick-crypto` and `react-native-quick-base64` deleted. |
| 3.2 | Flag removed from `app.config.ts` (SDK 55 rejects it). Generated `android/gradle.properties` shows `newArchEnabled=true` — config and native now agree. | ✅ verified in prebuild output. |

## Other Play-rejection risks found

| # | Sev | Finding | Fix |
|---|---|---|---|
| 4.1 | P0 | `expo-screen-capture` merges **READ_MEDIA_IMAGES** (API 33) into the manifest. Play's Photo & Video Permissions policy requires a declaration and rejects apps whose core function doesn't need broad photo access. NaviGuard uses SAF only. | `blockedPermissions` removes it, plus READ/WRITE_EXTERNAL_STORAGE, READ_MEDIA_VIDEO/AUDIO/VISUAL_USER_SELECTED, MANAGE_EXTERNAL_STORAGE, SYSTEM_ALERT_WINDOW, RECORD_AUDIO, VIBRATE. Final manifest: **USE_BIOMETRIC, USE_FINGERPRINT, DETECT_SCREEN_CAPTURE** (the last is required — blocking it crashed the app at startup on Android 14+; fixed in 1.1.1). |
| 4.2 | P1 | `INTERNET` merged in by expo-file-system though the app never uses the network. | Stripped in preview/production (`APP_VARIANT`); kept for development builds (Metro needs it). Lets Data safety honestly say "no data collected". |
| 4.3 | P0 | No privacy policy hosted. | `docs/privacy-policy.html` (EN + বাংলা). Host it. |
| 4.4 | P1 | `allowBackup` defaulted to true. Restored SecureStore entries can't be decrypted on a new device → corrupt vault state. | `allowBackup: false` + expo-secure-store backup rules. |
| 4.5 | — | Account deletion requirement | **Not applicable**: no accounts, no server. Answer "No" to "Can users create an account?". |
| 4.6 | P2 | `owner: 'najmulcodes'` in config. | `najmulhasandev`. Verify project ownership (runbook step 5). |
| 4.7 | — | `MANAGE_EXTERNAL_STORAGE` / All-files access | Not used. ✅ |

## Functional bugs found during audit (fixed)

| # | Sev | Finding | Fix |
|---|---|---|---|
| 5.1 | P1 | **Auto-lock fired during the SAF folder picker.** On Android the picker is another activity → AppState `background` → `lockAndClearSession()` unmounted VaultHome/Gallery mid-pick; the result landed on an unmounted component and the folder never opened. Likely contributor to the "Add Folder didn't hide anything" debug saga (commits `6106abb`→`d6a8361`) — can't confirm without a device. | `withAutoLockSuspended()` around the picker, share sheet and biometric enrol/unlock. Browser (privacy link) still locks. |
| 5.2 | P1 | Biometric unlock bypassed the forced-password-change flag. | All unlock paths go through one `afterUnlock()`. |
| 5.3 | P2 | Biometric "enabled" state read the auth-bound entry with `requireAuthentication:false` → different Keystore alias → always showed Off. | Separate plain presence flag. Invalidated keys auto-reset. |
| 5.4 | P1 | A failed lock/unlock left a half-written `.nvg`/plaintext file next to the original. | Partial output deleted on failure; original untouched. |
| 5.5 | P2 | Gallery shipped debug `Alert` ("a bug, not a permissions issue") and `console.log('[NaviGuard DEBUG]…')`. | Removed; user-facing bilingual messages. |
| 5.6 | P2 | `listFiles` errors (USB unplugged, permission revoked) were unhandled promise rejections. | Caught and shown. |
| 5.7 | P2 | All UI strings English-only. | Full English + বাংলা (`src/i18n/strings.ts`), device-locale default, toggle on Setup/Unlock/Settings. |

## Known limitations (unchanged, documented)

- Whole-file AES-GCM in JS memory: large videos (hundreds of MB+) may OOM. Same as before.
- Gallery thumbnails decrypt full-resolution images.
- scrypt N=4096 (pure JS on Hermes). Fine against on-device guessing; weak against an offline attacker who extracts SecureStore. Not a Play issue.
- `expo-doctor`: 18/20 passed here; the 2 failures were this sandbox blocking `exp.host` / React Native Directory. Re-run on your machine (runbook step 3).

## Verification evidence (this session)

- `npx tsc --noEmit` → exit 0
- `node scripts/crypto-selftest.mjs` → 7/7 PASS (recovery-key codec, user slot, v2 recovery slot, legacy v1 master slot, serialization, RFC 7914 scrypt vector)
- `APP_VARIANT=production npx expo prebuild -p android --clean` → manifest/gradle inspected (above)
- `APP_VARIANT=production npx expo export -p android` → `index-*.hbc` 2.0 MB, 648 modules, 0 secret strings
- **Not run here:** Gradle/EAS build, device test. Those need your Expo login — see `docs/PLAY_SUBMISSION.md`.
