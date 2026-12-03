import { File } from 'expo-file-system';
import { decryptBuffer } from '../crypto/fileCipher';
import {
  GCM_TAG_LEN,
  NVG2_HEADER_LEN,
  bufferReader,
  decryptStream,
  encryptedSize,
  parseHeader,
  type ByteWriter
} from '../crypto/streamCipher';
import { copyToTmp, isSafUri, openAppFileReader, readHead, safeDelete } from '../storage/fileIO';

const nullWriter: ByteWriter = { write: async () => undefined };

function errMsg(e: unknown): string {
  return e instanceof Error ? e.message : String(e);
}

function sizeOf(uri: string): string {
  try {
    return String(new File(uri).size ?? '?');
  } catch (e) {
    return `err(${errMsg(e)})`;
  }
}

/**
 * Explains why an encrypted file won't open. Each line isolates one layer
 * (SAF size, head read, SAF→app copy, FileHandle reads, whole-file read),
 * so a single on-device result shows which native call misbehaves.
 */
export async function diagnoseEncrypted(uri: string, vaultKey: Uint8Array): Promise<string> {
  const lines: string[] = [];
  lines.push(`src=${isSafUri(uri) ? 'saf' : 'app'} size=${sizeOf(uri)}`);
  try {
    const head = await readHead(uri, NVG2_HEADER_LEN);
    const h = parseHeader(head);
    lines.push(`head len=${head.length} nvg2=${!!h}${h ? ` chunk=${h.chunkSize}` : ''}`);
  } catch (e) {
    lines.push(`head ERR ${errMsg(e)}`);
  }
  let tmp: File | null = null;
  try {
    tmp = isSafUri(uri) ? await copyToTmp(uri) : new File(uri);
    const whole = tmp.bytesSync();
    lines.push(`copy size=${whole.length}`);
    const h = parseHeader(whole.subarray(0, NVG2_HEADER_LEN));
    if (h) {
      const body = whole.length - NVG2_HEADER_LEN;
      const chunks = Math.max(1, Math.ceil(body / (h.chunkSize + GCM_TAG_LEN)));
      const plain = body - chunks * GCM_TAG_LEN;
      lines.push(`layout ${plain >= 0 && encryptedSize(plain, h.chunkSize) === whole.length ? 'ok' : 'BAD'} chunks=${chunks}`);
      try {
        await decryptStream(vaultKey, bufferReader(whole), nullWriter);
        lines.push('decrypt(whole-file read) OK');
      } catch (e) {
        lines.push(`decrypt(whole-file read) FAIL ${errMsg(e)}`);
      }
      const r = openAppFileReader(tmp);
      try {
        const viaHandle = await r.read(0, whole.length);
        let diff = -1;
        for (let i = 0; i < whole.length; i++) {
          if (viaHandle[i] !== whole[i]) {
            diff = i;
            break;
          }
        }
        lines.push(`handle read len=${viaHandle.length} ${diff < 0 && viaHandle.length === whole.length ? 'matches' : `DIFFERS@${diff}`}`);
      } finally {
        r.close();
      }
    } else {
      try {
        decryptBuffer(Buffer.from(vaultKey), Buffer.from(whole));
        lines.push('v1 decrypt OK');
      } catch (e) {
        lines.push(`v1 decrypt FAIL ${errMsg(e)}`);
      }
    }
  } catch (e) {
    lines.push(`copy ERR ${errMsg(e)}`);
  } finally {
    if (tmp && isSafUri(uri)) safeDelete(tmp);
  }
  return lines.join('\n');
}
