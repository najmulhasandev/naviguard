import React, { useState } from 'react';
import { ScrollView, Share, Text, TouchableOpacity, View } from 'react-native';
import { shared } from '../theme/styles';
import { colors } from '../theme/colors';
import { useGuardStore, useT } from '../store/useGuardStore';
import { PrimaryButton } from '../components/common';
import { withAutoLockSuspended } from '../store/autoLock';

/**
 * Shown once per issued recovery key: after setup, after migrating a
 * legacy vault, or after "Create a new recovery key". No back path —
 * leaving the app without confirming re-issues a fresh key on next unlock.
 */
export default function RecoveryKeyScreen() {
  const t = useT();
  const key = useGuardStore((s) => s.pendingRecoveryKey);
  const reason = useGuardStore((s) => s.pendingRecoveryReason);
  const confirm = useGuardStore((s) => s.confirmRecoveryKeySaved);
  const [understood, setUnderstood] = useState(false);

  if (!key) return null;

  const note =
    reason === 'upgrade'
      ? t.recoveryKeyUpgradeNote
      : reason === 'used'
        ? t.recoveryKeyUsedNote
        : reason === 'manual'
          ? t.recoveryKeyManualNote
          : reason === 'resume'
            ? t.recoveryKeyResumeNote
            : null;

  return (
    <ScrollView contentContainerStyle={[shared.scrollScreen, { justifyContent: 'center' }]}>
      <Text style={shared.title}>{t.recoveryKeyTitle}</Text>
      {note && <Text style={[shared.body, { color: colors.goldPrimary }]}>{note}</Text>}
      <Text style={shared.body}>{t.recoveryKeyBody}</Text>

      <View
        style={{
          marginTop: 24,
          paddingVertical: 20,
          paddingHorizontal: 12,
          borderRadius: 12,
          borderWidth: 1.5,
          borderColor: colors.goldPrimary,
          backgroundColor: colors.navyElevated
        }}
      >
        <Text
          selectable
          accessibilityLabel={key.split('').join(' ')}
          style={{
            color: colors.textPrimary,
            fontFamily: 'monospace',
            fontSize: 20,
            letterSpacing: 1.5,
            textAlign: 'center',
            lineHeight: 32
          }}
        >
          {key.split('-').slice(0, 3).join('-')}
          {'\n'}
          {key.split('-').slice(3).join('-')}
        </Text>
      </View>

      <TouchableOpacity
        style={shared.secondaryButton}
        onPress={() => withAutoLockSuspended(() => Share.share({ message: `NaviGuard recovery key: ${key}` }))}
      >
        <Text style={shared.secondaryButtonText}>{t.recoveryKeyShare}</Text>
      </TouchableOpacity>

      <Text style={[shared.body, { color: colors.danger }]}>{t.recoveryKeyWarning}</Text>

      <TouchableOpacity
        onPress={() => setUnderstood((v) => !v)}
        accessibilityRole="checkbox"
        accessibilityState={{ checked: understood }}
        style={{ flexDirection: 'row', alignItems: 'center', marginTop: 20 }}
      >
        <View
          style={{
            width: 22,
            height: 22,
            borderRadius: 4,
            borderWidth: 1.5,
            borderColor: colors.goldPrimary,
            backgroundColor: understood ? colors.goldPrimary : 'transparent',
            alignItems: 'center',
            justifyContent: 'center',
            marginRight: 12
          }}
        >
          {understood && <Text style={{ color: colors.navyDeep, fontWeight: '700' }}>✓</Text>}
        </View>
        <Text style={{ color: colors.textPrimary, flex: 1 }}>{t.recoveryKeyConfirmCheck}</Text>
      </TouchableOpacity>

      <PrimaryButton label={t.recoveryKeyConfirm} disabled={!understood} onPress={confirm} />
    </ScrollView>
  );
}
