/**
 * The app locks (wipes the in-memory Vault Key) whenever it leaves the
 * foreground. On Android, opening a SYSTEM UI owned by another activity —
 * the Storage Access Framework folder picker, the share sheet, some OEM
 * biometric prompts — also sends the app to 'background'. Pre-1.1.0 that
 * locked the vault mid-pick: the picker result came back to an unmounted
 * screen and the folder silently never opened.
 *
 * Wrap those calls in withAutoLockSuspended(). Suspension only covers the
 * duration of the awaited call.
 */
let depth = 0;

export function isAutoLockSuspended(): boolean {
  return depth > 0;
}

export async function withAutoLockSuspended<T>(fn: () => Promise<T>): Promise<T> {
  depth++;
  try {
    return await fn();
  } finally {
    // Let the 'active' AppState event that follows the system UI closing
    // arrive before re-arming.
    setTimeout(() => {
      depth = Math.max(0, depth - 1);
    }, 500);
  }
}
