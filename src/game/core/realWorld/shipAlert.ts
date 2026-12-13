import type { Spot } from './freightLift';

/**
 * The ship's alert state (#265): one ship-wide level that every floor, guard,
 * camera, light and sound reads from here. It replaces the old high-alert timer.
 *
 * - `calm`: normal rounds.
 * - `alert`: something's wrong and the crew are searching: an alien found a
 *   stunned crewmate (#267), or the ship came down from `alarm`.
 * - `alarm`: an intruder confirmed (a camera made Danilo out, or an alien
 *   slapped a panel): lockdown.
 *
 * Raising never lowers it. Coming down is a rule, not a timer reset: `alarm`
 * holds while anyone can see Danilo, drops to `alert` after a quiet spell, and
 * to `calm` after a longer one; never straight from `alarm` to `calm`, except
 * when Danilo calls it off by hacking the alarm system.
 *
 * Ship-wide: the same level on every floor, stepped every frame wherever
 * Danilo is (riding the lift too), so an alarm raised upstairs is still on
 * when he comes down.
 */
export type AlertLevel = 'calm' | 'alert' | 'alarm';

/** The levels, lowest first. */
const ALERT_LEVELS: readonly AlertLevel[] = ['calm', 'alert', 'alarm'];

/** How each level changes the crew: rounds this much quicker, sight this much further (cameras too). */
export interface AlertEffect {
  pace: number;
  sight: number;
}

export const SHIP_ALERT = {
  /** At `alarm`, this long with nobody seeing Danilo and it drops to `alert`. */
  alarmQuietSeconds: 45,
  /** At `alert`, this long with nobody seeing Danilo and it drops to `calm`. */
  alertQuietSeconds: 60,
  levels: {
    calm: { pace: 1, sight: 1 },
    alert: { pace: 1.15, sight: 1.1 },
    alarm: { pace: 1.25, sight: 1.25 }
  } satisfies Record<AlertLevel, AlertEffect>
} as const;

/**
 * What raised the ship's level: a camera that made Danilo out, an alien that
 * slapped an alarm panel, one that found a stunned crewmate (#267), or a
 * researcher that pointed Danilo out (#269).
 */
export type AlertCause = 'camera' | 'panel' | 'body' | 'crew';

/** Where the level was raised: by what, and where that stands. */
export interface AlertSource {
  cause: AlertCause;
  /** Which camera or panel, by its plan id; for a body, `alien:` and its index in the plan. */
  id: string;
  spot: Spot;
}

export interface ShipAlert {
  level: AlertLevel;
  /** Seconds since the level was raised, or since anyone last saw Danilo, whichever is later. 0 while calm. */
  quiet: number;
  /** Where it was last raised; null while calm. */
  source: AlertSource | null;
  /** Where Danilo was last seen since it was raised; null while calm, or if nobody has seen him. */
  lastSeen: Spot | null;
}

export const CALM: ShipAlert = { level: 'calm', quiet: 0, source: null, lastSeen: null };

const rank = (level: AlertLevel) => ALERT_LEVELS.indexOf(level);

/** Whether the ship is above `calm`: searching, or on alarm. Break time can't be called, dozers wake. */
export const isRaised = (alert: ShipAlert) => alert.level !== 'calm';

/** How the ship's level changes the crew's rounds and sight. */
export const alertEffect = (alert: ShipAlert): AlertEffect => SHIP_ALERT.levels[alert.level];

/**
 * `source` raises the ship to `level` (or holds it there): the quiet spell
 * starts over. Never lowers it: raising `alert` on `alarm` keeps `alarm`.
 * `seen`: where Danilo was when it saw him, if it did.
 */
export function raiseShipAlert(
  alert: ShipAlert,
  level: AlertLevel,
  source: AlertSource,
  seen: Spot | null = null
): ShipAlert {
  const higher = rank(level) > rank(alert.level) ? level : alert.level;
  return { level: higher, quiet: 0, source, lastSeen: seen ?? alert.lastSeen };
}

/** Something else happened while the ship is raised (a shot): the quiet spell starts over. Calm stays calm. */
export const stirShipAlert = (alert: ShipAlert): ShipAlert =>
  isRaised(alert) && alert.quiet > 0 ? { ...alert, quiet: 0 } : alert;

/** The level one quiet spell comes down to: `alarm` to `alert`, `alert` to `calm`. */
const QUIET_SPELL: Readonly<Record<Exclude<AlertLevel, 'calm'>, { seconds: number; down: AlertLevel }>> = {
  alarm: { seconds: SHIP_ALERT.alarmQuietSeconds, down: 'alert' },
  alert: { seconds: SHIP_ALERT.alertQuietSeconds, down: 'calm' }
};

/**
 * `dt` seconds on. `seen`: where anyone (an alien, a camera) can see Danilo
 * this frame; null if nobody can. Seen, the quiet spell starts over and the
 * level holds. Unseen long enough, it comes down one level.
 */
export function stepShipAlert(alert: ShipAlert, seen: Spot | null, dt: number): ShipAlert {
  if (alert.level === 'calm') return alert;
  if (seen) return { ...alert, quiet: 0, lastSeen: seen };
  const quiet = alert.quiet + dt;
  const spell = QUIET_SPELL[alert.level];
  if (quiet < spell.seconds - 1e-9) return { ...alert, quiet };
  return spell.down === 'calm' ? CALM : { ...alert, level: spell.down, quiet: 0 };
}

/**
 * Seconds until it comes down a level if nobody sees Danilo; null while calm.
 * For the HUD and the debug hook, not the rules.
 */
export function quietLeft(alert: ShipAlert): number | null {
  if (alert.level === 'calm') return null;
  return Math.max(0, QUIET_SPELL[alert.level].seconds - alert.quiet);
}
