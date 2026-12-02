import { Directory, File } from 'expo-file-system';
// The legacy SAF picker grants a persisted tree permission (survives restarts).
import * as Legacy from 'expo-file-system/legacy';
import { withAutoLockSuspended } from '../store/autoLock';
import { decryptToSafDoc, encryptToSafDoc } from './cryptoFiles';
import { LOCKED_SUFFIX, isLockedName, kindOf, mimeOf, nameFromUri, originalName, type FileKind } from './fileTypes';

export { mimeOf as guessMimeType } from './fileTypes';

/** A file or folder on a USB drive / picked phone folder (SAF). */
export interface ExplorerEntry {
  uri: string;
  name: string;
  isDirectory: boolean;
  isLocked: boolean;
  kind: FileKind;
}

/** Kept for the Hidden Gallery screen. */
export interface VaultFile {
  uri: string;
  displayName: string;
  isLocked: boolean;
  isImage: boolean;
}

export type VaultProgress =
  | { type: 'progress'; current: number; total: number; fileName: string; fraction?: number }
  | { type: 'failed'; fileName: string; error: unknown }
  | { type: 'done'; filesProcessed: number };

/**
 * System folder picker. A USB-OTG drive shows up under "USB storage"
 * (FAT32/exFAT; NTFS may not mount). Returns a persisted tree URI, or null.
 */
export async function pickFolder(): Promise<string | null> {
  // The picker is another activity: without suspension the background
  // auto-lock fires and the result lands on an unmounted screen.
  const result = await withAutoLockSuspended(() =>
    Legacy.StorageAccessFramework.requestDirectoryPermissionsAsync()
  );
  return result.granted ? result.directoryUri : null;
}

export function folderLabel(treeUri: string): string {
  return nameFromUri(treeUri) || 'Folder';
}

/** One level of a folder: subfolders first, then files, each A→Z. */
export function listDirectory(dirUri: string): ExplorerEntry[] {
  const items = new Directory(dirUri).list();
  const entries: ExplorerEntry[] = items.map((item) => {
    const isDirectory = item instanceof Directory;
    const name = nameFromUri(item.uri);
    return {
      uri: item.uri,
      name,
      isDirectory,
      isLocked: !isDirectory && isLockedName(name),
      kind: isDirectory ? 'other' : kindOf(name)
    };
  });
  return entries.sort((a, b) =>
    a.isDirectory === b.isDirectory ? a.name.localeCompare(b.name) : a.isDirectory ? -1 : 1
  );
}

/** Flat listing of one folder's files (Hidden Gallery). */
export async function listFiles(folderUri: string): Promise<VaultFile[]> {
  return listDirectory(folderUri)
    .filter((e) => !e.isDirectory)
    .map((e) => ({ uri: e.uri, displayName: e.name, isLocked: e.isLocked, isImage: e.kind === 'image' }));
}

function createDoc(dirUri: string, name: string, mime: string): File {
  return new Directory(dirUri).createFile(name, mime);
}

function deleteDoc(uri: string): void {
  try {
    new File(uri).delete();
  } catch {
    // best effort
  }
}

/**
 * Encrypts each file in place: writes "<name>.nvg" next to it, then deletes
 * the original only after the encrypted copy is complete.
 */
export async function* lockFiles(
  dirUri: string,
  files: { uri: string; displayName: string }[],
  vaultKey: Buffer
): AsyncGenerator<VaultProgress> {
  let processed = 0;
  for (const file of files) {
    processed++;
    yield { type: 'progress', current: processed, total: files.length, fileName: file.displayName };
    let doc: File | null = null;
    try {
      doc = createDoc(dirUri, `${file.displayName}${LOCKED_SUFFIX}`, 'application/octet-stream');
      await encryptToSafDoc(file.uri, doc, vaultKey);
      deleteDoc(file.uri);
    } catch (error) {
      if (doc) deleteDoc(doc.uri);
      yield { type: 'failed', fileName: file.displayName, error };
    }
  }
  yield { type: 'done', filesProcessed: processed };
}

/** Decrypts each ".nvg" file in place (handles both v1 and NVG2). */
export async function* unlockFiles(
  dirUri: string,
  files: { uri: string; displayName: string }[],
  vaultKey: Buffer
): AsyncGenerator<VaultProgress> {
  let processed = 0;
  for (const file of files) {
    processed++;
    const plainName = originalName(file.displayName);
    yield { type: 'progress', current: processed, total: files.length, fileName: plainName };
    let doc: File | null = null;
    try {
      doc = createDoc(dirUri, plainName, mimeOf(plainName));
      await decryptToSafDoc(file.uri, doc, vaultKey); // throws on wrong key / tampering
      deleteDoc(file.uri);
    } catch (error) {
      if (doc) deleteDoc(doc.uri);
      yield { type: 'failed', fileName: plainName, error };
    }
  }
  yield { type: 'done', filesProcessed: processed };
}

export { deleteDoc };
