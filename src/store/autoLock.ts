/**
 * The app locks (wipes the in-memory Vault Key) whenever it leaves the
 * foreground. On Android, opening a SYSTEM UI owned by another activity —
 * the Storage Access Framework folder picker, the share sheet, some OEM
 * biometric prompts, a full-screen ad — also sends the app to 'background'.
 * Pre-1.1.0 that locked the vault mid-pick: the picker result came back to
 * an unmounted screen and the folder silently never opened.
 *
 * Wrap those calls in withAutoLockSuspended(), or hold suspendAutoLock()
 * for UI whose end is signalled by an event (ads close via a callback).
 *
 * Safety net (App.tsx): if the user really leaves the phone while a
 * suspension is active and stays away longer than MAX_SUSPENDED_AWAY_MS,
 * the vault locks on return anyway.
 */
let depth = 0;

export const MAX_SUSPENDED_AWAY_MS = 2 * 60 * 1000;

export function isAutoLockSuspended(): boolean {
  return depth > 0;
}

/** Suspends auto-lock until the returned release() is called (idempotent). */
export function suspendAutoLock(): () => void {
  depth++;
  let released = false;
  return () => {
    if (released) return;
    released = true;
    // Let the 'active' AppState event that follows the external UI closing
    // arrive before re-arming.
    setTimeout(() => {
      depth = Math.max(0, depth - 1);
    }, 500);
  };
}

export async function withAutoLockSuspended<T>(fn: () => Promise<T>): Promise<T> {
  const release = suspendAutoLock();
  try {
    return await fn();
  } finally {
    release();
  }
}
