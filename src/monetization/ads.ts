import mobileAds, {
  AdEventType,
  AdsConsent,
  AdsConsentPrivacyOptionsRequirementStatus,
  AppOpenAd,
  InterstitialAd,
  RewardedAd,
  RewardedAdEventType
} from 'react-native-google-mobile-ads';
import { suspendAutoLock } from '../store/autoLock';
import { AD_UNITS, CAPS } from './config';
import { adsAllowedNow, useMonetization } from './useMonetization';

/**
 * Ads controller. Every function here is safe to call offline or before
 * init: failures are swallowed, nothing blocks the app, and no NaviGuard
 * feature ever waits on an ad.
 *
 * Full-screen ads open their own Activity, which sends NaviGuard to the
 * background — so each show holds suspendAutoLock() until CLOSED/ERROR,
 * otherwise the vault would lock behind every ad.
 */

let canRequestAds = false;
let initialized = false;
let privacyOptionsRequired = false;

let interstitial: InterstitialAd | null = null;
let appOpen: AppOpenAd | null = null;
let rewarded: RewardedAd | null = null;

let lastInterstitialAt = 0;
let lastAppOpenAt = 0;
let showingFullScreen = false;

function lastFullScreenAt(): number {
  return Math.max(lastInterstitialAt, lastAppOpenAt);
}

export async function initAds(): Promise<void> {
  if (initialized) return;
  try {
    // UMP consent (EEA/UK/CH and US-state regulations). Shows the form only
    // where required; elsewhere returns immediately. Fails offline.
    const info = await AdsConsent.gatherConsent();
    canRequestAds = info.canRequestAds;
    privacyOptionsRequired =
      info.privacyOptionsRequirementStatus === AdsConsentPrivacyOptionsRequirementStatus.REQUIRED;
  } catch {
    // Offline or form error: use whatever consent was stored earlier.
    try {
      const info = await AdsConsent.getConsentInfo();
      canRequestAds = info.canRequestAds;
    } catch {
      canRequestAds = false;
    }
  }
  if (!canRequestAds) return;
  try {
    await mobileAds().initialize();
    initialized = true;
    preloadAll();
  } catch {
    /* retried on next foreground */
  }
}

export function isPrivacyOptionsRequired(): boolean {
  return privacyOptionsRequired;
}

export async function showPrivacyOptions(): Promise<void> {
  const release = suspendAutoLock();
  try {
    await AdsConsent.showPrivacyOptionsForm();
  } catch {
    /* ignore */
  } finally {
    release();
  }
}

function preloadAll() {
  if (!initialized || !adsAllowedNow()) return;
  loadInterstitial();
  loadAppOpen();
  loadRewarded();
}

function loadInterstitial() {
  if (!initialized || interstitial) return;
  const ad = InterstitialAd.createForAdRequest(AD_UNITS.interstitial);
  ad.addAdEventListener(AdEventType.ERROR, () => {
    if (interstitial === ad) interstitial = null;
  });
  interstitial = ad;
  ad.load();
}

function loadAppOpen() {
  if (!initialized || appOpen) return;
  const ad = AppOpenAd.createForAdRequest(AD_UNITS.appOpen);
  ad.addAdEventListener(AdEventType.ERROR, () => {
    if (appOpen === ad) appOpen = null;
  });
  appOpen = ad;
  ad.load();
}

function loadRewarded() {
  if (!initialized || rewarded) return;
  const ad = RewardedAd.createForAdRequest(AD_UNITS.rewarded);
  ad.addAdEventListener(AdEventType.ERROR, () => {
    if (rewarded === ad) rewarded = null;
  });
  rewarded = ad;
  ad.load();
}

/** Shows a loaded full-screen ad with auto-lock held until it closes. */
function showFullScreen(ad: InterstitialAd | AppOpenAd | RewardedAd, onDone: () => void): boolean {
  if (showingFullScreen || !ad.loaded) return false;
  showingFullScreen = true;
  const release = suspendAutoLock();
  let finished = false;
  const unsubs: Array<() => void> = [];
  const finish = () => {
    if (finished) return;
    finished = true;
    unsubs.forEach((u) => u());
    showingFullScreen = false;
    release();
    onDone();
  };
  // The three ad classes' listener signatures differ only in generics;
  // narrow to the shared AdEventType overload.
  const listen = (ad as InterstitialAd).addAdEventListener.bind(ad) as InterstitialAd['addAdEventListener'];
  unsubs.push(listen(AdEventType.CLOSED, finish));
  unsubs.push(listen(AdEventType.ERROR, finish));
  ad.show().catch(finish);
  return true;
}

/**
 * After a finished lock/unlock/import/export job. Capped; silently does
 * nothing when offline, not loaded, Pro, or in an ad-free window.
 */
export function maybeShowInterstitial(): void {
  if (!initialized || !adsAllowedNow()) return;
  const now = Date.now();
  if (now - lastInterstitialAt < CAPS.interstitialMs || now - lastFullScreenAt() < CAPS.fullScreenGapMs) {
    loadInterstitial();
    return;
  }
  const ad = interstitial;
  if (!ad) {
    loadInterstitial();
    return;
  }
  const shown = showFullScreen(ad, () => {
    lastInterstitialAt = Date.now();
    interstitial = null;
    loadInterstitial();
  });
  if (!shown) loadInterstitial();
}

/**
 * When the user returns to NaviGuard after being away. Shown over the
 * unlock screen (the vault is already locked), never over vault content.
 */
export function maybeShowAppOpen(awayMs: number): void {
  if (!initialized) {
    initAds().catch(() => undefined);
    return;
  }
  if (!adsAllowedNow() || awayMs < CAPS.appOpenMinAwayMs) return;
  const now = Date.now();
  if (now - lastAppOpenAt < CAPS.appOpenMs || now - lastFullScreenAt() < CAPS.fullScreenGapMs) return;
  const ad = appOpen;
  if (!ad) {
    loadAppOpen();
    return;
  }
  showFullScreen(ad, () => {
    lastAppOpenAt = Date.now();
    appOpen = null;
    loadAppOpen();
  });
}

export type RewardResult = 'rewarded' | 'not_ready' | 'dismissed';

/** User-initiated: watch a video for 24 h without ads. */
export function showRewardedForAdFree(): Promise<RewardResult> {
  return new Promise((resolve) => {
    if (!initialized) {
      initAds().catch(() => undefined);
      resolve('not_ready');
      return;
    }
    const ad = rewarded;
    if (!ad || !ad.loaded) {
      loadRewarded();
      resolve('not_ready');
      return;
    }
    let earned = false;
    const unsub = ad.addAdEventListener(RewardedAdEventType.EARNED_REWARD, () => {
      earned = true;
      useMonetization.getState().grantRewardedAdFree().catch(() => undefined);
    });
    const shown = showFullScreen(ad, () => {
      unsub();
      rewarded = null;
      loadRewarded();
      resolve(earned ? 'rewarded' : 'dismissed');
    });
    if (!shown) {
      unsub();
      resolve('not_ready');
    }
  });
}

/** True when a rewarded video can be shown right now. */
export function isRewardedReady(): boolean {
  return !!rewarded?.loaded;
}

export function isAdsInitialized(): boolean {
  return initialized;
}

/** Call when Pro/ad-free state changes or connectivity may have returned. */
export function onAdStateMaybeChanged(): void {
  if (!initialized) {
    initAds().catch(() => undefined);
    return;
  }
  preloadAll();
}
