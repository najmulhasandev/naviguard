import React, { useState } from 'react';
import { Text, TextInput, TouchableOpacity, View } from 'react-native';
import { shared } from '../theme/styles';
import { colors } from '../theme/colors';
import { useGuardStore, useT } from '../store/useGuardStore';
import { ErrorText, PrimaryButton } from '../components/common';

/**
 * Recovery with the per-install recovery key (1.1.0+). For vaults created
 * by older builds that haven't been unlocked since upgrading, it accepts
 * the old master password instead — the app no longer contains it, the
 * user must type it.
 */
export default function RecoveryScreen() {
  const t = useT();
  const [input, setInput] = useState('');
  const busy = useGuardStore((s) => s.busy);
  const legacy = useGuardStore((s) => s.legacyRecovery);
  const unlockWithRecovery = useGuardStore((s) => s.unlockWithRecovery);
  const cancelRecovery = useGuardStore((s) => s.cancelRecovery);

  return (
    <View style={shared.screen}>
      <Text style={shared.title}>{t.recoveryTitle}</Text>
      <Text style={shared.body}>{legacy ? t.recoveryLegacyBody : t.recoveryBody}</Text>

      <TextInput
        style={[shared.input, !legacy && { fontFamily: 'monospace', letterSpacing: 1 }]}
        placeholder={legacy ? t.legacyMasterPlaceholder : t.recoveryKeyPlaceholder}
        placeholderTextColor={colors.placeholder}
        secureTextEntry={legacy}
        autoCapitalize={legacy ? 'none' : 'characters'}
        autoCorrect={false}
        editable={!busy}
        value={input}
        onChangeText={setInput}
      />
      <ErrorText />

      <PrimaryButton
        label={t.continue}
        busyLabel={t.checking}
        busy={busy}
        disabled={input.trim().length === 0}
        onPress={() => unlockWithRecovery(input)}
      />

      <TouchableOpacity style={shared.textButton} onPress={cancelRecovery} disabled={busy}>
        <Text style={shared.textButtonText}>{t.back}</Text>
      </TouchableOpacity>
    </View>
  );
}
