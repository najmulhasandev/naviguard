import Constants from 'expo-constants';
import { TestIds } from 'react-native-google-mobile-ads';

/**
 * Monetization IDs. Only the `production` variant (Play builds) serves real
 * ads — development/preview builds always use Google's test units, so we
 * never click our own live ads (an AdMob policy violation).
 *
 * AdMob app:  ca-app-pub-3627680489054841~6171485549  (app.config.ts)
 * RevenueCat: project 44a0feb2, app app5f18547e8d, entitlement "pro".
 */
const IS_PRODUCTION = Constants.expoConfig?.extra?.appVariant === 'production';

const LIVE = {
  banner: 'ca-app-pub-3627680489054841/3318091491',
  interstitial: 'ca-app-pub-3627680489054841/1360965812',
  appOpen: 'ca-app-pub-3627680489054841/3408544655',
  rewarded: 'ca-app-pub-3627680489054841/1454345480'
} as const;

export const AD_UNITS = IS_PRODUCTION
  ? LIVE
  : {
      banner: TestIds.ADAPTIVE_BANNER,
      interstitial: TestIds.INTERSTITIAL,
      appOpen: TestIds.APP_OPEN,
      rewarded: TestIds.REWARDED
    };

/** RevenueCat public Google SDK key — public by design, safe in the app. */
export const REVENUECAT_ANDROID_KEY = 'goog_bzJPqnoRsaRIwhABGdLvGHvMfCB';
export const PRO_ENTITLEMENT = 'pro';

/** Frequency caps — tuned to earn without driving users away. */
export const CAPS = {
  /** Min gap between interstitials. */
  interstitialMs: 3 * 60 * 1000,
  /** Min gap between app-open ads. */
  appOpenMs: 4 * 60 * 1000,
  /** App must have been away at least this long before an app-open ad. */
  appOpenMinAwayMs: 30 * 1000,
  /** No interstitial right after an app-open ad (and vice versa). */
  fullScreenGapMs: 60 * 1000,
  /** Reward for watching a rewarded video. */
  rewardAdFreeMs: 24 * 60 * 60 * 1000
} as const;
