import { existsSync } from 'node:fs';
import { fileURLToPath, pathToFileURL } from 'node:url';
const here = new URL('./', import.meta.url);
const CRYPTO = 'data:text/javascript,' + encodeURIComponent("import { randomBytes } from 'node:crypto'; export function getRandomBytes(n) { return new Uint8Array(randomBytes(n)); }");
export async function resolve(s, c, next) {
  if (s === 'expo-crypto') return { url: CRYPTO, shortCircuit: true };
  if (s === 'expo-file-system') return { url: new URL('fs-mock.mjs', here).href, shortCircuit: true };
  if (s === 'expo-file-system/legacy') return { url: new URL('legacy-mock.mjs', here).href, shortCircuit: true };
  if ((s.startsWith('./') || s.startsWith('../')) && !/\.[cm]?[jt]sx?$/.test(s)) {
    const cand = new URL(s + '.ts', c.parentURL);
    if (existsSync(fileURLToPath(cand))) return { url: cand.href, shortCircuit: true };
  }
  return next(s, c);
}
