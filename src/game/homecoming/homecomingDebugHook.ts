import type { HomecomingMoment } from '@/game/core/homecoming';

/**
 * Dev-only window hook for agents and Playwright in the homecoming (#318),
 * like `__flightDebug` in the flight: read the scene, jump its clock, skip,
 * strum. Installed by the homecoming behind `import.meta.env.DEV`; never shipped.
 *
 *   await page.evaluate(() => window.__homecomingDebug.seek(80))
 */
export const HOMECOMING_DEBUG_GLOBAL = '__homecomingDebug';

export interface HomecomingDebugState extends HomecomingMoment {
  /** Seconds into the homecoming. */
  t: number;
  /** Strums along so far. */
  strums: number;
}

export interface HomecomingDebugHook {
  state(): HomecomingDebugState;
  /** Jump the clock to `t` seconds in. */
  seek(t: number): void;
  /** What Skip (or `Esc`) does. */
  skip(): void;
  /** One strum along, as a key or a tap would. */
  strum(): void;
}

type HookWindow = Window & { [HOMECOMING_DEBUG_GLOBAL]?: HomecomingDebugHook };

/** Install the hook; returns its removal. */
export function installHomecomingDebugHook(hook: HomecomingDebugHook): () => void {
  const target = window as HookWindow;
  target[HOMECOMING_DEBUG_GLOBAL] = hook;
  return () => {
    if (target[HOMECOMING_DEBUG_GLOBAL] === hook) delete target[HOMECOMING_DEBUG_GLOBAL];
  };
}
