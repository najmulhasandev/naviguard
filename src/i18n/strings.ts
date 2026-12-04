export type Lang = 'en' | 'bn';

const en = {
  tagline: 'Guard what matters.',
  byNavicore: 'by NAVICORE',
  language: 'Language',
  langEnglish: 'English',
  langBangla: 'বাংলা',

  // Setup
  setupTitle: 'Set up your vault password',
  passwordPlaceholder: 'Password',
  confirmPasswordPlaceholder: 'Confirm password',
  setupNote:
    'Your files are encrypted on this device only. NaviGuard has no account and no server — nobody, including NAVICORE, can reset your password.',
  createVault: 'Create Vault',
  creatingVault: 'Creating vault…',
  slowKdfNote:
    'This can take a few seconds — deriving your encryption key takes real work on purpose, which is what makes it resistant to guessing.',

  // Validation / errors
  errPasswordsDontMatch: "Passwords don't match",
  errPasswordTooShort: 'Use at least 8 characters',
  errIncorrectPassword: 'Incorrect password',
  errIncorrectRecovery: "That recovery key doesn't match this vault",
  errRecoveryFormat: 'A recovery key has 24 letters/numbers, like 7KQ2-M9XA-…',
  errSessionExpired: 'Session expired — please unlock again',
  errSetupFailed: 'Setup failed',
  errGeneric: 'Something went wrong',

  // Unlock
  unlockPrompt: 'Enter your password to continue',
  unlock: 'Unlock',
  unlocking: 'Unlocking…',
  unlockWithBiometrics: 'Unlock with biometrics',
  forgotPassword: 'Forgot password?',
  biometricPromptUnlock: 'Unlock NaviGuard',
  biometricPromptEnable: 'Enable biometric unlock for NaviGuard',

  // Recovery key display
  recoveryKeyTitle: 'Your recovery key',
  recoveryKeyBody:
    'This is the ONLY way back in if you forget your password. Write it down and keep it somewhere safe, away from this phone. It will not be shown again.',
  recoveryKeyWarning: 'If you lose both your password and this key, your locked files cannot be recovered by anyone.',
  recoveryKeyShare: 'Save to password manager…',
  recoveryKeyConfirm: "I've saved my recovery key",
  recoveryKeyConfirmCheck: 'I understand NAVICORE cannot recover my files',
  recoveryKeyUpgradeNote:
    'NaviGuard no longer uses a shared master password. This new recovery key replaces it for your vault.',
  recoveryKeyUsedNote:
    'Recovery keys work only once. The key you just used no longer works — save this new one.',
  recoveryKeyManualNote: 'Your previous recovery key no longer works. Save this new one.',
  recoveryKeyResumeNote: 'The last recovery key was not confirmed as saved, so it was replaced with this one.',

  // Recovery entry
  recoveryTitle: 'Recover access',
  recoveryBody:
    'Enter your saved recovery key. You will set a new password right after, and get a new recovery key — each key works only once.',
  recoveryLegacyBody:
    'This vault was created with an older version. Enter the master password you were given — you will then set a new password and receive your own recovery key.',
  recoveryKeyPlaceholder: 'XXXX-XXXX-XXXX-XXXX-XXXX-XXXX',
  legacyMasterPlaceholder: 'Old master password',
  continue: 'Continue',
  checking: 'Checking…',
  back: 'Back',

  // Force change
  newPasswordTitle: 'Set a new password',
  newPasswordBody: 'You used your recovery key. Set a new password only you know before continuing.',
  newPasswordPlaceholder: 'New password',
  confirmNewPasswordPlaceholder: 'Confirm new password',
  savePassword: 'Save Password',
  saving: 'Saving…',

  // Vault home
  appName: 'NaviGuard',
  gallery: '🖼 Gallery',
  settings: 'Settings',
  selectFolderTitle: 'Select a folder to guard — USB drive or phone storage',
  selectFolderNote: "Only the top-level files in the folder you pick are guarded — subfolders aren't included yet.",
  chooseFolder: 'Choose Folder',
  changeFolder: 'Change folder',
  filesCount: (n: number) => `${n} files`,
  selectedHint: (n: number) => `${n} selected — Lock/Unlock will act on just these`,
  selectHint: 'Tap a file to select just that one, or leave nothing selected to act on all',
  lockAll: '🔒 Lock All',
  lockN: (n: number) => `🔒 Lock (${n})`,
  unlockAll: '🔓 Unlock All',
  unlockN: (n: number) => `🔓 Unlock (${n})`,
  failedFile: (name: string) => `Failed: ${name}`,
  opSummary: (ok: number, failed: number) => `${ok} done, ${failed} failed`,

  // Gallery
  hiddenGallery: 'Hidden Gallery',
  refresh: 'Refresh',
  galleryIntro:
    "Pick a folder, then select photos to hide. Hidden photos never show in your Gallery or file manager, and viewing them here decrypts them only in memory, only while you're looking.",
  noFolders: 'No folders added yet. Add one below.',
  addFolder: '+ Add Folder',
  remove: 'Remove',
  noPhotos: 'No photos found in this folder.',
  galleryLegend: '🔒 already hidden · 🔓 tap to select, then Hide',
  hide: '🔒 Hide',
  hideN: (n: number) => `🔒 Hide (${n})`,
  hiding: (cur: number, total: number, name: string) => `Hiding ${cur}/${total} — ${name}`,
  failed: 'Failed',
  done: 'Done',
  hiddenOk: (n: number) => `${n} photo(s) hidden.`,
  hiddenPartial: (ok: number, failed: number) => `${ok} hidden, ${failed} failed`,
  ok: 'OK',

  // Explorer
  filesTab: 'Files',
  vaultTab: 'Vault',
  yourFolders: 'Your folders',
  placesIntro: 'Add a USB drive or a phone folder. NaviGuard remembers it so you can come back to it.',
  noPlaces: 'No folders yet.',
  emptyFolder: 'This folder is empty.',
  tapHint: 'Tap to open · long-press to select',
  itemsSelected: (n: number) => `${n} selected`,
  clearSelection: 'Clear',
  lockAction: '🔒 Lock',
  unlockAction: '🔓 Unlock',
  moveToVault: 'Move to Vault',
  copyToVault: 'Copy to Vault',
  working: (i: number, n: number, name: string, pct: number) => `${i}/${n} · ${pct}% · ${name}`,
  foldersSkipped: 'Folders are skipped — open a folder to act on its files.',

  // Private vault
  vaultTitle: 'Private Vault',
  vaultIntro:
    'Files here are encrypted inside NaviGuard and invisible to every other app. Uninstalling NaviGuard deletes them — export anything you want to keep first.',
  vaultEmpty: 'Your vault is empty. Open a folder in Files, select items and tap "Move to Vault".',
  exportSelected: 'Export',
  deleteSelected: 'Delete',
  deleteConfirmTitle: 'Delete permanently?',
  deleteConfirmBody: (n: number) => `${n} item(s) will be deleted from the vault. This cannot be undone.`,
  cancel: 'Cancel',

  // Viewer
  close: 'Close',
  decrypting: (pct: number) => `Decrypting… ${pct}%`,
  errTooLargeToPreview: 'Too large to preview here — export or unlock it instead.',
  errNoAppToOpen: 'No app on this phone can open this file',
  openExternalWarning:
    'This file type opens in another app. NaviGuard decrypts a temporary copy, the other app can read it while it is open, and the copy is deleted when you come back.',
  openWithApp: 'Open with…',

  // Settings
  biometricUnlock: 'Biometric unlock',
  enabled: 'Enabled',
  off: 'Off',
  biometricUnavailable: 'Not available on this device',
  newRecoveryKey: 'Create a new recovery key',
  newRecoveryKeyNote: 'Your old recovery key stops working immediately.',
  privacyPolicy: 'Privacy policy',
  aboutRow: 'An app by NAVICORE — navicore.co',
  noDataRow: 'Your files never leave your phone. The internet is used only for ads and Pro billing.',
  version: 'Version',

  // Pro / ads
  proRowLabel: 'NaviGuard Pro',
  proRowFree: 'Free with ads — tap to remove ads',
  proRowActive: 'Pro active — no ads',
  proRowActiveUntil: (date: string) => `Pro active — no ads · renews/ends ${date}`,
  proTitle: 'NaviGuard Pro',
  proSubtitle: 'Every feature stays free. Pro removes all ads and supports development.',
  proBenefitNoAds: 'No banners, no full-screen ads, no video ads',
  proBenefitSame: 'USB lock, Private Vault and Hidden Gallery work the same — free or Pro',
  proBenefitSupport: 'Supports a small independent developer in Bangladesh',
  proPrice: (price: string) => `${price} every 6 months`,
  proTrial: (price: string) => `3-day free trial, then ${price} every 6 months. Cancel anytime in Google Play.`,
  proStartTrial: 'Start 3-day free trial',
  proSubscribe: 'Subscribe',
  proRestore: 'Restore purchase',
  proRestored: 'Pro restored — thank you!',
  proNothingToRestore: 'No active Pro subscription found for this Google account.',
  proManage: 'Manage subscription',
  proThanks: 'Thank you! Ads are now removed.',
  proPurchaseFailed: 'Purchase did not complete. You have not been charged.',
  proOffline: 'Connect to the internet to subscribe. Everything in NaviGuard keeps working offline.',
  proLoading: 'Loading price…',
  watchAdTitle: 'Watch a short video — 24 hours without ads',
  watchAdNotReady: 'No video available right now. Try again in a minute.',
  watchAdThanks: 'Done! No ads for the next 24 hours.',
  adFreeUntil: (time: string) => `Ad-free until ${time}`,
  privacyOptions: 'Ad privacy choices'
};

