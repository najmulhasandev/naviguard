import React, { useCallback, useEffect, useState } from 'react';
import { Alert, BackHandler, FlatList, Text, TouchableOpacity, View } from 'react-native';
import { shared } from '../theme/styles';
import { colors } from '../theme/colors';
import { useGuardStore, useT } from '../store/useGuardStore';
import { pickFolder } from '../vault/vaultFolderManager';
import { deleteFromVault, entryUri, exportFromVault, loadIndex, type VaultEntry } from '../vault/privateVault';
import { formatBytes, kindOf } from '../vault/fileTypes';
import FileViewer, { type ViewTarget } from '../components/FileViewer';
import AdBanner from '../components/AdBanner';
import { maybeShowInterstitial } from '../monetization/ads';

import { HomeHeader, TopTabs } from './VaultHomeScreen';

/** Private in-app vault: browse, view, export back to USB/phone, delete. */
export default function PrivateVaultScreen() {
  const t = useT();
  const vaultKey = useGuardStore((s) => s.vaultKey);

  const [entries, setEntries] = useState<VaultEntry[]>([]);
  const [selected, setSelected] = useState<Set<string>>(new Set());
  const [busy, setBusy] = useState(false);
  const [status, setStatus] = useState('');
  const [statusIsError, setStatusIsError] = useState(false);
  const [viewing, setViewing] = useState<ViewTarget | null>(null);

  const reload = useCallback(async () => {
    if (!vaultKey) return;
    try {
      const list = await loadIndex(vaultKey);
      setEntries(list.sort((a, b) => b.addedAt - a.addedAt));
    } catch (err) {
      setStatusIsError(true);
      setStatus(err instanceof Error ? err.message : String(err));
    }
    setSelected(new Set());
  }, [vaultKey]);

  useEffect(() => {
    reload();
  }, [reload]);

  // Back clears the selection first; otherwise App.tsx returns to Files.
  useEffect(() => {
    const sub = BackHandler.addEventListener('hardwareBackPress', () => {
      if (busy) return true;
      if (selected.size > 0) {
        setSelected(new Set());
        return true;
      }
      return false;
    });
    return () => sub.remove();
  }, [busy, selected]);

  function toggle(id: string) {
    setSelected((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  }

  const chosen = entries.filter((e) => selected.has(e.id));

  async function exportSel() {
    if (!vaultKey || chosen.length === 0) return;
    const dest = await pickFolder();
    if (!dest) return;
    setBusy(true);
    setStatusIsError(false);
    const failed: string[] = [];
    for (let i = 0; i < chosen.length; i++) {
      const e = chosen[i];
      try {
        await exportFromVault(vaultKey, e, dest, (d, tot) =>
          setStatus(t.working(i + 1, chosen.length, e.name, tot ? Math.round((d / tot) * 100) : 0))
        );
      } catch {
        failed.push(e.name);
      }
    }
    setBusy(false);
    setStatusIsError(failed.length > 0);
    setStatus(
      failed.length > 0
        ? `${t.opSummary(chosen.length - failed.length, failed.length)}\n${t.failedFile(failed.join(', '))}`
        : t.opSummary(chosen.length, 0)
    );
    setSelected(new Set());
    if (failed.length < chosen.length) maybeShowInterstitial();
  }

  function deleteSel() {
    if (!vaultKey || chosen.length === 0) return;
    Alert.alert(t.deleteConfirmTitle, t.deleteConfirmBody(chosen.length), [
      { text: t.cancel, style: 'cancel' },
      {
        text: t.deleteSelected,
        style: 'destructive',
        onPress: async () => {
          setBusy(true);
          try {
            await deleteFromVault(
              vaultKey,
              chosen.map((e) => e.id)
            );
            setStatus('');
          } catch (err) {
            setStatusIsError(true);
            setStatus(err instanceof Error ? err.message : String(err));
          }
          setBusy(false);
          reload();
        }
      }
    ]);
  }

  const anySelected = selected.size > 0;
  const icon = (name: string) => ({ image: '🖼️', video: '🎬', other: '📄' })[kindOf(name)];

  return (
    <View style={{ flex: 1, backgroundColor: colors.navyBase }}>
      <HomeHeader />
      <TopTabs active="vault" />
      <View style={{ flex: 1, paddingHorizontal: 20 }}>
        <Text style={[shared.sectionTitle, { marginTop: 8 }]}>{t.vaultTitle}</Text>
        <Text style={{ color: colors.textSecondary, marginBottom: 10, fontSize: 13 }}>{t.vaultIntro}</Text>
        <Text style={{ color: colors.textSecondary, fontSize: 12, marginBottom: 6 }}>
          {anySelected ? t.itemsSelected(selected.size) : t.tapHint}
        </Text>
        {status.length > 0 && (
          <Text style={{ color: statusIsError ? colors.danger : colors.textSecondary, marginBottom: 8 }}>{status}</Text>
        )}

        <FlatList
          data={entries}
          keyExtractor={(e) => e.id}
          ListEmptyComponent={<Text style={[shared.body, { marginTop: 24 }]}>{t.vaultEmpty}</Text>}
          renderItem={({ item }) => {
            const isSel = selected.has(item.id);
            return (
              <TouchableOpacity
                onPress={() => {
                  if (busy) return;
                  if (anySelected) toggle(item.id);
                  else setViewing({ uri: entryUri(item), name: item.name, encrypted: true });
                }}
                onLongPress={() => !busy && toggle(item.id)}
                style={{
                  flexDirection: 'row',
                  alignItems: 'center',
                  paddingVertical: 12,
                  paddingHorizontal: isSel ? 8 : 0,
                  borderRadius: isSel ? 8 : 0,
                  backgroundColor: isSel ? colors.navyElevated : 'transparent',
                  borderBottomWidth: 1,
                  borderBottomColor: colors.divider
                }}
              >
                <Text style={{ fontSize: 18, width: 32 }}>{isSel ? '☑️' : icon(item.name)}</Text>
                <View style={{ flex: 1 }}>
                  <Text numberOfLines={1} style={{ color: colors.textPrimary, fontSize: 15 }}>
                    {item.name}
                  </Text>
                  <Text style={{ color: colors.textSecondary, fontSize: 12 }}>{formatBytes(item.size)}</Text>
                </View>
              </TouchableOpacity>
            );
          }}
        />

        {anySelected && (
          <View style={{ flexDirection: 'row', gap: 10, marginVertical: 12 }}>
            <TouchableOpacity
              style={[shared.secondaryButton, { flex: 1, marginTop: 0 }, busy && { opacity: 0.6 }]}
              disabled={busy}
              onPress={exportSel}
            >
              <Text style={shared.secondaryButtonText}>{t.exportSelected}</Text>
            </TouchableOpacity>
            <TouchableOpacity
              style={[shared.secondaryButton, { flex: 1, marginTop: 0, borderColor: colors.danger }, busy && { opacity: 0.6 }]}
              disabled={busy}
              onPress={deleteSel}
            >
              <Text style={[shared.secondaryButtonText, { color: colors.danger }]}>{t.deleteSelected}</Text>
            </TouchableOpacity>
          </View>
        )}
      </View>

      <AdBanner />
      <FileViewer target={viewing} vaultKey={vaultKey} onClose={() => setViewing(null)} />
    </View>
  );
}
