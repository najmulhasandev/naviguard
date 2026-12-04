import React, { useCallback, useEffect, useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  FlatList,
  Image,
  Modal,
  Pressable,
  Text,
  TouchableOpacity,
  View
} from 'react-native';
import { colors } from '../theme/colors';
import { shared } from '../theme/styles';
import { useGuardStore, useT } from '../store/useGuardStore';
import { Header } from '../components/common';
import AdBanner from '../components/AdBanner';
import { maybeShowInterstitial } from '../monetization/ads';
import * as VaultFolderManager from '../vault/vaultFolderManager';
import type { VaultFile, VaultProgress } from '../vault/vaultFolderManager';
import * as FolderShortcuts from '../vault/folderShortcuts';
import type { FolderShortcut } from '../vault/folderShortcuts';
import { decryptToBytes } from '../vault/cryptoFiles';

/**
 * v2.2 REDESIGN: this screen used to only show ALREADY-locked photos —
 * "Add Folder" just bookmarked a folder, it never actually hid anything.
 * That's confusing: the natural expectation of "Hidden Gallery -> Add
 * Folder" is "these photos become hidden," not "remember this folder for
 * later." Fixed by showing BOTH locked and unlocked photos in one grid,
 * with a selection + "Hide Selected" action right here — no more needing
 * to know the main Vault screen exists to actually hide something.
 *
 * Locked photos: decrypted IN MEMORY ONLY for viewing (see
 * decryptToBytes, NVG2 or v1) — the .nvg file on disk is never touched.
 * Unlocked photos: shown as a plain placeholder (not previewed — no
 * reason to decrypt something that isn't encrypted yet just to show a
 * thumbnail), tap to select, then Hide.
 */

function GalleryThumbnail({
  file,
  vaultKey,
  selected,
  failedLabel,
  onPressLocked,
  onToggleSelect
}: {
  file: VaultFile;
  failedLabel: string;
  vaultKey: Buffer;
  selected: boolean;
  onPressLocked: (dataUri: string) => void;
  onToggleSelect: (uri: string) => void;
}) {
  const [dataUri, setDataUri] = useState<string | null>(null);
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    if (!file.isLocked) return; // only decrypt locked photos — nothing to decrypt otherwise
    let cancelled = false;
    const mime = VaultFolderManager.guessMimeType(file.displayName);
    decryptToBytes(file.uri, vaultKey)
      .then((bytes) => `data:${mime};base64,${Buffer.from(bytes).toString('base64')}`)
      .then((uri) => {
        if (!cancelled) setDataUri(uri);
      })
      .catch(() => {
        if (!cancelled) setFailed(true);
      });
    return () => {
      cancelled = true;
    };
  }, [file.uri, file.isLocked, file.displayName, vaultKey]);

  if (!file.isLocked) {
    // Unlocked photo — plain selectable placeholder, no decrypt needed.
    return (
      <TouchableOpacity
        style={{ width: '33.333%', aspectRatio: 1, padding: 2 }}
        onPress={() => onToggleSelect(file.uri)}
      >
        <View
          style={{
            flex: 1,
            borderRadius: 6,
            backgroundColor: colors.navyElevated,
            alignItems: 'center',
            justifyContent: 'center',
            borderWidth: selected ? 2 : 0,
            borderColor: colors.goldPrimary
          }}
        >
          <Text style={{ fontSize: 22 }}>🔓</Text>
          <Text
            numberOfLines={1}
            style={{ color: colors.textSecondary, fontSize: 10, marginTop: 4, maxWidth: '90%' }}
          >
            {file.displayName}
          </Text>
          {selected && (
            <View
              style={{
                position: 'absolute',
                top: 6,
                right: 6,
                width: 18,
                height: 18,
                borderRadius: 4,
                backgroundColor: colors.goldPrimary,
                alignItems: 'center',
                justifyContent: 'center'
              }}
            >
              <Text style={{ color: colors.navyDeep, fontSize: 11, fontWeight: '700' }}>✓</Text>
            </View>
          )}
        </View>
      </TouchableOpacity>
    );
  }

  // Locked photo — decrypted-in-memory thumbnail, tap to view full screen.
  return (
    <TouchableOpacity
      style={{ width: '33.333%', aspectRatio: 1, padding: 2 }}
      disabled={!dataUri}
      onPress={() => dataUri && onPressLocked(dataUri)}
    >
      {dataUri ? (
        <Image source={{ uri: dataUri }} style={{ flex: 1, borderRadius: 6 }} resizeMode="cover" />
      ) : (
        <View
          style={{
            flex: 1,
            borderRadius: 6,
            backgroundColor: colors.navyElevated,
            alignItems: 'center',
            justifyContent: 'center'
          }}
        >
          {failed ? (
            <Text style={{ color: colors.danger, fontSize: 11 }}>{failedLabel}</Text>
          ) : (
            <ActivityIndicator color={colors.goldPrimary} size="small" />
          )}
        </View>
      )}
    </TouchableOpacity>
  );
}

