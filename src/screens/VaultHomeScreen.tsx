import React, { useCallback, useEffect, useState } from 'react';
import { BackHandler, FlatList, Text, TouchableOpacity, View } from 'react-native';
import { shared } from '../theme/styles';
import { colors } from '../theme/colors';
import { useGuardStore, useT } from '../store/useGuardStore';
import * as VaultFolderManager from '../vault/vaultFolderManager';
import type { ExplorerEntry, VaultProgress } from '../vault/vaultFolderManager';
import { getShortcuts, removeShortcut, saveShortcut, type FolderShortcut } from '../vault/folderShortcuts';
import { importIntoVault } from '../vault/privateVault';
import { originalName } from '../vault/fileTypes';
import { Header, PrimaryButton } from '../components/common';
import FileViewer, { type ViewTarget } from '../components/FileViewer';
import AdBanner from '../components/AdBanner';
import { maybeShowInterstitial } from '../monetization/ads';


interface Crumb {
  uri: string;
  name: string;
}

function TopTabs({ active }: { active: 'files' | 'vault' }) {
  const t = useT();
  const openHome = useGuardStore((s) => s.backToVaultHome);
  const openVault = useGuardStore((s) => s.openPrivateVault);
  const tab = (key: 'files' | 'vault', label: string, onPress: () => void) => (
    <TouchableOpacity
      onPress={onPress}
      style={{
        flex: 1,
        paddingVertical: 10,
        borderBottomWidth: 2,
        borderBottomColor: active === key ? colors.goldPrimary : 'transparent'
      }}
    >
      <Text style={{ textAlign: 'center', color: active === key ? colors.goldPrimary : colors.textSecondary, fontWeight: '600' }}>
        {label}
      </Text>
    </TouchableOpacity>
  );
  return (
    <View style={{ flexDirection: 'row', marginHorizontal: 20, marginBottom: 8 }}>
      {tab('files', t.filesTab, openHome)}
      {tab('vault', t.vaultTab, openVault)}
    </View>
  );
}
export { TopTabs };

export function HomeHeader() {
  const t = useT();
  const openSettings = useGuardStore((s) => s.openSettings);
  const openHiddenGallery = useGuardStore((s) => s.openHiddenGallery);
  return (
    <Header
      title={t.appName}
      right={
        <View style={{ flexDirection: 'row', gap: 18 }}>
          <TouchableOpacity onPress={openHiddenGallery} hitSlop={8}>
            <Text style={{ color: colors.goldPrimary, fontSize: 15 }}>{t.gallery}</Text>
          </TouchableOpacity>
          <TouchableOpacity onPress={openSettings} hitSlop={8}>
            <Text style={{ color: colors.goldPrimary, fontSize: 15 }}>{t.settings}</Text>
          </TouchableOpacity>
        </View>
      }
    />
  );
}

/**
 * Files explorer for USB-OTG drives and phone folders: browse subfolders,
 * view files (decrypting locked ones), lock/unlock in place, and move or
 * copy into the private vault.
 */
