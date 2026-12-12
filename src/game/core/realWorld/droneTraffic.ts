import type { Area, CellCenter } from './labRoom';
import type { Patrol } from './patrol';

/**
 * Giving way (#255). The two cleaning drones have their own ways round the
 * deck, but share a stretch of it: the storeroom's aisle, its service door,
 * and the corridor from the break room's doorway down past the lift lobby.
 * One rule keeps them apart there, a single lane:
 *
 * - **One drone in a shared stretch at a time.** A drone never rolls into a
 *   stretch while the other is in it. It stops where its way meets the
 *   stretch (always the same spot: its ways are fixed) and waits.
 * - **Right of way to whoever's in.** The drone in the stretch never waits for
 *   the other, so it always comes out, and nobody waits for ever.
 * - **A beat, then on.** Once the stretch is clear, the waiting drone holds a
 *   moment longer (`SETTLE`) before rolling on, so the stop reads as giving way.
 * - **Both at once.** If both reach the stretch on the same frame, the one
 *   stepped first goes (the lift drone: its errand keeps the lift waiting).
 *
 * Outside the stretches the two ways never come within a body's width of each
 * other (the deck's tests walk both), so this one rule is all it takes.
 */

/** A drone's body, for keeping out of each other's way: about as wide as it stands on its dock. */
export const DRONE_RADIUS = 0.6;

/** Once the way's clear, a drone that gave way holds this long before rolling on. */
export const SETTLE = 0.8;

/** Where both drones' ways run: one drone in it at a time. */
export interface SharedStretch {
  id: string;
  /** The stretch's floor, as boxes: a drone whose body touches any is in it. */
  areas: readonly Area[];
}

/** A drone on the move: where it is, and whether it's giving way. */
export interface Roller {
  patrol: Patrol;
  /** Stopped to give way: seconds the stretch has been clear since; null while it rolls. */
  givingWay: number | null;
}

/** How far (x, z) is from `area`; 0 inside it. */
function distanceToArea({ x0, z0, x1, z1 }: Area, { x, z }: CellCenter): number {
  const dx = Math.max(x0 - x, 0, x - x1);
  const dz = Math.max(z0 - z, 0, z - z1);
  return Math.hypot(dx, dz);
}

/** Whether a drone's body at `at` is in `stretch`, even a little. */
export const inStretch = (stretch: SharedStretch, at: CellCenter): boolean =>
  stretch.areas.some((area) => distanceToArea(area, at) < DRONE_RADIUS);

/** Whether a drone at `from` moving to `to` would roll into a stretch someone in `others` is in. */
function wouldMeet(
  stretches: readonly SharedStretch[],
  from: CellCenter,
  to: CellCenter,
  others: readonly CellCenter[]
): boolean {
  return stretches.some(
    (stretch) => !inStretch(stretch, from) && inStretch(stretch, to) && others.some((at) => inStretch(stretch, at))
  );
}

/** Held where it was: standing still, the rest of its state as it was. */
const held = <T extends Roller>(before: T, givingWay: number): T => ({
  ...before,
  givingWay,
  patrol: { ...before.patrol, moving: false }
});

/**
 * One frame of the rule, for a drone that was `before` and would be `after`
 * this frame, the other drones' bodies at `others`: `after` if it may go,
 * otherwise `before`, held still, giving way.
 */
export function giveWay<T extends Roller>(
  stretches: readonly SharedStretch[],
  before: T,
  after: T,
  others: readonly CellCenter[],
  dt: number
): T {
  if (wouldMeet(stretches, before.patrol, after.patrol, others)) return held(before, 0);
  if (before.givingWay === null) return after;
  const clear = before.givingWay + dt;
  return clear < SETTLE ? held(before, clear) : { ...after, givingWay: null };
}
