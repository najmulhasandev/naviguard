import React, { useEffect, useState } from 'react';
import { ActivityIndicator, ScrollView, Text, TouchableOpacity, View } from 'react-native';
import Purchases from 'react-native-purchases';
import { shared } from '../theme/styles';
import { colors } from '../theme/colors';
import { useGuardStore, useT } from '../store/useGuardStore';
import { withAutoLockSuspended } from '../store/autoLock';
import { Header, PrimaryButton } from '../components/common';
import { useMonetization } from '../monetization/useMonetization';
import { onAdStateMaybeChanged, showRewardedForAdFree } from '../monetization/ads';

function Bullet({ text }: { text: string }) {
  return (
    <View style={{ flexDirection: 'row', marginBottom: 10 }}>
      <Text style={{ color: colors.goldPrimary, fontSize: 16, width: 22 }}>✓</Text>
      <Text style={{ color: colors.textPrimary, fontSize: 15, flex: 1 }}>{text}</Text>
    </View>
  );
}

/**
 * Pro paywall. Never blocks anything: every feature is free; Pro only
 * removes ads. Works offline (shows a friendly note instead of a price).
 */
export default function ProScreen() {
  const t = useT();
  const lang = useGuardStore((s) => s.lang);
  const openSettings = useGuardStore((s) => s.openSettings);
  const { isPro, proExpires, pkg, purchasing, adFreeUntil, purchase, restore, refreshOffering, ready } =
    useMonetization();
  const [msg, setMsg] = useState<{ text: string; error: boolean } | null>(null);
  const [loadingPrice, setLoadingPrice] = useState(!pkg);
  const [restoring, setRestoring] = useState(false);
  const [watching, setWatching] = useState(false);

  useEffect(() => {
    let alive = true;
    refreshOffering().finally(() => alive && setLoadingPrice(false));
    return () => {
      alive = false;
    };
  }, [refreshOffering]);

  const product = pkg?.product;
  const price = product?.priceString ?? '';
  const hasTrial = !!product?.defaultOption?.freePhase || !!product?.introPrice;
  const locale = lang === 'bn' ? 'bn-BD' : 'en-GB';
  const fmtDate = (ms: number) => new Date(ms).toLocaleDateString(locale, { day: 'numeric', month: 'short', year: 'numeric' });
  const fmtTime = (ms: number) => new Date(ms).toLocaleString(locale, { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' });

  async function onBuy() {
    setMsg(null);
    // The Play billing sheet is another Activity — keep the vault unlocked.
    const r = await withAutoLockSuspended(() => purchase());
    if (r === 'ok') {
      setMsg({ text: t.proThanks, error: false });
      onAdStateMaybeChanged();
    } else if (r === 'error') {
      setMsg({ text: t.proPurchaseFailed, error: true });
    }
  }

  async function onRestore() {
    setMsg(null);
    setRestoring(true);
    const ok = await restore();
    setRestoring(false);
    setMsg(ok ? { text: t.proRestored, error: false } : { text: t.proNothingToRestore, error: true });
  }

  async function onManage() {
    await withAutoLockSuspended(() => Purchases.showManageSubscriptions()).catch(() => undefined);
  }

  async function onWatch() {
    setMsg(null);
    setWatching(true);
    const r = await showRewardedForAdFree();
    setWatching(false);
    if (r === 'rewarded') setMsg({ text: t.watchAdThanks, error: false });
    else if (r === 'not_ready') setMsg({ text: t.watchAdNotReady, error: true });
  }

  return (
    <View style={{ flex: 1, backgroundColor: colors.navyBase }}>
      <Header title={t.proTitle} onBack={openSettings} />
      <ScrollView contentContainerStyle={{ paddingHorizontal: 20, paddingBottom: 32 }}>
        <Text style={[shared.body, { textAlign: 'left', marginBottom: 18 }]}>{t.proSubtitle}</Text>
        <Bullet text={t.proBenefitNoAds} />
        <Bullet text={t.proBenefitSame} />
        <Bullet text={t.proBenefitSupport} />

        <View
          style={{
            marginTop: 18,
            padding: 16,
            borderRadius: 12,
            borderWidth: 1,
            borderColor: colors.goldPrimary,
            backgroundColor: colors.navyElevated
          }}
        >
          {isPro ? (
            <>
              <Text style={{ color: colors.success, fontSize: 16, fontWeight: '700' }}>
                {proExpires && proExpires < Number.MAX_SAFE_INTEGER ? t.proRowActiveUntil(fmtDate(proExpires)) : t.proRowActive}
              </Text>
              <TouchableOpacity style={[shared.secondaryButton, { marginTop: 14 }]} onPress={onManage}>
                <Text style={shared.secondaryButtonText}>{t.proManage}</Text>
              </TouchableOpacity>
            </>
          ) : !ready || loadingPrice ? (
            <View style={{ flexDirection: 'row', alignItems: 'center' }}>
              <ActivityIndicator color={colors.goldPrimary} />
              <Text style={[shared.body, { marginLeft: 10 }]}>{t.proLoading}</Text>
            </View>
          ) : !pkg ? (
            <Text style={[shared.body, { textAlign: 'left' }]}>{t.proOffline}</Text>
          ) : (
            <>
              <Text style={{ color: colors.textPrimary, fontSize: 22, fontWeight: '700' }}>{t.proPrice(price)}</Text>
              {hasTrial && (
                <Text style={{ color: colors.textSecondary, fontSize: 13, marginTop: 6 }}>{t.proTrial(price)}</Text>
              )}
              <PrimaryButton
                label={hasTrial ? t.proStartTrial : t.proSubscribe}
                busy={purchasing}
                onPress={onBuy}
                style={{ marginTop: 16 }}
              />
            </>
          )}
        </View>

        {!isPro && (
          <>
            <TouchableOpacity style={[shared.secondaryButton, watching && { opacity: 0.6 }]} disabled={watching} onPress={onWatch}>
              <Text style={shared.secondaryButtonText}>{t.watchAdTitle}</Text>
            </TouchableOpacity>
            {adFreeUntil > Date.now() && (
              <Text style={{ color: colors.success, marginTop: 8, textAlign: 'center' }}>{t.adFreeUntil(fmtTime(adFreeUntil))}</Text>
            )}
          </>
        )}

        <TouchableOpacity style={{ marginTop: 18, alignSelf: 'center' }} disabled={restoring} onPress={onRestore}>
          <Text style={{ color: colors.goldPrimary, fontSize: 14 }}>{restoring ? '…' : t.proRestore}</Text>
        </TouchableOpacity>

        {msg && (
          <Text style={{ color: msg.error ? colors.danger : colors.success, marginTop: 14, textAlign: 'center' }}>{msg.text}</Text>
        )}
      </ScrollView>
    </View>
  );
}