export default function VaultHomeScreen() {
  const t = useT();
  const vaultKey = useGuardStore((s) => s.vaultKey);

  const [places, setPlaces] = useState<FolderShortcut[]>([]);
  const [path, setPath] = useState<Crumb[]>([]);
  const [entries, setEntries] = useState<ExplorerEntry[]>([]);
  const [selected, setSelected] = useState<Set<string>>(new Set());
  const [busy, setBusy] = useState(false);
  const [status, setStatus] = useState('');
  const [statusIsError, setStatusIsError] = useState(false);
  const [viewing, setViewing] = useState<ViewTarget | null>(null);

  const current = path[path.length - 1] ?? null;

  useEffect(() => {
    getShortcuts().then(setPlaces).catch(() => setPlaces([]));
  }, []);

  const refresh = useCallback((dir: Crumb | null) => {
    setSelected(new Set());
    if (!dir) {
      setEntries([]);
      return;
    }
    try {
      setEntries(VaultFolderManager.listDirectory(dir.uri));
    } catch (err) {
      setEntries([]);
      setStatusIsError(true);
      setStatus(err instanceof Error ? err.message : String(err));
    }
  }, []);

  useEffect(() => {
    refresh(current);
  }, [current, refresh]);

  // Hardware back walks up the folder tree before leaving the screen.
  useEffect(() => {
    const sub = BackHandler.addEventListener('hardwareBackPress', () => {
      if (busy) return true;
      if (selected.size > 0) {
        setSelected(new Set());
        return true;
      }
      if (path.length > 0) {
        setPath((p) => p.slice(0, -1));
        setStatus('');
        return true;
      }
      return false;
    });
    return () => sub.remove();
  }, [busy, selected, path]);

  async function addPlace() {
    const uri = await VaultFolderManager.pickFolder();
    if (!uri) return;
    const label = VaultFolderManager.folderLabel(uri);
    setPlaces(await saveShortcut(label, uri));
    setStatus('');
    setPath([{ uri, name: label }]);
  }

  function toggle(uri: string) {
    setSelected((prev) => {
      const next = new Set(prev);
      if (next.has(uri)) next.delete(uri);
      else next.add(uri);
      return next;
    });
  }

  function onPressEntry(e: ExplorerEntry) {
    if (busy) return;
    if (selected.size > 0) {
      if (!e.isDirectory) toggle(e.uri);
      return;
    }
    if (e.isDirectory) {
      setStatus('');
      setPath((p) => [...p, { uri: e.uri, name: e.name }]);
      return;
    }
    setViewing({ uri: e.uri, name: e.name, encrypted: e.isLocked });
  }

  const files = entries.filter((e) => !e.isDirectory);
  const targets = selected.size > 0 ? files.filter((f) => selected.has(f.uri)) : files;

  async function runGenerator(gen: AsyncGenerator<VaultProgress>) {
    setBusy(true);
    setStatusIsError(false);
    const failed: string[] = [];
    let total = 0;
    for await (const r of gen) {
      if (r.type === 'progress') setStatus(t.working(r.current, r.total, r.fileName, 0));
      else if (r.type === 'failed') failed.push(`${r.fileName} — ${r.error instanceof Error ? r.error.message : String(r.error)}`);
      else total = r.filesProcessed;
    }
    finish(total, failed);
  }

  function finish(total: number, failed: string[]) {
    setBusy(false);
    if (failed.length > 0) {
      setStatusIsError(true);
      setStatus(`${t.opSummary(total - failed.length, failed.length)}\n${t.failedFile(failed.join('\n'))}`);
    } else {
      setStatus('');
    }
    refresh(current);
    if (total > 0 && failed.length < total) maybeShowInterstitial();
  }

  async function lockSel() {
    if (!current || !vaultKey) return;
    const list = targets.filter((f) => !f.isLocked).map((f) => ({ uri: f.uri, displayName: f.name }));
    await runGenerator(VaultFolderManager.lockFiles(current.uri, list, vaultKey));
  }

  async function unlockSel() {
    if (!current || !vaultKey) return;
    const list = targets.filter((f) => f.isLocked).map((f) => ({ uri: f.uri, displayName: f.name }));
    await runGenerator(VaultFolderManager.unlockFiles(current.uri, list, vaultKey));
  }

  async function toVault(move: boolean) {
    if (!vaultKey) return;
    // Locked (.nvg) files are skipped: decrypt-then-reencrypt isn't supported here yet.
    const list = targets.filter((f) => !f.isLocked);
    setBusy(true);
    setStatusIsError(false);
    const failed: string[] = [];
    for (let i = 0; i < list.length; i++) {
      const f = list[i];
      try {
        await importIntoVault(vaultKey, { uri: f.uri, name: f.name }, move, (d, tot) =>
          setStatus(t.working(i + 1, list.length, f.name, tot ? Math.round((d / tot) * 100) : 0))
        );
      } catch (e) {
        failed.push(`${f.name} — ${e instanceof Error ? e.message : String(e)}`);
      }
    }
    finish(list.length, failed);
  }

  const anySelected = selected.size > 0;

  return (
    <View style={{ flex: 1, backgroundColor: colors.navyBase }}>
      <HomeHeader />
      <TopTabs active="files" />

      {!current ? (
        <View style={{ flex: 1, paddingHorizontal: 20 }}>
          <Text style={[shared.sectionTitle, { marginTop: 8 }]}>{t.yourFolders}</Text>
          <Text style={{ color: colors.textSecondary, marginBottom: 12 }}>{t.placesIntro}</Text>
          <FlatList
            data={places}
            keyExtractor={(p) => p.id}
            ListEmptyComponent={<Text style={shared.body}>{t.noPlaces}</Text>}
            renderItem={({ item }) => (
              <View
                style={{
                  flexDirection: 'row',
                  alignItems: 'center',
                  paddingVertical: 14,
                  borderBottomWidth: 1,
                  borderBottomColor: colors.divider
                }}
              >
                <TouchableOpacity style={{ flex: 1 }} onPress={() => setPath([{ uri: item.uri, name: item.label }])}>
                  <Text style={{ color: colors.textPrimary, fontSize: 16 }}>📁 {item.label}</Text>
                </TouchableOpacity>
                <TouchableOpacity
                  hitSlop={8}
                  onPress={async () => setPlaces(await removeShortcut(item.id))}
                >
                  <Text style={{ color: colors.danger }}>{t.remove}</Text>
                </TouchableOpacity>
              </View>
            )}
          />
          <PrimaryButton label={t.addFolder} onPress={addPlace} style={{ marginBottom: 16 }} />
        </View>
      ) : (
        <View style={{ flex: 1, paddingHorizontal: 20 }}>
          {/* Breadcrumb */}
          <View style={{ flexDirection: 'row', alignItems: 'center', marginBottom: 6 }}>
            <TouchableOpacity
              disabled={busy}
              hitSlop={10}
              onPress={() => setPath((p) => p.slice(0, -1))}
              style={{ marginRight: 10 }}
            >
              <Text style={{ color: colors.goldPrimary, fontSize: 22 }}>‹</Text>
            </TouchableOpacity>
            <Text numberOfLines={1} style={{ color: colors.textPrimary, fontSize: 16, fontWeight: '600', flex: 1 }}>
              {path.map((c) => c.name).join(' › ')}
            </Text>
          </View>
          <Text style={{ color: colors.textSecondary, fontSize: 12, marginBottom: 6 }}>
            {anySelected ? t.itemsSelected(selected.size) : t.tapHint}
          </Text>
          {status.length > 0 && (
            <Text selectable style={{ color: statusIsError ? colors.danger : colors.textSecondary, marginBottom: 8, fontSize: 13 }}>
              {status}
            </Text>
          )}

          <FlatList
            data={entries}
            keyExtractor={(e) => e.uri}
            ListEmptyComponent={<Text style={[shared.body, { marginTop: 24 }]}>{t.emptyFolder}</Text>}
            renderItem={({ item }) => {
              const isSel = selected.has(item.uri);
              return (
                <TouchableOpacity
                  onPress={() => onPressEntry(item)}
                  onLongPress={() => !item.isDirectory && !busy && toggle(item.uri)}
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
                  <Text style={{ fontSize: 18, width: 32 }}>
                    {item.isDirectory ? '📁' : isSel ? '☑️' : item.isLocked ? '🔒' : '📄'}
                  </Text>
                  <Text
                    numberOfLines={1}
                    style={{ color: item.isLocked ? colors.goldPrimary : colors.textPrimary, fontSize: 15, flex: 1 }}
                  >
                    {item.isLocked ? originalName(item.name) : item.name}
                  </Text>
                  {item.isDirectory && <Text style={{ color: colors.textSecondary, fontSize: 18 }}>›</Text>}
                </TouchableOpacity>
              );
            }}
          />

          {files.length > 0 && (
            <View style={{ marginVertical: 12, gap: 10 }}>
              <View style={{ flexDirection: 'row', gap: 10 }}>
                <PrimaryButton
                  label={anySelected ? t.lockAction : t.lockAll}
                  busy={busy}
                  onPress={lockSel}
                  style={{ flex: 1, marginTop: 0 }}
                />
                <TouchableOpacity
                  style={[shared.secondaryButton, { flex: 1, marginTop: 0 }, busy && { opacity: 0.6 }]}
                  disabled={busy}
                  onPress={unlockSel}
                >
                  <Text style={shared.secondaryButtonText}>{anySelected ? t.unlockAction : t.unlockAll}</Text>
                </TouchableOpacity>
              </View>
              {anySelected && (
                <View style={{ flexDirection: 'row', gap: 10 }}>
                  <TouchableOpacity
                    style={[shared.secondaryButton, { flex: 1, marginTop: 0 }, busy && { opacity: 0.6 }]}
                    disabled={busy}
                    onPress={() => toVault(true)}
                  >
                    <Text style={shared.secondaryButtonText}>{t.moveToVault}</Text>
                  </TouchableOpacity>
                  <TouchableOpacity
                    style={[shared.secondaryButton, { flex: 1, marginTop: 0 }, busy && { opacity: 0.6 }]}
                    disabled={busy}
                    onPress={() => toVault(false)}
                  >
                    <Text style={shared.secondaryButtonText}>{t.copyToVault}</Text>
                  </TouchableOpacity>
                </View>
              )}
            </View>
          )}
        </View>
      )}

      <AdBanner />
      <FileViewer target={viewing} vaultKey={vaultKey} onClose={() => setViewing(null)} />
    </View>
  );
}
