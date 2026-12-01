import React, { useEffect, useState } from 'react';
import { Text, TextInput, TouchableOpacity, View } from 'react-native';
import { shared } from '../theme/styles';
import { colors } from '../theme/colors';
import { useGuardStore, useT } from '../store/useGuardStore';
import * as BiometricGate from '../crypto/biometricGate';
import { ErrorText, LanguageToggle, PrimaryButton } from '../components/common';
import { withAutoLockSuspended } from '../store/autoLock';

export default function UnlockScreen() {
  const t = useT();
  const [password, setPassword] = useState('');
  const [biometricReady, setBiometricReady] = useState(false);
  const busy = useGuardStore((s) => s.busy);
  const unlock = useGuardStore((s) => s.unlock);
  const unlockWithBiometric = useGuardStore((s) => s.unlockWithBiometric);
  const goToRecovery = useGuardStore((s) => s.goToRecovery);

  useEffect(() => {
    let cancelled = false;
    (async () => {
      const ready = (await BiometricGate.isAvailable()) && (await BiometricGate.isEnrolled());
      if (!cancelled) setBiometricReady(ready);
    })().catch(() => undefined);
    return () => {
      cancelled = true;
    };
  }, []);

  return (
    <View style={shared.screen}>
      <Text style={shared.title}>NaviGuard</Text>
      <Text style={shared.body}>{t.unlockPrompt}</Text>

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
        onSubmitEditing={() => password.length > 0 && unlock(password)}
      />
      <ErrorText />

      <PrimaryButton
        label={t.unlock}
        busyLabel={t.unlocking}
        busy={busy}
        disabled={password.length === 0}
        onPress={() => unlock(password)}
      />

      {biometricReady && !busy && (
        <TouchableOpacity
          style={shared.secondaryButton}
          onPress={() => withAutoLockSuspended(unlockWithBiometric)}
        >
          <Text style={shared.secondaryButtonText}>{t.unlockWithBiometrics}</Text>
        </TouchableOpacity>
      )}

      <TouchableOpacity style={shared.textButton} onPress={goToRecovery} disabled={busy}>
        <Text style={shared.textButtonText}>{t.forgotPassword}</Text>
      </TouchableOpacity>

      <View style={{ height: 32 }} />
      <LanguageToggle />
    </View>
  );
}
