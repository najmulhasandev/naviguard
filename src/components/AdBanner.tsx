import React, { useState } from 'react';
import { View } from 'react-native';
import { BannerAd, BannerAdSize } from 'react-native-google-mobile-ads';
import { AD_UNITS } from '../monetization/config';
import { isAdsInitialized } from '../monetization/ads';
import { useAdsAllowed } from '../monetization/useMonetization';

/**
 * Bottom banner for list screens (Files, Vault, Gallery, Settings).
 * Never placed over a photo/video viewer or on lock/setup/recovery screens.
 * Renders nothing for Pro / ad-free users, before consent, offline, or on
 * no-fill — no empty gap is left behind.
 */
export default function AdBanner() {
  const allowed = useAdsAllowed();
  const [failed, setFailed] = useState(false);
  if (!allowed || failed || !isAdsInitialized()) return null;
  return (
    <View style={{ alignItems: 'center' }}>
      <BannerAd
        unitId={AD_UNITS.banner}
        size={BannerAdSize.ANCHORED_ADAPTIVE_BANNER}
        onAdFailedToLoad={() => setFailed(true)}
      />
    </View>
  );
}
