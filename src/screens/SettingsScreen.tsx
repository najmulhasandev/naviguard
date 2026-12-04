import React, { useEffect, useState } from 'react';
import { Linking, ScrollView, Switch, Text, TouchableOpacity, View } from 'react-native';
import Constants from 'expo-constants';
import { shared } from '../theme/styles';
import { colors } from '../theme/colors';
import { useGuardStore, useT } from '../store/useGuardStore';
import * as BiometricGate from '../crypto/biometricGate';
import { ErrorText, Header, LanguageToggle } from '../components/common';
import { withAutoLockSuspended } from '../store/autoLock';
import AdBanner from '../components/AdBanner';
import { useMonetization } from '../monetization/useMonetization';
import { isPrivacyOptionsRequired, showPrivacyOptions } from '../monetization/ads';

const PRIVACY_URL =
  (Constants.expoConfig?.extra?.privacyPolicyUrl as string | undefined) ?? 'https://navicore.co/privacy/naviguard';

function Row({ label, value }: { label: string; value: string }) {
  return (
    <View style={{ paddingVertical: 14, borderBottomWidth: 1, borderBottomColor: colors.divider }}>
      <Text style={{ color: colors.textPrimary, fontSize: 15, fontWeight: '600' }}>{label}</Text>
      <Text style={{ color: colors.textSecondary, fontSize: 13, marginTop: 2 }}>{value}</Text>
    </View>
  );
}

export default function SettingsScreen() {
  const t = useT();
  const backToVaultHome = useGuardStore((s) => s.backToVaultHome);
  const vaultKey = useGuardStore((s) => s.vaultKey);
  const lang = useGuardStore((s) => s.lang);
  const busy = useGuardStore((s) => s.busy);
  const regenerateRecoveryKey = useGuardStore((s) => s.regenerateRecoveryKey);
  const openPro = useGuardStore((s) => s.openPro);
  const isPro = useMonetization((s) => s.isPro);

  const [biometricAvailable, setBiometricAvailable] = useState(false);
  const [biometricEnabled, setBiometricEnabled] = useState(false);

  useEffect(() => {
    let cancelled = false;
    (async () => {
      const available = await BiometricGate.isAvailable();
      const enrolled = await BiometricGate.isEnrolled();
      if (!cancelled) {
        setBiometricAvailable(available);
        setBiometricEnabled(enrolled);
      }
    })().catch(() => undefined);
    return () => {
      cancelled = true;
    };
  }, []);

  async function toggleBiometric(checked: boolean) {
    try {
      if (checked) {
        if (!vaultKey) return;
        await withAutoLockSuspended(() => BiometricGate.enroll(vaultKey, t.biometricPromptEnable));
        setBiometricEnabled(true);
      } else {
        await BiometricGate.disable();
        setBiometricEnabled(false);
      }
    } catch {
      setBiometricEnabled(await BiometricGate.isEnrolled());
    }
  }

  return (
    <View style={{ flex: 1, backgroundColor: colors.navyBase }}>
      <Header title={t.settings} onBack={backToVaultHome} />

      <ScrollView contentContainerStyle={{ paddingHorizontal: 20, paddingBottom: 32 }}>
        <TouchableOpacity
          onPress={openPro}
          style={{ paddingVertical: 14, borderBottomWidth: 1, borderBottomColor: colors.divider }}
        >
          <Text style={{ color: colors.goldPrimary, fontSize: 15, fontWeight: '700' }}>⭐ {t.proRowLabel}</Text>
          <Text style={{ color: isPro ? colors.success : colors.textSecondary, fontSize: 13, marginTop: 2 }}>
            {isPro ? t.proRowActive : t.proRowFree}
          </Text>
        </TouchableOpacity>

        <View style={{ paddingVertical: 14, borderBottomWidth: 1, borderBottomColor: colors.divider }}>
          <Text style={{ color: colors.textPrimary, fontSize: 15, fontWeight: '600', marginBottom: 10 }}>
            {t.language}
          </Text>
          <View style={{ alignItems: 'flex-start' }}>
            <LanguageToggle />
          </View>
        </View>

        <View
          style={{
            flexDirection: 'row',
            justifyContent: 'space-between',
            alignItems: 'center',
            paddingVertical: 14,
            borderBottomWidth: 1,
            borderBottomColor: colors.divider
          }}
        >
          <View style={{ flexShrink: 1 }}>
            <Text style={{ color: colors.textPrimary, fontSize: 15, fontWeight: '600' }}>{t.biometricUnlock}</Text>
            <Text style={{ color: colors.textSecondary, fontSize: 13 }}>
              {!biometricAvailable ? t.biometricUnavailable : biometricEnabled ? t.enabled : t.off}
            </Text>
          </View>
          <Switch value={biometricEnabled} disabled={!biometricAvailable} onValueChange={toggleBiometric} />
        </View>

        <TouchableOpacity
          onPress={regenerateRecoveryKey}
          disabled={busy}
          style={{ paddingVertical: 14, borderBottomWidth: 1, borderBottomColor: colors.divider }}
        >
          <Text style={{ color: colors.goldPrimary, fontSize: 15, fontWeight: '600' }}>{t.newRecoveryKey}</Text>
          <Text style={{ color: colors.textSecondary, fontSize: 13, marginTop: 2 }}>{t.newRecoveryKeyNote}</Text>
        </TouchableOpacity>
        <ErrorText />

        {isPrivacyOptionsRequired() && (
          <TouchableOpacity
            onPress={showPrivacyOptions}
            style={{ paddingVertical: 14, borderBottomWidth: 1, borderBottomColor: colors.divider }}
          >
            <Text style={{ color: colors.goldPrimary, fontSize: 15, fontWeight: '600' }}>{t.privacyOptions}</Text>
          </TouchableOpacity>
        )}

        <Row label="NaviGuard" value={t.noDataRow} />
        <Row label={t.version} value={Constants.expoConfig?.version ?? '—'} />
        <Row label="NAVICORE" value={t.aboutRow} />

        <TouchableOpacity
          style={shared.secondaryButton}
          // Not suspended: leaving for the browser should lock the vault.
          onPress={() => Linking.openURL(`${PRIVACY_URL}${lang === 'bn' ? '#bn' : ''}`)}
        >
          <Text style={shared.secondaryButtonText}>{t.privacyPolicy}</Text>
        </TouchableOpacity>
      </ScrollView>
      <AdBanner />
    </View>
  );
}
