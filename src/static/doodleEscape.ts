import { useSyncExternalStore } from 'react';

/**
 * Whether the sign-off doodle has climbed out of the About Me photo. Set once
 * he starts sneaking in at the bottom of the page; the photo then shows the
 * hole he tore on the way out. Page-lifetime only: a reload puts him back.
 */
let escaped = false;
const listeners = new Set<() => void>();

export function markDoodleEscaped(): void {
  if (escaped) return;
  escaped = true;
  for (const listener of listeners) listener();
}

function subscribe(listener: () => void): () => void {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

export function useDoodleEscaped(): boolean {
  return useSyncExternalStore(
    subscribe,
    () => escaped,
    () => false
  );
}
