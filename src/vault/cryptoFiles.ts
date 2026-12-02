import { File } from 'expo-file-system';
import * as Legacy from 'expo-file-system/legacy';
import { randomBytes } from '../crypto/randomBytes';
import { decryptBuffer } from '../crypto/fileCipher';
import { NVG2_HEADER_LEN, decryptStream, encryptStream, parseHeader, type Progress } from '../crypto/streamCipher';
import {
  copyAppFileToSaf,
  copyToTmp,
  isSafUri,
  newTmpFile,
  openAppFileReader,
  openAppFileWriter,
  readHead,
  safeDelete
} from '../storage/fileIO';

/**
 * Encrypt/decrypt between any two locations (USB/SAF or private storage).
 * New files are always written as NVG2 (chunked, streaming). Existing v1
 * .nvg files (whole-file AES-GCM from 1.0.x) still decrypt — through the
 * old in-memory path, so very large v1 files remain memory-bound.
 */

async function withAppSource<T>(srcUri: string, fn: (src: File) => Promise<T>): Promise<T> {
  if (!isSafUri(srcUri)) return fn(new File(srcUri));
  const tmp = await copyToTmp(srcUri);
  try {
    return await fn(tmp);
  } finally {
    safeDelete(tmp);
  }
}

/** Plaintext at srcUri → NVG2 at dest (private file). */
export async function encryptToAppFile(srcUri: string, dest: File, vaultKey: Uint8Array, onProgress?: Progress): Promise<void> {
  await withAppSource(srcUri, async (src) => {
    const reader = openAppFileReader(src);
    const writer = openAppFileWriter(dest);
    try {
      await encryptStream(vaultKey, randomBytes(8), reader, writer, onProgress);
    } catch (e) {
      writer.close();
      safeDelete(dest);
      throw e;
    } finally {
      reader.close();
      writer.close();
    }
  });
}

export async function isNvg2(uri: string): Promise<boolean> {
  return parseHeader(await readHead(uri, NVG2_HEADER_LEN)) !== null;
}

/** Encrypted file at srcUri (NVG2 or v1) → plaintext at dest (private file). */
export async function decryptToAppFile(srcUri: string, dest: File, vaultKey: Uint8Array, onProgress?: Progress): Promise<void> {
  if (!(await isNvg2(srcUri))) {
    // v1: [12-byte nonce][ciphertext+tag], whole file in memory.
    const b64 = isSafUri(srcUri)
      ? await Legacy.readAsStringAsync(srcUri, { encoding: Legacy.EncodingType.Base64 })
      : new File(srcUri).base64Sync();
    const plain = decryptBuffer(Buffer.from(vaultKey), Buffer.from(b64, 'base64'));
    if (dest.exists) dest.delete();
    dest.create({ intermediates: true });
    dest.write(new Uint8Array(plain));
    onProgress?.(plain.length, plain.length);
    return;
  }
  await withAppSource(srcUri, async (src) => {
    const reader = openAppFileReader(src);
    const writer = openAppFileWriter(dest);
    try {
      await decryptStream(vaultKey, reader, writer, onProgress);
    } catch (e) {
      writer.close();
      safeDelete(dest);
      throw e;
    } finally {
      reader.close();
      writer.close();
    }
  });
}

/** Decrypts into a new private temp file. Caller must safeDelete it. */
export async function decryptToTmp(srcUri: string, vaultKey: Uint8Array, suffix = '', onProgress?: Progress): Promise<File> {
  const tmp = newTmpFile(suffix);
  await decryptToAppFile(srcUri, tmp, vaultKey, onProgress);
  return tmp;
}

/** Whole plaintext in memory (images only — never videos). */
export async function decryptToBytes(srcUri: string, vaultKey: Uint8Array): Promise<Uint8Array> {
  const tmp = await decryptToTmp(srcUri, vaultKey);
  try {
    return tmp.bytesSync();
  } finally {
    safeDelete(tmp);
  }
}

/** Plaintext at srcUri → NVG2 written to a fresh SAF document. */
export async function encryptToSafDoc(srcUri: string, destDoc: File, vaultKey: Uint8Array, onProgress?: Progress): Promise<void> {
  const enc = newTmpFile('.nvg');
  try {
    await encryptToAppFile(srcUri, enc, vaultKey, onProgress);
    await copyAppFileToSaf(enc, destDoc);
  } finally {
    safeDelete(enc);
  }
}

/** Encrypted srcUri → plaintext written to a fresh SAF document. */
export async function decryptToSafDoc(srcUri: string, destDoc: File, vaultKey: Uint8Array, onProgress?: Progress): Promise<void> {
  const plain = newTmpFile();
  try {
    await decryptToAppFile(srcUri, plain, vaultKey, onProgress);
    await copyAppFileToSaf(plain, destDoc);
  } finally {
    safeDelete(plain);
  }
}
