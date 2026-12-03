import { Directory, File, Paths } from 'expo-file-system';
import { randomBytes } from '../crypto/randomBytes';
import { bufferReader, bufferWriter, decryptStream, encryptStream } from '../crypto/streamCipher';
import { decryptToSafDoc, encryptToAppFile, verifyEncryptedAppFile } from './cryptoFiles';
import { mimeOf } from './fileTypes';
import { deleteDoc } from './vaultFolderManager';

/**
 * Private vault: encrypted copies inside NaviGuard's own storage
 * (Context.filesDir/vault). Other apps and file managers cannot see it.
 *
 *  vault/<id>.nvg2   — NVG2-encrypted file contents (random id, no name)
 *  vault/index.nvg2  — NVG2-encrypted JSON list of entries (names, sizes)
 *
 * Even the file NAMES are encrypted, so someone with root/ADB backup access
 * sees only random ids. Excluded from Android backup (allowBackup=false):
 * uninstalling the app deletes the vault — the UI says so and offers Export.
 */

export interface VaultEntry {
  id: string;
  name: string;
  mime: string;
  size: number;
  addedAt: number;
}

const INDEX_NAME = 'index.nvg2';

function vaultDir(): Directory {
  const dir = new Directory(Paths.document, 'vault');
  if (!dir.exists) dir.create({ intermediates: true });
  return dir;
}

function entryFile(id: string): File {
  return new File(vaultDir(), `${id}.nvg2`);
}

export function entryUri(entry: VaultEntry): string {
  return entryFile(entry.id).uri;
}

function hex(bytes: Uint8Array): string {
  return Array.from(bytes, (b) => b.toString(16).padStart(2, '0')).join('');
}

export async function loadIndex(vaultKey: Uint8Array): Promise<VaultEntry[]> {
  const file = new File(vaultDir(), INDEX_NAME);
  if (!file.exists) return [];
  const out = bufferWriter();
  await decryptStream(vaultKey, bufferReader(file.bytesSync()), out);
  const parsed = JSON.parse(Buffer.from(out.result()).toString('utf8')) as VaultEntry[];
  // Drop entries whose data file vanished (interrupted delete).
  return parsed.filter((e) => entryFile(e.id).exists);
}

async function saveIndex(vaultKey: Uint8Array, entries: VaultEntry[]): Promise<void> {
  const out = bufferWriter();
  const json = new Uint8Array(Buffer.from(JSON.stringify(entries), 'utf8'));
  await encryptStream(vaultKey, randomBytes(8), bufferReader(json), out);
  // Write-then-replace so a crash mid-write never corrupts the index.
  const tmp = new File(vaultDir(), `${INDEX_NAME}.tmp`);
  if (tmp.exists) tmp.delete();
  tmp.create();
  tmp.write(out.result());
  const index = new File(vaultDir(), INDEX_NAME);
  if (index.exists) index.delete();
  tmp.move(index);
}

/**
 * Encrypts a file (USB / phone folder / app file) into the vault.
 * moveSource=true deletes the original only after the vault copy and the
 * index are both saved.
 */
export async function importIntoVault(
  vaultKey: Uint8Array,
  src: { uri: string; name: string },
  moveSource: boolean,
  onProgress?: (done: number, total: number) => void
): Promise<VaultEntry> {
  const id = hex(randomBytes(12));
  const dest = entryFile(id);
  const size = (() => {
    try {
      return new File(src.uri).size ?? 0;
    } catch {
      return 0;
    }
  })();
  await encryptToAppFile(src.uri, dest, vaultKey, onProgress);
  try {
    await verifyEncryptedAppFile(dest, vaultKey);
  } catch (e) {
    if (dest.exists) dest.delete();
    throw new Error(`vault: encrypted copy failed self-check (${e instanceof Error ? e.message : String(e)})`);
  }
  const entry: VaultEntry = { id, name: src.name, mime: mimeOf(src.name), size, addedAt: Date.now() };
  try {
    const entries = await loadIndex(vaultKey);
    await saveIndex(vaultKey, [...entries, entry]);
  } catch (e) {
    if (dest.exists) dest.delete();
    throw e;
  }
  if (moveSource) deleteDoc(src.uri);
  return entry;
}

/** Decrypts a vault entry into a picked folder (USB or phone). */
export async function exportFromVault(
  vaultKey: Uint8Array,
  entry: VaultEntry,
  destDirUri: string,
  onProgress?: (done: number, total: number) => void
): Promise<void> {
  const doc = new Directory(destDirUri).createFile(entry.name, entry.mime);
  try {
    await decryptToSafDoc(entryUri(entry), doc, vaultKey, onProgress);
  } catch (e) {
    deleteDoc(doc.uri);
    throw e;
  }
}

export async function deleteFromVault(vaultKey: Uint8Array, ids: string[]): Promise<void> {
  const entries = await loadIndex(vaultKey);
  const drop = new Set(ids);
  await saveIndex(vaultKey, entries.filter((e) => !drop.has(e.id)));
  for (const id of ids) {
    const f = entryFile(id);
    if (f.exists) f.delete();
  }
}
