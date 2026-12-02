import React, { useEffect, useRef, useState } from 'react';
import { ActivityIndicator, Image, Modal, Pressable, Text, TouchableOpacity, View } from 'react-native';
import { File } from 'expo-file-system';
import * as Legacy from 'expo-file-system/legacy';
import * as IntentLauncher from 'expo-intent-launcher';
import { useVideoPlayer, VideoView } from 'expo-video';
import { colors } from '../theme/colors';
import { shared } from '../theme/styles';
import { useT } from '../store/useGuardStore';
import { withAutoLockSuspended } from '../store/autoLock';
import { decryptToBytes, decryptToTmp } from '../vault/cryptoFiles';
import { extensionOf, kindOf, mimeOf, originalName } from '../vault/fileTypes';
import { safeDelete } from '../storage/fileIO';
import { diagnoseEncrypted } from '../vault/diagnostics';

export interface ViewTarget {
  uri: string;
  /** Display name; for locked files may still end in ".nvg". */
  name: string;
  encrypted: boolean;
}

type State =
  | { s: 'loading'; pct: number }
  | { s: 'image'; uri: string }
  | { s: 'video'; uri: string }
  | { s: 'confirmExternal' }
  | { s: 'error'; message: string };

const FLAG_GRANT_READ_URI_PERMISSION = 1;
const IMAGE_MEMORY_LIMIT = 40 * 1024 * 1024;

function VideoPane({ uri }: { uri: string }) {
  const player = useVideoPlayer(uri, (p) => {
    p.loop = false;
    p.play();
  });
  // Native fullscreen/PiP run in a separate Activity: that backgrounds the
  // React activity, fires auto-lock and purges the decrypted temp file.
  // The in-app player already fills the screen, so both stay off.
  return (
    <VideoView
      player={player}
      nativeControls
      contentFit="contain"
      fullscreenOptions={{ enable: false }}
      allowsPictureInPicture={false}
      style={{ width: '100%', height: '80%' }}
    />
  );
}

/**
 * Opens a file for viewing.
 *  - Photos: decrypted IN MEMORY only (nothing written to disk).
 *  - Videos: decrypted to a private temp file (app cache, invisible to other
 *    apps), played in-app, deleted on close / lock / next launch.
 *  - Other types: after a warning, decrypted to a private temp file and
 *    handed to another app via a read-only content URI. That app can see
 *    the file while it is open; the temp file is deleted when you return.
 */
