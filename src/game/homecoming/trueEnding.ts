/**
 * The true-ending flag (OB6, #318): set once the homecoming's credits finish
 * or are skipped, kept on this device. A device record like Stampede's best
 * run, not run progress (ADR-0007, the homecoming amendment): it outlives a
 * reload, so the console's `> hello?` hook can read it later.
 */
interface StorageLike {
  getItem(key: string): string | null;
  setItem(key: string, value: string): void;
}

const TRUE_ENDING_KEY = 'out-of-bounds:true-ending';

function browserStorage(): StorageLike | null {
  try {
    return typeof window === 'undefined' ? null : window.localStorage;
  } catch {
    return null;
  }
}

/** Save the flag. A full or blocked store just doesn't remember it. */
export function saveTrueEnding(storage: StorageLike | null = browserStorage()): void {
  try {
    storage?.setItem(TRUE_ENDING_KEY, '1');
  } catch {
    // Nothing to do: the ending still played.
  }
}

/** Whether this device has seen the true ending. */
export function hasTrueEnding(storage: StorageLike | null = browserStorage()): boolean {
  try {
    return storage?.getItem(TRUE_ENDING_KEY) === '1';
  } catch {
    return false;
  }
}
