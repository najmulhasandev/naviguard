import { gcm } from '@noble/ciphers/aes.js';

/**
 * NVG2 — chunked AES-256-GCM file format.
 *
 * The v1 format (fileCipher.ts) encrypted a whole file in one AES-GCM call,
 * so the whole file had to fit in JS memory twice — fine for photos, fatal
 * for USB videos. NVG2 encrypts fixed-size chunks so any file size streams
 * through ~2 chunks of memory.
 *
 *   header (18 bytes):  "NVG2" | version u8 (=1) | chunkSize u32 BE |
 *                       noncePrefix (8 random bytes) | reserved u8 (=0)
 *   chunk i:            AES-GCM(ciphertext ‖ 16-byte tag)
 *
 *   nonce_i = noncePrefix ‖ u32 BE i              (unique per file+chunk)
 *   aad_i   = header ‖ u32 BE i ‖ final u8        (final = 1 on last chunk)
 *
 * Binding the chunk index stops reordering; binding the final flag stops
 * truncation (dropping trailing chunks makes the new last chunk fail).
 * An empty file is a single, final, zero-length chunk.
 *
 * Pure: no React Native imports, so scripts/crypto-selftest.mjs runs it.
 */

export const NVG2_MAGIC = [0x4e, 0x56, 0x47, 0x32]; // "NVG2"
export const NVG2_VERSION = 1;
export const NVG2_HEADER_LEN = 18;
export const GCM_TAG_LEN = 16;
export const DEFAULT_CHUNK_SIZE = 512 * 1024;
const MAX_CHUNK_SIZE = 16 * 1024 * 1024;

export interface Nvg2Header {
  chunkSize: number;
  noncePrefix: Uint8Array; // 8 bytes
  bytes: Uint8Array; // the raw 18-byte header (used in AAD)
}

/** Random-access source of bytes (a file handle, or a buffer in tests). */
export interface ByteReader {
  size: number;
  read(offset: number, length: number): Promise<Uint8Array>;
}

/** Append-only sink. */
export interface ByteWriter {
  write(bytes: Uint8Array): Promise<void>;
}

export type Progress = (doneBytes: number, totalBytes: number) => void;

function u32be(n: number): Uint8Array {
  const b = new Uint8Array(4);
  b[0] = (n >>> 24) & 0xff;
  b[1] = (n >>> 16) & 0xff;
  b[2] = (n >>> 8) & 0xff;
  b[3] = n & 0xff;
  return b;
}

function readU32be(b: Uint8Array, at: number): number {
  return ((b[at] << 24) | (b[at + 1] << 16) | (b[at + 2] << 8) | b[at + 3]) >>> 0;
}

function concat(...parts: Uint8Array[]): Uint8Array {
  const out = new Uint8Array(parts.reduce((n, p) => n + p.length, 0));
  let o = 0;
  for (const p of parts) {
    out.set(p, o);
    o += p.length;
  }
  return out;
}

export function buildHeader(noncePrefix: Uint8Array, chunkSize = DEFAULT_CHUNK_SIZE): Nvg2Header {
  if (noncePrefix.length !== 8) throw new Error('noncePrefix must be 8 bytes');
  if (chunkSize <= 0 || chunkSize > MAX_CHUNK_SIZE) throw new Error('bad chunk size');
  const bytes = concat(new Uint8Array(NVG2_MAGIC), new Uint8Array([NVG2_VERSION]), u32be(chunkSize), noncePrefix, new Uint8Array([0]));
  return { chunkSize, noncePrefix, bytes };
}

/** Returns null when the bytes are not an NVG2 header (e.g. a v1 file). */
export function parseHeader(first: Uint8Array): Nvg2Header | null {
  if (first.length < NVG2_HEADER_LEN) return null;
  for (let i = 0; i < 4; i++) if (first[i] !== NVG2_MAGIC[i]) return null;
  if (first[4] !== NVG2_VERSION || first[17] !== 0) return null;
  const chunkSize = readU32be(first, 5);
  if (chunkSize <= 0 || chunkSize > MAX_CHUNK_SIZE) return null;
  const bytes = first.slice(0, NVG2_HEADER_LEN);
  return { chunkSize, noncePrefix: bytes.slice(9, 17), bytes };
}

function nonceFor(h: Nvg2Header, index: number): Uint8Array {
  return concat(h.noncePrefix, u32be(index));
}

