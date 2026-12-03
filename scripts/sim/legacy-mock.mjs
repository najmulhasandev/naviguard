import fs from 'node:fs';
import { File } from './fs-mock.mjs';
export const EncodingType = { UTF8: 'utf8', Base64: 'base64' };
const p = (u) => new File(u)._p;
export async function copyAsync({ from, to }) { fs.copyFileSync(p(from), p(to)); }
export async function readAsStringAsync(uri, o = {}) {
  const buf = fs.readFileSync(p(uri));
  if (o.encoding === 'base64') {
    if (o.length != null && o.position != null) return buf.subarray(o.position, o.position + o.length).toString('base64');
    return buf.toString('base64');
  }
  return buf.toString('utf8');
}
export async function getContentUriAsync(u) { return u; }
export const StorageAccessFramework = {};
