import React from 'react';
import { ActivityIndicator, Text, TouchableOpacity, View } from 'react-native';
import { shared } from '../theme/styles';
import { colors } from '../theme/colors';
import { useGuardStore, useT } from '../store/useGuardStore';

export function ErrorText() {
  const t = useT();
  const error = useGuardStore((s) => s.error);
  const errorDetail = useGuardStore((s) => s.errorDetail);
  if (!error) return null;
  return (
    <Text style={shared.errorText}>
      {t[error]}
      {errorDetail ? `: ${errorDetail}` : ''}
    </Text>
  );
}

export function PrimaryButton({
  label,
  busyLabel,
  busy,
  disabled,
  onPress,
  style
}: {
  label: string;
  busyLabel?: string;
  busy?: boolean;
  disabled?: boolean;
  onPress: () => void;
  style?: object;
}) {
  const inactive = !!busy || !!disabled;
  return (
    <TouchableOpacity
      style={[shared.primaryButton, style, inactive && { opacity: 0.6 }]}
      disabled={inactive}
      onPress={onPress}
    >
      {busy ? (
        <View style={{ flexDirection: 'row', alignItems: 'center' }}>
          <ActivityIndicator color={colors.navyDeep} style={{ marginRight: 10 }} />
          <Text style={shared.primaryButtonText}>{busyLabel ?? label}</Text>
        </View>
      ) : (
        <Text style={shared.primaryButtonText}>{label}</Text>
      )}
    </TouchableOpacity>
  );
}

export function LanguageToggle() {
  const t = useT();
  const lang = useGuardStore((s) => s.lang);
  const setLang = useGuardStore((s) => s.setLang);
  const option = (value: 'en' | 'bn', label: string) => (
    <TouchableOpacity
      key={value}
      onPress={() => setLang(value)}
      accessibilityRole="button"
      accessibilityState={{ selected: lang === value }}
      style={{
        paddingVertical: 6,
        paddingHorizontal: 14,
        borderRadius: 16,
        backgroundColor: lang === value ? colors.goldPrimary : 'transparent',
        borderWidth: 1,
        borderColor: colors.goldPrimary
      }}
    >
      <Text style={{ color: lang === value ? colors.navyDeep : colors.goldPrimary, fontWeight: '600' }}>
        {label}
      </Text>
    </TouchableOpacity>
  );
  return (
    <View style={{ flexDirection: 'row', gap: 8, justifyContent: 'center' }}>
      {option('en', t.langEnglish)}
      {option('bn', t.langBangla)}
    </View>
  );
}

export function Header({ title, onBack, right }: { title: string; onBack?: () => void; right?: React.ReactNode }) {
  return (
    <View
      style={{
        flexDirection: 'row',
        alignItems: 'center',
        justifyContent: 'space-between',
        paddingHorizontal: 20,
        paddingTop: 12,
        marginBottom: 16
      }}
    >
      <View style={{ flexDirection: 'row', alignItems: 'center', flexShrink: 1 }}>
        {onBack && (
          <TouchableOpacity onPress={onBack} style={{ marginRight: 16 }} hitSlop={12} accessibilityRole="button">
            <Text style={{ color: colors.goldPrimary, fontSize: 26 }}>‹</Text>
          </TouchableOpacity>
        )}
        <Text style={{ color: colors.textPrimary, fontSize: 20, fontWeight: '700' }} numberOfLines={1}>
          {title}
        </Text>
      </View>
      {right}
    </View>
  );
}