export type Strings = typeof en;

const bn: Strings = {
  tagline: 'যা গুরুত্বপূর্ণ, তা সুরক্ষিত রাখুন।',
  byNavicore: 'NAVICORE-এর তৈরি',
  language: 'ভাষা',
  langEnglish: 'English',
  langBangla: 'বাংলা',

  setupTitle: 'আপনার ভল্ট পাসওয়ার্ড সেট করুন',
  passwordPlaceholder: 'পাসওয়ার্ড',
  confirmPasswordPlaceholder: 'পাসওয়ার্ড আবার লিখুন',
  setupNote:
    'আপনার ফাইল শুধু এই ডিভাইসেই এনক্রিপ্ট হয়। NaviGuard-এ কোনো অ্যাকাউন্ট বা সার্ভার নেই — NAVICORE-সহ কেউই আপনার পাসওয়ার্ড রিসেট করতে পারবে না।',
  createVault: 'ভল্ট তৈরি করুন',
  creatingVault: 'ভল্ট তৈরি হচ্ছে…',
  slowKdfNote:
    'এতে কয়েক সেকেন্ড লাগতে পারে — এনক্রিপশন কী তৈরিতে ইচ্ছাকৃতভাবে বেশি সময় লাগে, যাতে অনুমান করে পাসওয়ার্ড ভাঙা কঠিন হয়।',

  errPasswordsDontMatch: 'পাসওয়ার্ড দুটি মিলছে না',
  errPasswordTooShort: 'কমপক্ষে ৮টি অক্ষর ব্যবহার করুন',
  errIncorrectPassword: 'পাসওয়ার্ড সঠিক নয়',
  errIncorrectRecovery: 'এই রিকভারি কী এই ভল্টের সাথে মিলছে না',
  errRecoveryFormat: 'রিকভারি কী-তে ২৪টি অক্ষর/সংখ্যা থাকে, যেমন 7KQ2-M9XA-…',
  errSessionExpired: 'সেশনের মেয়াদ শেষ — আবার আনলক করুন',
  errSetupFailed: 'সেটআপ ব্যর্থ হয়েছে',
  errGeneric: 'কিছু একটা সমস্যা হয়েছে',

  unlockPrompt: 'চালিয়ে যেতে পাসওয়ার্ড দিন',
  unlock: 'আনলক',
  unlocking: 'আনলক হচ্ছে…',
  unlockWithBiometrics: 'বায়োমেট্রিক দিয়ে আনলক',
  forgotPassword: 'পাসওয়ার্ড ভুলে গেছেন?',
  biometricPromptUnlock: 'NaviGuard আনলক করুন',
  biometricPromptEnable: 'NaviGuard-এ বায়োমেট্রিক আনলক চালু করুন',

  recoveryKeyTitle: 'আপনার রিকভারি কী',
  recoveryKeyBody:
    'পাসওয়ার্ড ভুলে গেলে এটিই আবার ঢোকার একমাত্র উপায়। এটি লিখে রাখুন এবং এই ফোন থেকে দূরে নিরাপদ জায়গায় রাখুন। এটি আর দেখানো হবে না।',
  recoveryKeyWarning: 'পাসওয়ার্ড ও এই কী দুটোই হারালে আপনার লক করা ফাইল কেউই উদ্ধার করতে পারবে না।',
  recoveryKeyShare: 'পাসওয়ার্ড ম্যানেজারে সংরক্ষণ…',
  recoveryKeyConfirm: 'আমি রিকভারি কী সংরক্ষণ করেছি',
  recoveryKeyConfirmCheck: 'আমি বুঝেছি, NAVICORE আমার ফাইল উদ্ধার করতে পারবে না',
  recoveryKeyUpgradeNote:
    'NaviGuard এখন আর কোনো শেয়ার করা মাস্টার পাসওয়ার্ড ব্যবহার করে না। আপনার ভল্টের জন্য এই নতুন রিকভারি কী সেটির জায়গা নিচ্ছে।',
  recoveryKeyUsedNote:
    'রিকভারি কী শুধু একবারই কাজ করে। এইমাত্র ব্যবহৃত কী আর কাজ করবে না — এই নতুন কী-টি সংরক্ষণ করুন।',
  recoveryKeyManualNote: 'আপনার আগের রিকভারি কী আর কাজ করবে না। এই নতুন কী-টি সংরক্ষণ করুন।',
  recoveryKeyResumeNote: 'আগের রিকভারি কী সংরক্ষণের নিশ্চয়তা দেওয়া হয়নি, তাই এটি দিয়ে বদলানো হয়েছে।',

  recoveryTitle: 'অ্যাক্সেস পুনরুদ্ধার',
  recoveryBody:
    'সংরক্ষিত রিকভারি কী লিখুন। এরপরই নতুন পাসওয়ার্ড সেট করবেন এবং নতুন রিকভারি কী পাবেন — প্রতিটি কী শুধু একবারই কাজ করে।',
  recoveryLegacyBody:
    'এই ভল্টটি পুরনো সংস্করণে তৈরি। আপনাকে দেওয়া মাস্টার পাসওয়ার্ড লিখুন — এরপর নতুন পাসওয়ার্ড সেট করবেন এবং নিজস্ব রিকভারি কী পাবেন।',
  recoveryKeyPlaceholder: 'XXXX-XXXX-XXXX-XXXX-XXXX-XXXX',
  legacyMasterPlaceholder: 'পুরনো মাস্টার পাসওয়ার্ড',
  continue: 'এগিয়ে যান',
  checking: 'যাচাই হচ্ছে…',
  back: 'ফিরে যান',

  newPasswordTitle: 'নতুন পাসওয়ার্ড সেট করুন',
  newPasswordBody: 'আপনি রিকভারি কী ব্যবহার করেছেন। এগোনোর আগে এমন একটি পাসওয়ার্ড সেট করুন যা শুধু আপনি জানেন।',
  newPasswordPlaceholder: 'নতুন পাসওয়ার্ড',
  confirmNewPasswordPlaceholder: 'নতুন পাসওয়ার্ড আবার লিখুন',
  savePassword: 'পাসওয়ার্ড সংরক্ষণ',
  saving: 'সংরক্ষণ হচ্ছে…',

  appName: 'NaviGuard',
  gallery: '🖼 গ্যালারি',
  settings: 'সেটিংস',
  selectFolderTitle: 'সুরক্ষার জন্য একটি ফোল্ডার বেছে নিন — USB ড্রাইভ বা ফোনের স্টোরেজ',
  selectFolderNote: 'বেছে নেওয়া ফোল্ডারের শুধু উপরের স্তরের ফাইলগুলো সুরক্ষিত হয় — সাবফোল্ডার এখনো অন্তর্ভুক্ত নয়।',
  chooseFolder: 'ফোল্ডার বেছে নিন',
  changeFolder: 'ফোল্ডার বদলান',
  filesCount: (n: number) => `${n}টি ফাইল`,
  selectedHint: (n: number) => `${n}টি নির্বাচিত — লক/আনলক শুধু এগুলোর উপর কাজ করবে`,
  selectHint: 'একটি ফাইল বাছতে ট্যাপ করুন, অথবা কিছু না বেছে সব ফাইলে কাজ করুন',
  lockAll: '🔒 সব লক',
  lockN: (n: number) => `🔒 লক (${n})`,
  unlockAll: '🔓 সব আনলক',
  unlockN: (n: number) => `🔓 আনলক (${n})`,
  failedFile: (name: string) => `ব্যর্থ: ${name}`,
  opSummary: (ok: number, failed: number) => `${ok}টি সম্পন্ন, ${failed}টি ব্যর্থ`,

  hiddenGallery: 'হিডেন গ্যালারি',
  refresh: 'রিফ্রেশ',
  galleryIntro:
    'একটি ফোল্ডার বেছে নিন, তারপর লুকানোর জন্য ছবি নির্বাচন করুন। লুকানো ছবি গ্যালারি বা ফাইল ম্যানেজারে দেখা যায় না, আর এখানে দেখার সময় শুধু মেমরিতে ডিক্রিপ্ট হয়, শুধু যতক্ষণ আপনি দেখছেন।',
  noFolders: 'এখনো কোনো ফোল্ডার যোগ করা হয়নি। নিচে যোগ করুন।',
  addFolder: '+ ফোল্ডার যোগ করুন',
  remove: 'সরান',
  noPhotos: 'এই ফোল্ডারে কোনো ছবি পাওয়া যায়নি।',
  galleryLegend: '🔒 লুকানো আছে · 🔓 ট্যাপ করে বাছুন, তারপর লুকান',
  hide: '🔒 লুকান',
  hideN: (n: number) => `🔒 লুকান (${n})`,
  hiding: (cur: number, total: number, name: string) => `লুকানো হচ্ছে ${cur}/${total} — ${name}`,
  failed: 'ব্যর্থ',
  done: 'সম্পন্ন',
  hiddenOk: (n: number) => `${n}টি ছবি লুকানো হয়েছে।`,
  hiddenPartial: (ok: number, failed: number) => `${ok}টি লুকানো হয়েছে, ${failed}টি ব্যর্থ`,
  ok: 'ঠিক আছে',

  filesTab: 'ফাইল',
  vaultTab: 'ভল্ট',
  yourFolders: 'আপনার ফোল্ডার',
  placesIntro: 'একটি USB ড্রাইভ বা ফোনের ফোল্ডার যোগ করুন। NaviGuard এটি মনে রাখবে, যাতে আবার সহজে খুলতে পারেন।',
  noPlaces: 'এখনো কোনো ফোল্ডার নেই।',
  emptyFolder: 'এই ফোল্ডারটি খালি।',
  tapHint: 'খুলতে ট্যাপ করুন · বাছতে লং-প্রেস করুন',
  itemsSelected: (n: number) => `${n}টি নির্বাচিত`,
  clearSelection: 'বাতিল',
  lockAction: '🔒 লক',
  unlockAction: '🔓 আনলক',
  moveToVault: 'ভল্টে সরান',
  copyToVault: 'ভল্টে কপি',
  working: (i: number, n: number, name: string, pct: number) => `${i}/${n} · ${pct}% · ${name}`,
  foldersSkipped: 'ফোল্ডার বাদ দেওয়া হয়েছে — ফোল্ডারের ফাইলে কাজ করতে ফোল্ডারটি খুলুন।',

  vaultTitle: 'প্রাইভেট ভল্ট',
  vaultIntro:
    'এখানকার ফাইল NaviGuard-এর ভেতরে এনক্রিপ্ট করা থাকে এবং অন্য কোনো অ্যাপ দেখতে পায় না। NaviGuard আনইনস্টল করলে এগুলো মুছে যাবে — রাখতে চাইলে আগে এক্সপোর্ট করুন।',
  vaultEmpty: 'আপনার ভল্ট খালি। ফাইল ট্যাবে একটি ফোল্ডার খুলুন, ফাইল বাছুন এবং "ভল্টে সরান" চাপুন।',
  exportSelected: 'এক্সপোর্ট',
  deleteSelected: 'মুছুন',
  deleteConfirmTitle: 'স্থায়ীভাবে মুছবেন?',
  deleteConfirmBody: (n: number) => `${n}টি আইটেম ভল্ট থেকে মুছে যাবে। এটি আর ফেরানো যাবে না।`,
  cancel: 'বাতিল',

  close: 'বন্ধ',
  decrypting: (pct: number) => `ডিক্রিপ্ট হচ্ছে… ${pct}%`,
  errTooLargeToPreview: 'এখানে দেখানোর জন্য অনেক বড় — এক্সপোর্ট বা আনলক করুন।',
  errNoAppToOpen: 'এই ফোনে এমন কোনো অ্যাপ নেই যা এই ফাইল খুলতে পারে',
  openExternalWarning:
    'এই ধরনের ফাইল অন্য অ্যাপে খোলে। NaviGuard একটি অস্থায়ী কপি ডিক্রিপ্ট করে, খোলা থাকা অবস্থায় অন্য অ্যাপটি তা পড়তে পারে, এবং আপনি ফিরে এলে কপিটি মুছে যায়।',
  openWithApp: 'অ্যাপ দিয়ে খুলুন…',

  biometricUnlock: 'বায়োমেট্রিক আনলক',
  enabled: 'চালু',
  off: 'বন্ধ',
  biometricUnavailable: 'এই ডিভাইসে উপলব্ধ নয়',
  newRecoveryKey: 'নতুন রিকভারি কী তৈরি করুন',
  newRecoveryKeyNote: 'পুরনো রিকভারি কী সঙ্গে সঙ্গে অকার্যকর হয়ে যাবে।',
  privacyPolicy: 'গোপনীয়তা নীতি',
  aboutRow: 'NAVICORE-এর একটি অ্যাপ — navicore.co',
  noDataRow: 'আপনার ফাইল কখনো ফোনের বাইরে যায় না। ইন্টারনেট শুধু বিজ্ঞাপন আর Pro বিলিংয়ের জন্য ব্যবহার হয়।',
  version: 'ভার্সন',

  proRowLabel: 'NaviGuard Pro',
  proRowFree: 'বিজ্ঞাপনসহ ফ্রি — বিজ্ঞাপন সরাতে ট্যাপ করুন',
  proRowActive: 'Pro চালু — কোনো বিজ্ঞাপন নেই',
  proRowActiveUntil: (date: string) => `Pro চালু — কোনো বিজ্ঞাপন নেই · ${date} পর্যন্ত`,
  proTitle: 'NaviGuard Pro',
  proSubtitle: 'সব ফিচার ফ্রি-ই থাকবে। Pro নিলে সব বিজ্ঞাপন চলে যাবে আর অ্যাপটির উন্নয়নে সাহায্য হবে।',
  proBenefitNoAds: 'কোনো ব্যানার, ফুল-স্ক্রিন বা ভিডিও বিজ্ঞাপন নেই',
  proBenefitSame: 'USB লক, প্রাইভেট ভল্ট আর হিডেন গ্যালারি — ফ্রি বা Pro, সবই একইভাবে চলবে',
  proBenefitSupport: 'বাংলাদেশের একজন স্বাধীন ডেভেলপারকে সাপোর্ট করুন',
  proPrice: (price: string) => `প্রতি ৬ মাসে ${price}`,
  proTrial: (price: string) => `৩ দিন ফ্রি ট্রায়াল, তারপর প্রতি ৬ মাসে ${price}। Google Play থেকে যেকোনো সময় বাতিল করতে পারবেন।`,
  proStartTrial: '৩ দিনের ফ্রি ট্রায়াল শুরু করুন',
  proSubscribe: 'সাবস্ক্রাইব করুন',
  proRestore: 'আগের কেনা ফিরিয়ে আনুন',
  proRestored: 'Pro ফিরে এসেছে — ধন্যবাদ!',
  proNothingToRestore: 'এই Google অ্যাকাউন্টে কোনো চালু Pro সাবস্ক্রিপশন পাওয়া যায়নি।',
  proManage: 'সাবস্ক্রিপশন ম্যানেজ করুন',
  proThanks: 'ধন্যবাদ! এখন থেকে কোনো বিজ্ঞাপন দেখাবে না।',
  proPurchaseFailed: 'কেনা সম্পন্ন হয়নি। আপনার কোনো টাকা কাটা হয়নি।',
  proOffline: 'সাবস্ক্রাইব করতে ইন্টারনেট চালু করুন। ইন্টারনেট ছাড়াও NaviGuard-এর সবকিছু চলবে।',
  proLoading: 'দাম লোড হচ্ছে…',
  watchAdTitle: 'একটা ছোট ভিডিও দেখুন — ২৪ ঘণ্টা কোনো বিজ্ঞাপন নেই',
  watchAdNotReady: 'এই মুহূর্তে কোনো ভিডিও নেই। এক মিনিট পরে আবার চেষ্টা করুন।',
  watchAdThanks: 'হয়ে গেছে! আগামী ২৪ ঘণ্টা কোনো বিজ্ঞাপন দেখাবে না।',
  adFreeUntil: (time: string) => `${time} পর্যন্ত বিজ্ঞাপন নেই`,
  privacyOptions: 'বিজ্ঞাপনের প্রাইভেসি সেটিংস'
};

export const STRINGS: Record<Lang, Strings> = { en, bn };

/** Device default: Bangla if the system locale is Bangla, else English. */
export function detectDeviceLang(): Lang {
  try {
    const locale = Intl.DateTimeFormat().resolvedOptions().locale ?? '';
    return locale.toLowerCase().startsWith('bn') ? 'bn' : 'en';
  } catch {
    return 'en';
  }
}