export default function HiddenGalleryScreen() {
  const t = useT();
  const vaultKey = useGuardStore((s) => s.vaultKey);
  const backToVaultHome = useGuardStore((s) => s.backToVaultHome);

  const [shortcuts, setShortcuts] = useState<FolderShortcut[]>([]);
  const [activeFolder, setActiveFolder] = useState<string | null>(null);
  const [images, setImages] = useState<VaultFile[]>([]);
  const [loadingList, setLoadingList] = useState(false);
  const [viewerUri, setViewerUri] = useState<string | null>(null);
  const [selected, setSelected] = useState<Set<string>>(new Set());
  const [busy, setBusy] = useState(false);
  const [progressText, setProgressText] = useState('');

  const loadShortcuts = useCallback(async () => {
    setShortcuts(await FolderShortcuts.getShortcuts());
  }, []);

  useEffect(() => {
    loadShortcuts();
  }, [loadShortcuts]);

  async function openFolder(uri: string) {
    setActiveFolder(uri);
    setSelected(new Set());
    setLoadingList(true);
    try {
      const files = await VaultFolderManager.listFiles(uri);
      setImages(files.filter((f) => f.isImage)); // both locked and unlocked
    } catch (err) {
      // Folder unplugged (USB) or SAF permission revoked.
      setImages([]);
      setProgressText(`${t.failed}: ${err instanceof Error ? err.message : String(err)}`);
    } finally {
      setLoadingList(false);
    }
  }

  async function addNewFolder() {
    const uri = await VaultFolderManager.pickFolder();
    if (!uri) return;
    const label = uri.split('/').pop() || 'Folder';
    const updated = await FolderShortcuts.saveShortcut(decodeURIComponent(label), uri);
    setShortcuts(updated);
    await openFolder(uri);
  }

  async function removeShortcut(id: string) {
    const updated = await FolderShortcuts.removeShortcut(id);
    setShortcuts(updated);
  }

  function toggleSelect(uri: string) {
    setSelected((prev) => {
      const next = new Set(prev);
      if (next.has(uri)) next.delete(uri);
      else next.add(uri);
      return next;
    });
  }

  async function hideSelected() {
    if (!activeFolder || !vaultKey || selected.size === 0) return;
    const targets = images.filter((f) => selected.has(f.uri) && !f.isLocked);
    if (targets.length === 0) {
      setSelected(new Set());
      return;
    }

    setBusy(true);
    const failures: { name: string; error: string }[] = [];
    let processed = 0;
    const gen: AsyncGenerator<VaultProgress> = VaultFolderManager.lockFiles(activeFolder, targets, vaultKey);
    for await (const result of gen) {
      if (result.type === 'progress') {
        setProgressText(t.hiding(result.current, result.total, result.fileName));
      } else if (result.type === 'failed') {
        failures.push({ name: result.fileName, error: result.error instanceof Error ? result.error.message : String(result.error) });
      } else if (result.type === 'done') {
        processed = result.filesProcessed;
      }
    }
    setBusy(false);
    setSelected(new Set());

    const succeeded = processed - failures.length;
    if (succeeded > 0) maybeShowInterstitial();
    if (failures.length > 0) {
      Alert.alert(
        t.hiddenPartial(succeeded, failures.length),
        failures.map((f) => `• ${f.name}: ${f.error}`).join('\n'),
        [{ text: t.ok }]
      );
      setProgressText(t.failedFile(failures.map((f) => f.name).join(', ')));
    } else {
      Alert.alert(t.done, t.hiddenOk(succeeded), [{ text: t.ok }]);
      setProgressText('');
    }

    await openFolder(activeFolder); // hidden photos now show as locked thumbnails
  }

  if (!vaultKey) {
    return (
      <View style={shared.screen}>
        <Text style={shared.body}>{t.errSessionExpired}</Text>
      </View>
    );
  }

  const unlockedCount = images.filter((f) => !f.isLocked).length;

  return (
    <View style={{ flex: 1, backgroundColor: colors.navyBase }}>
      <Header
        title={t.hiddenGallery}
        onBack={() => {
          if (busy) return;
          if (activeFolder) {
            setActiveFolder(null);
            setProgressText('');
          } else {
            backToVaultHome();
          }
        }}
        right={
          activeFolder ? (
            <TouchableOpacity onPress={() => openFolder(activeFolder)} disabled={busy}>
              <Text style={{ color: colors.goldPrimary }}>{t.refresh}</Text>
            </TouchableOpacity>
          ) : null
        }
      />

      {!activeFolder ? (
        <View style={{ paddingHorizontal: 20, flex: 1 }}>
          <Text style={[shared.body, { textAlign: 'left', marginBottom: 16 }]}>{t.galleryIntro}</Text>
          <FlatList
            data={shortcuts}
            keyExtractor={(s) => s.id}
            ListEmptyComponent={<Text style={shared.body}>{t.noFolders}</Text>}
            renderItem={({ item }) => (
              <View
                style={{
                  flexDirection: 'row',
                  alignItems: 'center',
                  justifyContent: 'space-between',
                  paddingVertical: 14,
                  borderBottomWidth: 1,
                  borderBottomColor: colors.divider
                }}
              >
                <TouchableOpacity style={{ flex: 1 }} onPress={() => openFolder(item.uri)}>
                  <Text style={{ color: colors.textPrimary, fontSize: 15 }}>📁 {item.label}</Text>
                </TouchableOpacity>
                <TouchableOpacity onPress={() => removeShortcut(item.id)} hitSlop={8}>
                  <Text style={{ color: colors.danger, fontSize: 13 }}>{t.remove}</Text>
                </TouchableOpacity>
              </View>
            )}
          />
          <TouchableOpacity style={[shared.primaryButton, { marginBottom: 16 }]} onPress={addNewFolder}>
            <Text style={shared.primaryButtonText}>{t.addFolder}</Text>
          </TouchableOpacity>
        </View>
      ) : loadingList ? (
        <View style={{ flex: 1, alignItems: 'center', justifyContent: 'center' }}>
          <ActivityIndicator color={colors.goldPrimary} />
        </View>
      ) : images.length === 0 ? (
        <View style={{ flex: 1, alignItems: 'center', justifyContent: 'center', paddingHorizontal: 40 }}>
          <Text style={[shared.body, { textAlign: 'center' }]}>{t.noPhotos}</Text>
          {progressText.length > 0 && <Text style={shared.errorText}>{progressText}</Text>}
        </View>
      ) : (
        <>
          <Text style={{ color: colors.textSecondary, fontSize: 12, marginHorizontal: 20, marginBottom: 8 }}>
            {t.galleryLegend}
          </Text>

          {progressText.length > 0 && (
            <Text style={{ color: busy ? colors.textSecondary : colors.danger, marginHorizontal: 20, marginBottom: 8 }}>
              {progressText}
            </Text>
          )}

          <FlatList
            data={images}
            keyExtractor={(f) => f.uri}
            numColumns={3}
            contentContainerStyle={{ paddingHorizontal: 4 }}
            renderItem={({ item }) => (
              <GalleryThumbnail
                file={item}
                vaultKey={vaultKey}
                selected={selected.has(item.uri)}
                failedLabel={t.failed}
                onPressLocked={setViewerUri}
                onToggleSelect={toggleSelect}
              />
            )}
          />

          {unlockedCount > 0 && (
            <TouchableOpacity
              style={[
                shared.primaryButton,
                { marginHorizontal: 20, marginVertical: 12 },
                (busy || selected.size === 0) && { opacity: 0.6 }
              ]}
              disabled={busy || selected.size === 0}
              onPress={hideSelected}
            >
              {busy ? (
                <ActivityIndicator color={colors.navyDeep} />
              ) : (
                <Text style={shared.primaryButtonText}>{selected.size > 0 ? t.hideN(selected.size) : t.hide}</Text>
              )}
            </TouchableOpacity>
          )}
        </>
      )}

      {/* Full-screen viewer for already-hidden photos */}
      <Modal visible={!!viewerUri} transparent animationType="fade" onRequestClose={() => setViewerUri(null)}>
        <Pressable
          style={{ flex: 1, backgroundColor: 'rgba(0,0,0,0.95)', alignItems: 'center', justifyContent: 'center' }}
          onPress={() => setViewerUri(null)}
        >
          {viewerUri && <Image source={{ uri: viewerUri }} style={{ width: '100%', height: '80%' }} resizeMode="contain" />}
        </Pressable>
      </Modal>
      <AdBanner />
    </View>
  );
}
