# NaviGuard — EAS build & Google Play submission runbook

Branch: `fix/play-store-readiness` · App: `com.navicore.naviguard` · Version 1.1.0
Accounts: Expo `najmulhasandev` · Play Console `apps@navicore.co`

Run commands **one at a time, in order** (WSL2 or PowerShell both work; EAS builds run in Expo's cloud). Paste back the output of every step marked 📋 — nothing is done until there's real output.

---

## 0. Before anything — protect friends' existing vaults

Friends on the old sideloaded APK: the Play build is signed with a different key, so it **cannot install over** the sideloaded app. Uninstalling deletes the vault key from the phone and every `.nvg` file becomes **permanently unreadable**.

Tell each of them, before they switch to Play:
1. Open old NaviGuard → select folder → **Unlock All** (in every folder they've locked, and in Hidden Gallery folders).
2. Confirm files open in a normal file manager.
3. Uninstall, then install from Play and set up fresh.

---

## 1. Get the branch

```bash
git fetch origin
```
```bash
git checkout fix/play-store-readiness
```

## 2. Install (never `npm ci`)

```bash
nice -n 19 npm install
```
📋 Expected: `added … packages`, no `ERESOLVE`. If you hit `EALLOWSCRIPTS`, send the output — no package in this tree needs an install script except Expo's own.

## 3. Local verification

```bash
npm run typecheck
```
```bash
npm run test:crypto
```
📋 Expected: `7 checks passed`.
```bash
npx expo-doctor
```
📋 Expected: all checks pass (here 18/20 passed; the 2 failures were sandbox network blocks to `exp.host`).

## 4. EAS CLI

```bash
npm install -g eas-cli@latest
```
```bash
eas --version
```
📋 Verified working here: `eas-cli/27.11.0`.
```bash
eas whoami
```
📋 Must print `najmulhasandev`. If not: `eas login`.

## 5. Project ownership

```bash
eas project:info
```
📋 Must show owner `najmulhasandev`, ID `42ac7d21-2b09-4bda-b32f-74d2ee300190`.

- **Works** (your Expo username rename carried the project over) → continue.
- **"Not authorized / not found"** → the project still sits under `najmulcodes`. Either transfer it on expo.dev (Project settings → General → Transfer project) — keeps existing keystore — or create a new project:
  ```bash
  eas init --force
  ```
  then replace `projectId` in `app.config.ts` with the new ID and commit.

## 6. Kill the old master password

```bash
eas env:list --environment production --include-sensitive
```
If `NAVIGUARD_MASTER_PASSWORD` is listed (it may appear in production/preview/development):
```bash
eas env:delete --variable-name NAVIGUARD_MASTER_PASSWORD --variable-environment production
```
Repeat with `preview` / `development` for any other environment it's listed in. No other env vars are needed — `APP_VARIANT` comes from `eas.json`.

## 7. Preview APK — test on a real phone first

```bash
eas build --platform android --profile preview
```
📋 Paste the build URL + final status. First build asks *Generate a new Android Keystore?* → **Yes** (EAS stores it; it becomes your Play **upload key**).

Install the APK on a test phone and check:
- [ ] Fresh setup → recovery key screen appears; can't continue without the checkbox
- [ ] Lock/Unlock in a phone-storage folder and on a USB-OTG drive
- [ ] **Choose Folder no longer kicks you to the lock screen** (bug 5.1)
- [ ] Hidden Gallery: Add Folder → select → Hide → thumbnails decrypt
- [ ] Background the app → returns to lock screen
- [ ] Forgot password → recovery key → forced new password → vault opens
- [ ] Biometric on/off in Settings; Settings shows "Enabled" after enabling
- [ ] বাংলা toggle switches every screen
- [ ] Screenshot attempt is blocked (black/denied)
- [ ] Legacy test (if you still have an old build installed with a vault): install over it with this preview APK *(same EAS keystore only)* → unlock → upgrade recovery-key screen appears

## 8. Play Console — create the app

Play Console (`apps@navicore.co`) → **Create app**
- App name: `NaviGuard` · Default language: English (United States) – en-US · App · Free
- Accept declarations

**Check account type now:** Play Console → Settings → Developer account → Account details.
- **Organization** → no tester requirement.
- **Personal (created after 13 Nov 2023)** → you must run a **closed test with ≥12 testers opted in for 14 continuous days** before you can apply for production. Internal testing does not count. Plan ~3 weeks.

## 9. Play Console — App content (Policy → App content)

| Declaration | Answer |
|---|---|
| Privacy policy | `https://navicore.co/privacy/naviguard` (host `docs/privacy-policy.html` there first) |
| Ads | No, my app does not contain ads |
| App access | All functionality is available without special access |
| Content rating | Questionnaire → category **Utility, Productivity, Communication, or Other** → No to all content questions → expected rating: Everyone / 3+ |
| Target audience | **18 and over** (avoids Families policy; you can choose 13+ if you prefer, but not under 13) |
| News app | No |
| Data safety | Collects data: **No** · Shares data: **No** → "No data collected" |
| Government app | No |
| Financial features | My app doesn't provide any financial features |
| Health | No health features |
| Account deletion | Not shown when you answer "No" to account creation in Data safety |

Why "No data collected" is accurate: release builds have **no INTERNET permission**, no analytics/crash SDKs, no account; files and keys never leave the device (Play Help: on-device-only processing need not be disclosed).

## 10. Store listing (Grow → Store presence → Main store listing)

- **Category:** Tools · Contact email: `support@navicore.co` · Website: `https://navicore.co`
- **App icon:** 512×512 PNG (export from `assets/icon.png`, 1024² → resize)
- **Feature graphic:** 1024×500 (needed — not in repo)
- **Phone screenshots:** 2–8. FLAG_SECURE blocks screenshots in preview/production, so capture them from a **development** build (`eas build -p android --profile development`), where capture is allowed.

**en-US**
- Short (68/80): `Encrypt files & photos on USB or phone. Offline. No account. No ads.`
- Full:
  ```
  NaviGuard locks the files and photos you choose — on a USB-OTG drive or in your phone's storage — with AES-256 encryption, protected by a password only you know.

  • Lock and unlock whole folders or just the files you pick
  • Hidden Gallery: view locked photos without ever writing them back to storage
  • Biometric unlock (optional)
  • Personal recovery key — no shared master password, no account
  • Works fully offline: no internet permission, no ads, no tracking, no data collected
  • English and বাংলা

  Important: NaviGuard has no server. If you lose both your password and your recovery key, nobody — including NAVICORE — can recover your locked files.

  By NAVICORE — navicore.co
  ```

**bn-BD** (Store listing → Manage translations → Add Bengali)
- Short (62/80): `ফাইল ও ছবি এনক্রিপ্ট করুন — USB বা ফোনে। অফলাইন, বিজ্ঞাপন নেই।`
- Full:
  ```
  NaviGuard আপনার বাছাই করা ফাইল ও ছবি — USB-OTG ড্রাইভে বা ফোনের স্টোরেজে — AES-256 এনক্রিপশনে লক করে, যা শুধু আপনার জানা পাসওয়ার্ড দিয়ে খোলে।

  • পুরো ফোল্ডার বা শুধু বাছাই করা ফাইল লক ও আনলক করুন
  • হিডেন গ্যালারি: লক করা ছবি স্টোরেজে ফেরত না লিখেই দেখুন
  • বায়োমেট্রিক আনলক (ঐচ্ছিক)
  • নিজস্ব রিকভারি কী — কোনো শেয়ার করা মাস্টার পাসওয়ার্ড বা অ্যাকাউন্ট নেই
  • সম্পূর্ণ অফলাইন: ইন্টারনেট পারমিশন নেই, বিজ্ঞাপন নেই, ট্র্যাকিং নেই, কোনো ডেটা সংগ্রহ নেই
  • English ও বাংলা

  গুরুত্বপূর্ণ: NaviGuard-এর কোনো সার্ভার নেই। পাসওয়ার্ড ও রিকভারি কী দুটোই হারালে NAVICORE-সহ কেউই আপনার লক করা ফাইল উদ্ধার করতে পারবে না।

  NAVICORE-এর তৈরি — navicore.co
  ```

## 11. Google service account for `eas submit`

1. Google Cloud console (signed in as `apps@navicore.co`) → pick/create a project → **IAM & Admin → Service accounts → Create** → name `eas-submit` → Done.
2. Open it → **Keys → Add key → JSON** → download (keep it out of the repo; `secrets/` is gitignored).
3. Enable **Google Play Android Developer API** for that Cloud project.
4. Play Console → **Users and permissions → Invite new users** → the service account's email → App permissions: NaviGuard → grant *Release apps to testing tracks* + *Manage testing tracks* (add *Release to production* later) → Invite.
5. expo.dev → NaviGuard → **Credentials → Android → com.navicore.naviguard → Service credentials → Add a Google Service Account Key** → upload the JSON.

## 12. Production build (AAB)

```bash
eas build --platform android --profile production
```
📋 Paste build URL, status, and the **versionCode** EAS assigned. Uses the same EAS keystore as the preview build.

## 13. Submit to the internal track (draft)

```bash
eas submit --platform android --profile production --latest
```
📋 Paste output. Profile uploads to **internal**, status **draft**. If Google's API refuses the first upload ("package not found" / app has no releases), upload the `.aab` once manually: Play Console → Test and release → Internal testing → Create new release → upload → then use `eas submit` for every later build.

Play App Signing: on the first release, accept **Google-generated app signing key** (default). The EAS keystore stays your upload key — keep it (`eas credentials -p android` → *Download credentials* → store offline).

## 14. Roll out

- Internal testing → add your testers' emails → Save → Review release → **Start rollout to Internal testing**.
- **Personal account:** Closed testing → create track → add ≥12 testers (Google Group or email list) → promote the same release → start rollout → keep ≥12 opted in for 14 days → Dashboard → **Apply for production**.
- **Organization account:** Production → Create release → promote from internal → Review → Send for review.

## Later builds

Change code → commit → step 12 → step 13 (versionCode auto-increments). Change `version` in `app.config.ts` for user-visible version bumps.

## Watch list

- Next Play target bump: API 37, expected 31 Aug 2027 → move to a newer Expo SDK in H1 2027.
- `@noble/*` pinned at latest 1.x (1.3.0 / 1.8.0). 2.x is ESM-only with `.js` subpath imports — upgrade deliberately, re-run `npm run test:crypto`.
