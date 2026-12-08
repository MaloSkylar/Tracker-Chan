import type { LockKind } from './appLock';

/** Browsers have no Face ID; the lock is a phone feature. */
export async function lockKind(): Promise<LockKind> {
  return 'none';
}

export async function unlock(): Promise<boolean> {
  return true;
}