export default function FileViewer({
  target,
  vaultKey,
  onClose
}: {
  target: ViewTarget | null;
  vaultKey: Buffer | null;
  onClose: () => void;
}) {
  const t = useT();
  const [state, setState] = useState<State>({ s: 'loading', pct: 0 });
  const tmpRef = useRef<File | null>(null);

  const cleanup = () => {
    if (tmpRef.current) safeDelete(tmpRef.current);
    tmpRef.current = null;
  };

  useEffect(() => {
    if (!target) return;
    let cancelled = false;
    const name = originalName(target.name);
    const kind = kindOf(name);
    (async () => {
      try {
        if (kind === 'other') {
          setState({ s: 'confirmExternal' });
          return;
        }
        if (!target.encrypted) {
          setState(kind === 'image' ? { s: 'image', uri: target.uri } : { s: 'video', uri: target.uri });
          return;
        }
        if (!vaultKey) throw new Error(t.errSessionExpired);
        setState({ s: 'loading', pct: 0 });
        if (kind === 'image') {
          const bytes = await decryptToBytes(target.uri, vaultKey);
          if (bytes.length > IMAGE_MEMORY_LIMIT) throw new Error(t.errTooLargeToPreview);
          if (!cancelled) {
            setState({ s: 'image', uri: `data:${mimeOf(name)};base64,${Buffer.from(bytes).toString('base64')}` });
          }
        } else {
          const tmp = await decryptToTmp(target.uri, vaultKey, `.${extensionOf(name) || 'bin'}`, (d, tot) => {
            if (!cancelled) setState({ s: 'loading', pct: tot ? Math.round((d / tot) * 100) : 0 });
          });
          if (cancelled) {
            safeDelete(tmp);
            return;
          }
          tmpRef.current = tmp;
          setState({ s: 'video', uri: tmp.uri });
        }
      } catch (e) {
        const msg = e instanceof Error ? e.message : String(e);
        if (cancelled) return;
        setState({ s: 'error', message: msg });
        if (target.encrypted && vaultKey) {
          const report = await diagnoseEncrypted(target.uri, vaultKey).catch((d) => `diag ERR ${String(d)}`);
          if (!cancelled) setState({ s: 'error', message: `${msg}\n\n${report}` });
        }
      }
    })();
    return () => {
      cancelled = true;
      cleanup();
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [target]);

  async function openExternal() {
    if (!target) return;
    const name = originalName(target.name);
    try {
      let contentUri = target.uri;
      if (target.encrypted) {
        if (!vaultKey) throw new Error(t.errSessionExpired);
        setState({ s: 'loading', pct: 0 });
        const tmp = await decryptToTmp(target.uri, vaultKey, `.${extensionOf(name) || 'bin'}`, (d, tot) =>
          setState({ s: 'loading', pct: tot ? Math.round((d / tot) * 100) : 0 })
        );
        tmpRef.current = tmp;
        contentUri = await Legacy.getContentUriAsync(tmp.uri);
      }
      await withAutoLockSuspended(() =>
        IntentLauncher.startActivityAsync('android.intent.action.VIEW', {
          data: contentUri,
          type: mimeOf(name),
          flags: FLAG_GRANT_READ_URI_PERMISSION
        })
      );
      cleanup();
      onClose();
    } catch (e) {
      cleanup();
      setState({ s: 'error', message: `${t.errNoAppToOpen} (${e instanceof Error ? e.message : String(e)})` });
    }
  }

  const close = () => {
    cleanup();
    onClose();
  };

  return (
    <Modal visible={!!target} animationType="fade" transparent onRequestClose={close}>
      <View style={{ flex: 1, backgroundColor: 'rgba(0,0,0,0.96)', alignItems: 'center', justifyContent: 'center' }}>
        <Text
          numberOfLines={1}
          style={{ position: 'absolute', top: 48, left: 20, right: 80, color: colors.textPrimary, fontSize: 15 }}
        >
          {target ? originalName(target.name) : ''}
        </Text>
        <TouchableOpacity onPress={close} hitSlop={12} style={{ position: 'absolute', top: 40, right: 20 }}>
          <Text style={{ color: colors.goldPrimary, fontSize: 16 }}>{t.close}</Text>
        </TouchableOpacity>

        {state.s === 'loading' && (
          <View style={{ alignItems: 'center' }}>
            <ActivityIndicator color={colors.goldPrimary} size="large" />
            <Text style={[shared.body, { marginTop: 12 }]}>{t.decrypting(state.pct)}</Text>
          </View>
        )}
        {state.s === 'image' && (
          <Pressable style={{ width: '100%', height: '80%' }} onPress={close}>
            <Image source={{ uri: state.uri }} style={{ width: '100%', height: '100%' }} resizeMode="contain" />
          </Pressable>
        )}
        {state.s === 'video' && <VideoPane uri={state.uri} />}
        {state.s === 'confirmExternal' && (
          <View style={{ paddingHorizontal: 28 }}>
            <Text style={[shared.body, { color: colors.textPrimary }]}>{t.openExternalWarning}</Text>
            <TouchableOpacity style={[shared.primaryButton, { marginTop: 20 }]} onPress={openExternal}>
              <Text style={shared.primaryButtonText}>{t.openWithApp}</Text>
            </TouchableOpacity>
          </View>
        )}
        {state.s === 'error' && (
          <Text selectable style={[shared.errorText, { paddingHorizontal: 28, textAlign: 'left', fontSize: 13 }]}>
            {state.message}
          </Text>
        )}
      </View>
    </Modal>
  );
}
