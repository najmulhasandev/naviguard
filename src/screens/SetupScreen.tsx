import React, { useState } from 'react';
import { ScrollView, Text, TextInput, View } from 'react-native';
import { shared } from '../theme/styles';
import { colors } from '../theme/colors';
import { useGuardStore, useT } from '../store/useGuardStore';
import { ErrorText, LanguageToggle, PrimaryButton } from '../components/common';

export default function SetupScreen() {
  const t = useT();
  const [password, setPassword] = useState('');
  const [confirm, setConfirm] = useState('');
  const busy = useGuardStore((s) => s.busy);
  const completeSetup = useGuardStore((s) => s.completeSetup);

  return (
    <ScrollView contentContainerStyle={shared.scrollScreen} keyboardShouldPersistTaps="handled">
      <View style={{ height: 24 }} />
      <LanguageToggle />
      <View style={{ height: 24 }} />
      <Text style={shared.title}>NaviGuard</Text>
      <Text style={shared.subtitle}>{t.byNavicore}</Text>
      <Text style={shared.body}>{t.tagline}</Text>

      <View style={{ height: 32 }} />
      <Text style={shared.sectionTitle}>{t.setupTitle}</Text>

      <TextInput
        style={shared.input}
        placeholder={t.passwordPlaceholder}
        placeholderTextColor={colors.placeholder}
        secureTextEntry
        autoCapitalize="none"
        autoCorrect={false}
        editable={!busy}
        value={password}
        onChangeText={setPassword}
      />
      <TextInput
        style={shared.input}
        placeholder={t.confirmPasswordPlaceholder}
        placeholderTextColor={colors.placeholder}
        secureTextEntry
        autoCapitalize="none"
        autoCorrect={false}
        editable={!busy}
        value={confirm}
        onChangeText={setConfirm}
      />
      <Text style={[shared.body, { textAlign: 'left' }]}>{t.setupNote}</Text>

      <ErrorText />

      <PrimaryButton
        label={t.createVault}
        busyLabel={t.creatingVault}
        busy={busy}
        disabled={password.length === 0}
        onPress={() => completeSetup(password, confirm)}
      />
      {busy && <Text style={[shared.body, { marginTop: 8 }]}>{t.slowKdfNote}</Text>}
    </ScrollView>
  );
}
