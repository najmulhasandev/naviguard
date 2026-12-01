// Node module hooks so the app's real TypeScript crypto modules run under
// Node: extensionless relative imports resolve to .ts, and the one native
// dependency (expo-crypto) is replaced by Node's CSPRNG.
import { existsSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

const EXPO_CRYPTO_SHIM =
  'data:text/javascript,' +
  encodeURIComponent(
    "import { randomBytes } from 'node:crypto'; export function getRandomBytes(n) { return new Uint8Array(randomBytes(n)); }"
  );

export async function resolve(specifier, context, nextResolve) {
  if (specifier === 'expo-crypto') return { url: EXPO_CRYPTO_SHIM, shortCircuit: true };
  if ((specifier.startsWith('./') || specifier.startsWith('../')) && !/\.[cm]?[jt]sx?$/.test(specifier)) {
    const candidate = new URL(specifier + '.ts', context.parentURL);
    if (existsSync(fileURLToPath(candidate))) return { url: candidate.href, shortCircuit: true };
  }
  return nextResolve(specifier, context);
}
