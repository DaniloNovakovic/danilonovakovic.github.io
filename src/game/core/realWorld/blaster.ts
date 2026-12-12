import { aimMissUpright, type View } from './aim';
import type { RealWorldRoom } from './labRoom';
import { isOutOfIt, type Guard } from './guardBehaviour';
import { hasLineOfFire, type GuardKind } from './stealth';

/**
 * The stun blaster (#185): stun only. A researcher goes down in one hit, an
 * officer in two; a stunned alien stays down.
 */
const HITS_TO_STUN: Readonly<Record<GuardKind, number>> = { researcher: 1, officer: 2 };

export const BLASTER = {
  /** How far a shot carries. */
  range: 16,
  /** Where an alien's bolt comes from: its chest. */
  chest: 1.25,
  /** A shot hits an alien anywhere from its feet to the top of its head (#186: the head is where you aim first). */
  feet: 0.2,
  head: 2.4,
  /** How far the shot may pass from its body and still hit (an alien is about this wide). */
  slack: 0.45,
  /** Heat each shot adds: four quick ones and it's overheated (at 1). */
  shotHeat: 0.25,
  /** After a shot, it starts cooling this long after, this much a second. */
  coolDelay: 0.35,
  coolRate: 0.45,
  /** The pips on the gun. */
  pips: 4
} as const;

/**
 * No ammo: the charge heats with each shot and cools between them. Overheated,
 * it won't fire until it's cooled right down.
 */
export interface Charge {
  /** 0..1 (and a touch over, on the shot that overheats it). */
  heat: number;
  overheated: boolean;
  /** Seconds since the last shot. */
  sinceShot: number;
}

export const startCharge = (): Charge => ({ heat: 0, overheated: false, sinceShot: Infinity });

/** A shot, if it's not overheated; null if it won't fire. */
export function pullTrigger(charge: Charge): Charge | null {
  if (charge.overheated) return null;
  const heat = charge.heat + BLASTER.shotHeat;
  return { heat, overheated: heat >= 1 - 1e-9, sinceShot: 0 };
}

/** `dt` seconds on: cooling, once it's been a moment since the last shot. */
export function stepCharge(charge: Charge, dt: number): Charge {
  if (charge.heat <= 0) return charge;
  const sinceShot = charge.sinceShot + dt;
  const cooling = Math.max(0, Math.min(dt, sinceShot - BLASTER.coolDelay));
  const heat = Math.max(0, charge.heat - cooling * BLASTER.coolRate);
  return { heat, overheated: charge.overheated && heat > 0, sinceShot };
}

/** How many of the gun's pips are lit: one per quick shot's heat, all of them overheated. */
export const heatPips = (charge: Charge) =>
  charge.overheated ? BLASTER.pips : Math.max(0, Math.min(BLASTER.pips, Math.ceil(charge.heat * BLASTER.pips - 1e-9)));

/**
 * The alien under the crosshair, in `guards` order (the nearest if several),
 * that a shot from `view` would hit: in range, nothing in between, not
 * already stunned (or gone). Null if none. The touch aim assist asks the same.
 */
export function aimedGuard(
  room: RealWorldRoom,
  doorsOpen: boolean,
  guards: readonly Guard[],
  view: View
): number | null {
  let best: number | null = null;
  let nearest = Infinity;
  guards.forEach((guard, i) => {
    if (guard.state === 'stunned' || guard.state === 'gone') return;
    const { x, z } = guard.patrol;
    const aim = aimMissUpright(view, x, z, BLASTER.feet, BLASTER.head, BLASTER.range);
    if (!aim || aim.miss > BLASTER.slack || aim.along >= nearest) return;
    if (!hasLineOfFire(room, doorsOpen, view, guard.patrol)) return;
    best = i;
    nearest = aim.along;
  });
  return best;
}

/** One hit on `guard`: stunned once it's taken enough for its kind. */
export function hit(kind: GuardKind, guard: Guard): Guard {
  if (isOutOfIt(guard)) return guard;
  const hits = guard.hits + 1;
  if (hits < HITS_TO_STUN[kind]) return { ...guard, hits };
  return {
    ...guard,
    hits,
    state: 'stunned',
    alert: 0,
    way: [],
    search: null,
    task: null,
    patrol: { ...guard.patrol, moving: false }
  };
}
