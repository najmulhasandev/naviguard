import React, { useState } from 'react';
import { FlatList, Text, TouchableOpacity, View } from 'react-native';
import { shared } from '../theme/styles';
import { colors } from '../theme/colors';
import { useGuardStore, useT } from '../store/useGuardStore';
import * as VaultFolderManager from '../vault/vaultFolderManager';
import type { VaultFile } from '../vault/vaultFolderManager';
import { Header, PrimaryButton } from '../components/common';

export default function VaultHomeScreen() {
  const t = useT();
  const vaultKey = useGuardStore((s) => s.vaultKey);
  const openSettings = useGuardStore((s) => s.openSettings);
  const openHiddenGallery = useGuardStore((s) => s.openHiddenGallery);

  const [folderUri, setFolderUri] = useState<string | null>(null);
  const [files, setFiles] = useState<VaultFile[]>([]);
  const [selected, setSelected] = useState<Set<string>>(new Set());
  const [busy, setBusy] = useState(false);
  const [statusText, setStatusText] = useState('');
  const [statusIsError, setStatusIsError] = useState(false);

  async function refresh(uri: string) {
    try {
      setFiles(await VaultFolderManager.listFiles(uri));
    } catch (err) {
      setStatusIsError(true);
      setStatusText(err instanceof Error ? err.message : String(err));
      setFiles([]);
    }
    setSelected(new Set()); // a fresh listing invalidates the selection
  }

  async function choosePress() {
    const uri = await VaultFolderManager.pickFolder();
    if (uri) {
      setFolderUri(uri);
      setStatusText('');
      await refresh(uri);
    }
  }

  function toggleSelect(uri: string) {
    setSelected((prev) => {
      const next = new Set(prev);
      if (next.has(uri)) next.delete(uri);
      else next.add(uri);
      return next;
    });
  }

  async function runOp(
    op: (uri: string, key: Buffer) => AsyncGenerator<VaultFolderManager.VaultProgress>
  ) {
    if (!folderUri || !vaultKey) return;
    setBusy(true);
    setStatusIsError(false);
    const failedNames: string[] = [];
    let total = 0;
    for await (const result of op(folderUri, vaultKey)) {
      if (result.type === 'progress') {
        setStatusText(`${result.current}/${result.total} — ${result.fileName}`);
      } else if (result.type === 'failed') {
        failedNames.push(result.fileName);
      } else if (result.type === 'done') {
        total = result.filesProcessed;
      }
    }
    setBusy(false);
    if (failedNames.length > 0) {
      setStatusIsError(true);
      setStatusText(`${t.opSummary(total - failedNames.length, failedNames.length)}\n${t.failedFile(failedNames.join(', '))}`);
    } else {
      setStatusText('');
    }
    await refresh(folderUri);
  }

  const runLock = () => {
    const targets =
      selected.size > 0 ? files.filter((f) => selected.has(f.uri) && !f.isLocked) : files.filter((f) => !f.isLocked);
    return runOp((uri, key) => VaultFolderManager.lockFiles(uri, targets, key));
  };

  const runUnlock = () => {
    const targets =
      selected.size > 0 ? files.filter((f) => selected.has(f.uri) && f.isLocked) : files.filter((f) => f.isLocked);
    return runOp((uri, key) => VaultFolderManager.unlockFiles(uri, targets, key));
  };

  return (
    <View style={{ flex: 1, backgroundColor: colors.navyBase }}>
      <Header
        title={t.appName}
        right={
          <View style={{ flexDirection: 'row', gap: 20 }}>
            <TouchableOpacity onPress={openHiddenGallery} disabled={busy} hitSlop={8}>
              <Text style={{ color: colors.goldPrimary, fontSize: 15 }}>{t.gallery}</Text>
            </TouchableOpacity>
            <TouchableOpacity onPress={openSettings} disabled={busy} hitSlop={8}>
              <Text style={{ color: colors.goldPrimary, fontSize: 15 }}>{t.settings}</Text>
            </TouchableOpacity>
          </View>
        }
      />

      <View style={{ flex: 1, paddingHorizontal: 20 }}>
        {!folderUri ? (
          <View style={{ flex: 1, justifyContent: 'center', alignItems: 'center' }}>
            <Text style={[shared.sectionTitle, { textAlign: 'center' }]}>{t.selectFolderTitle}</Text>
            <Text style={shared.body}>{t.selectFolderNote}</Text>
            <PrimaryButton label={t.chooseFolder} onPress={choosePress} style={{ alignSelf: 'stretch' }} />
          </View>
        ) : (
          <>
            <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 4 }}>
              <Text style={{ color: colors.textPrimary, fontSize: 16, fontWeight: '600' }}>{t.filesCount(files.length)}</Text>
              <TouchableOpacity onPress={choosePress} disabled={busy}>
                <Text style={{ color: colors.goldPrimary }}>{t.changeFolder}</Text>
              </TouchableOpacity>
            </View>

            <Text style={{ color: colors.textSecondary, fontSize: 12, marginBottom: 8 }}>
              {selected.size > 0 ? t.selectedHint(selected.size) : t.selectHint}
            </Text>

            {statusText.length > 0 && (
              <Text style={{ color: statusIsError ? colors.danger : colors.textSecondary, marginBottom: 12 }}>
                {statusText}
              </Text>
            )}

            <FlatList
              data={files}
              keyExtractor={(item) => item.uri}
              renderItem={({ item }) => {
                const isSelected = selected.has(item.uri);
                return (
                  <TouchableOpacity
                    onPress={() => toggleSelect(item.uri)}
                    disabled={busy}
                    accessibilityRole="checkbox"
                    accessibilityState={{ checked: isSelected }}
                    style={{
                      flexDirection: 'row',
                      alignItems: 'center',
                      paddingVertical: 12,
                      borderBottomWidth: 1,
                      borderBottomColor: colors.divider,
                      backgroundColor: isSelected ? colors.navyElevated : 'transparent',
                      paddingHorizontal: isSelected ? 8 : 0,
                      borderRadius: isSelected ? 8 : 0
                    }}
                  >
                    <View
                      style={{
                        width: 20,
                        height: 20,
                        borderRadius: 4,
                        borderWidth: 1.5,
                        borderColor: isSelected ? colors.goldPrimary : colors.textSecondary,
                        backgroundColor: isSelected ? colors.goldPrimary : 'transparent',
                        marginRight: 12,
                        alignItems: 'center',
                        justifyContent: 'center'
                      }}
                    >
                      {isSelected && <Text style={{ color: colors.navyDeep, fontSize: 12, fontWeight: '700' }}>✓</Text>}
                    </View>
                    <Text style={{ color: item.isLocked ? colors.goldPrimary : colors.textSecondary, marginRight: 10, fontSize: 16 }}>
                      {item.isLocked ? '🔒' : '🔓'}
                    </Text>
                    <Text style={{ color: colors.textPrimary, fontSize: 15, flex: 1 }}>{item.displayName}</Text>
                  </TouchableOpacity>
                );
              }}
            />

            <View style={{ flexDirection: 'row', gap: 12, marginVertical: 16 }}>
              <PrimaryButton
                label={selected.size > 0 ? t.lockN(selected.size) : t.lockAll}
                busy={busy}
                onPress={runLock}
                style={{ flex: 1, marginTop: 0 }}
              />
              <TouchableOpacity
                style={[shared.secondaryButton, { flex: 1, marginTop: 0 }, busy && { opacity: 0.6 }]}
                disabled={busy}
                onPress={runUnlock}
              >
                <Text style={shared.secondaryButtonText}>
                  {selected.size > 0 ? t.unlockN(selected.size) : t.unlockAll}
                </Text>
              </TouchableOpacity>
            </View>
          </>
        )}
      </View>
    </View>
  );
}
