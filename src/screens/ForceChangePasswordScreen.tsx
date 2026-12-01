import React, { useState } from 'react';
import { Text, TextInput, View } from 'react-native';
import { shared } from '../theme/styles';
import { colors } from '../theme/colors';
import { useGuardStore, useT } from '../store/useGuardStore';
import { ErrorText, PrimaryButton } from '../components/common';

/**
 * Reachable ONLY via a successful recovery unlock. No back button, no skip —
 * recovery always forces a fresh password before anything else is reachable.
 */
export default function ForceChangePasswordScreen() {
  const t = useT();
  const [newPassword, setNewPassword] = useState('');
  const [confirm, setConfirm] = useState('');
  const busy = useGuardStore((s) => s.busy);
  const completeForcedPasswordChange = useGuardStore((s) => s.completeForcedPasswordChange);

  return (
    <View style={shared.screen}>
      <Text style={shared.title}>{t.newPasswordTitle}</Text>
      <Text style={shared.body}>{t.newPasswordBody}</Text>

      <TextInput
        style={shared.input}
        placeholder={t.newPasswordPlaceholder}
        placeholderTextColor={colors.placeholder}
        secureTextEntry
        autoCapitalize="none"
        autoCorrect={false}
        editable={!busy}
        value={newPassword}
        onChangeText={setNewPassword}
      />
      <TextInput
        style={shared.input}
        placeholder={t.confirmNewPasswordPlaceholder}
        placeholderTextColor={colors.placeholder}
        secureTextEntry
        autoCapitalize="none"
        autoCorrect={false}
        editable={!busy}
        value={confirm}
        onChangeText={setConfirm}
      />
      <ErrorText />

      <PrimaryButton
        label={t.savePassword}
        busyLabel={t.saving}
        busy={busy}
        disabled={newPassword.length === 0}
        onPress={() => completeForcedPasswordChange(newPassword, confirm)}
      />
    </View>
  );
}
