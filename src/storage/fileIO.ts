import { Directory, File, Paths } from 'expo-file-system';
// Legacy copyAsync is the only API that streams a SAF (USB/phone folder)
// document into app storage natively, without passing bytes through JS.
import * as Legacy from 'expo-file-system/legacy';
import type { ByteReader, ByteWriter } from '../crypto/streamCipher';

/**
 * Low-level file plumbing.
 *
 * Two kinds of locations:
 *  - "app" files (file://) in NaviGuard's private storage — random access
 *    via FileHandle, invisible to other apps.
 *  - "SAF" documents (content://) on a USB drive or a picked phone folder —
 *    only streamable as a whole (copyAsync in) or appended to (write out).
 *
 * Every large operation goes SAF → private temp file → chunked crypto →
 * destination, so file size is limited by storage, not JS memory.
 */

const TMP_DIR_NAME = 'ng-tmp';

export function isSafUri(uri: string): boolean {
  return uri.startsWith('content://');
}

function tmpDir(): Directory {
  const dir = new Directory(Paths.cache, TMP_DIR_NAME);
  if (!dir.exists) dir.create({ intermediates: true });
  return dir;
}

let tmpCounter = 0;
/** A fresh, not-yet-created temp file in private cache. */
export function newTmpFile(suffix = ''): File {
  tmpCounter += 1;
  return new File(tmpDir(), `${Date.now()}-${tmpCounter}${suffix}`);
}

/**
 * Deletes every temp file (decrypted previews, half-done imports). Called on
 * app start and whenever the vault locks, so plaintext never outlives the
 * session that created it.
 */
export function purgeTmp(): void {
  try {
    const dir = new Directory(Paths.cache, TMP_DIR_NAME);
    if (dir.exists) dir.delete();
  } catch {
    // best effort
  }
}

export function safeDelete(file: File): void {
  try {
    if (file.exists) file.delete();
  } catch {
    // best effort
  }
}

/** Streams any file (SAF or app) into a private temp file. */
export async function copyToTmp(srcUri: string): Promise<File> {
  const tmp = newTmpFile();
  if (isSafUri(srcUri)) {
    await Legacy.copyAsync({ from: srcUri, to: tmp.uri });
  } else {
    new File(srcUri).copy(tmp);
  }
  return tmp;
}

export interface OpenReader extends ByteReader {
  close(): void;
}

export function openAppFileReader(file: File): OpenReader {
  const handle = file.open();
  const size = handle.size ?? file.size;
  let closed = false;
  return {
    size,
    read: async (offset, length) => {
      handle.offset = offset;
      return handle.readBytes(length);
    },
    close: () => {
      if (closed) return;
      closed = true;
      handle.close();
    }
  };
}

export interface OpenWriter extends ByteWriter {
  close(): void;
}

export function openAppFileWriter(file: File): OpenWriter {
  if (file.exists) file.delete();
  file.create({ intermediates: true });
  const handle = file.open();
  let closed = false;
  return {
    write: async (bytes) => {
      handle.writeBytes(bytes);
    },
    close: () => {
      if (closed) return;
      closed = true;
      handle.close();
    }
  };
}

/** Appends chunks to a (freshly created, empty) SAF document. */
export function openSafWriter(doc: File): OpenWriter {
  return {
    write: async (bytes) => {
      doc.write(bytes, { append: true });
    },
    close: () => undefined
  };
}

/** Copies a private file out to a SAF document in chunks. */
export async function copyAppFileToSaf(src: File, doc: File, chunkSize = 1024 * 1024): Promise<void> {
  const reader = openAppFileReader(src);
  try {
    for (let offset = 0; offset < reader.size; offset += chunkSize) {
      const len = Math.min(chunkSize, reader.size - offset);
      doc.write(await reader.read(offset, len), { append: true });
      await new Promise((r) => setTimeout(r, 0));
    }
  } finally {
    reader.close();
  }
}

/** First n bytes of any file, without reading the rest (used for format sniffing). */
export async function readHead(uri: string, n: number): Promise<Uint8Array> {
  if (isSafUri(uri)) {
    const b64 = await Legacy.readAsStringAsync(uri, {
      encoding: Legacy.EncodingType.Base64,
      position: 0,
      length: n
    });
    return new Uint8Array(Buffer.from(b64, 'base64'));
  }
  const r = openAppFileReader(new File(uri));
  try {
    return await r.read(0, Math.min(n, r.size));
  } finally {
    r.close();
  }
}