function aadFor(h: Nvg2Header, index: number, final: boolean): Uint8Array {
  return concat(h.bytes, u32be(index), new Uint8Array([final ? 1 : 0]));
}

export function encryptChunk(key: Uint8Array, h: Nvg2Header, index: number, final: boolean, plain: Uint8Array): Uint8Array {
  return gcm(key, nonceFor(h, index), aadFor(h, index, final)).encrypt(plain);
}

export function decryptChunk(key: Uint8Array, h: Nvg2Header, index: number, final: boolean, sealed: Uint8Array): Uint8Array {
  return gcm(key, nonceFor(h, index), aadFor(h, index, final)).decrypt(sealed);
}

/** Size of the encrypted file for a given plaintext size. */
export function encryptedSize(plainSize: number, chunkSize = DEFAULT_CHUNK_SIZE): number {
  const chunks = Math.max(1, Math.ceil(plainSize / chunkSize));
  return NVG2_HEADER_LEN + plainSize + chunks * GCM_TAG_LEN;
}

const yieldToUi = () => new Promise<void>((r) => setTimeout(r, 0));

export async function encryptStream(
  key: Uint8Array,
  noncePrefix: Uint8Array,
  src: ByteReader,
  dst: ByteWriter,
  onProgress?: Progress,
  chunkSize = DEFAULT_CHUNK_SIZE
): Promise<void> {
  // Private copy: auto-lock zeroes the session key in place, and a long job
  // must never continue with a zeroed key (it would "encrypt" with 0x00…).
  const k = Uint8Array.from(key);
  if (k.every((b) => b === 0)) throw new Error('Vault key unavailable');
  try {
    const h = buildHeader(noncePrefix, chunkSize);
    await dst.write(h.bytes);
    const total = src.size;
    const chunks = Math.max(1, Math.ceil(total / chunkSize));
    for (let i = 0; i < chunks; i++) {
      const offset = i * chunkSize;
      const len = Math.min(chunkSize, total - offset);
      const plain = len > 0 ? await src.read(offset, len) : new Uint8Array(0);
      if (plain.length !== len) throw new Error(`Short read at chunk ${i}`);
      await dst.write(encryptChunk(k, h, i, i === chunks - 1, plain));
      onProgress?.(offset + len, total);
      await yieldToUi();
    }
  } finally {
    k.fill(0);
  }
}

/** Throws if the key is wrong or any byte was altered, reordered or cut off. */
export async function decryptStream(
  key: Uint8Array,
  src: ByteReader,
  dst: ByteWriter,
  onProgress?: Progress
): Promise<void> {
  const k = Uint8Array.from(key);
  try {
    await decryptBody(k, src, dst, onProgress);
  } finally {
    k.fill(0);
  }
}

async function decryptBody(key: Uint8Array, src: ByteReader, dst: ByteWriter, onProgress?: Progress): Promise<void> {
  const h = parseHeader(await src.read(0, Math.min(NVG2_HEADER_LEN, src.size)));
  if (!h) throw new Error('Not an NVG2 file');
  const body = src.size - NVG2_HEADER_LEN;
  const sealedChunk = h.chunkSize + GCM_TAG_LEN;
  const chunks = Math.max(1, Math.ceil(body / sealedChunk));
  if (body < GCM_TAG_LEN) throw new Error('Truncated file');
  for (let i = 0; i < chunks; i++) {
    const offset = NVG2_HEADER_LEN + i * sealedChunk;
    const len = Math.min(sealedChunk, src.size - offset);
    const sealed = await src.read(offset, len);
    if (sealed.length !== len) throw new Error(`Short read at chunk ${i}`);
    await dst.write(decryptChunk(key, h, i, i === chunks - 1, sealed));
    onProgress?.(offset + len - NVG2_HEADER_LEN, body);
    await yieldToUi();
  }
}

/** In-memory helpers (tests, small payloads like the vault index). */
export function bufferReader(buf: Uint8Array): ByteReader {
  return { size: buf.length, read: async (o, l) => buf.slice(o, o + l) };
}

export function bufferWriter(): ByteWriter & { result(): Uint8Array } {
  const parts: Uint8Array[] = [];
  return {
    write: async (b) => {
      parts.push(b);
    },
    result: () => concat(...parts)
  };
}
