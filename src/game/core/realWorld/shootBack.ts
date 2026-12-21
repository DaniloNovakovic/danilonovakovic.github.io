import type { CellCenter, RealWorldRoom } from './labRoom';
import { yawTowards } from './patrol';
import { startSearch, type Guard } from './guardBehaviour';
import { hasLineOfFire, noticeRate, type GuardKind, type Seen } from './stealth';

/**
 * Armed aliens shoot back (#186). Once Danilo has the blaster, a full "!"
 * doesn't catch him: the alien draws on him, stood still and alert-red for
 * `tell` seconds (slow, readable: time to get out of its sight), then fires,
 * a stun bolt every `gap` seconds while it can still see him. A shot hits
 * whenever it fires and can see him. Lose its sight and it goes searching.
 * Seeing him through interior glass (#210), it holds drawn: a bolt wouldn't
 * get through, so it waits for a clear shot (and takes the tell again).
 */
const SHOOT_BACK = {
  /** The alert-red tell: from drawing to its first shot. */
  tell: 0.7,
  /** Then a shot this often. */
  gap: 1.2
} as const;

/**
 * Danilo's hit meter: `downAt` hits and he's down. After `refillDelay`
 * seconds unhit it drains, `refillRate` hits a second.
 */
const DANILO_HITS = { downAt: 3, refillDelay: 3, refillRate: 1 } as const;

const EPSILON = 1e-9;

/** How many shots an alien has fired `fight` seconds after it drew. */
export const shotsFired = (fight: number) =>
  fight < SHOOT_BACK.tell - EPSILON ? 0 : 1 + Math.floor((fight - SHOOT_BACK.tell) / SHOOT_BACK.gap + EPSILON);

/**
 * A full "!" while Danilo's armed, or a hit that didn't stun it (Danilo at
 * `from`, where the shot came from): it stops where it is and draws on him.
 */
export const draw = (guard: Guard, from: CellCenter | null = guard.lookAt): Guard => ({
  ...guard,
  state: 'drawing',
  alert: 1,
  lookAt: from && { x: from.x, z: from.z },
  fight: 0,
  way: [],
  search: null,
  task: null,
  patrol: { ...guard.patrol, moving: false }
});

/**
 * One frame of an alien drawing on Danilo at `player` (null: he's gone from
 * the deck) or firing at him: it keeps facing him while it can see him, and
 * `fired` is a shot that hits him. Out of its sight, it goes searching where
 * it last saw him. `sight`: how much further than usual it sees.
 */
export function stepFight(
  room: RealWorldRoom,
  kind: GuardKind,
  guard: Guard,
  player: Seen | null,
  doorsOpen: boolean,
  dt: number,
  sight = 1
): { guard: Guard; fired: boolean } {
  const { patrol } = guard;
  const yaw = player ? yawTowards(patrol.x, patrol.z, player.x, player.z) : patrol.yaw;
  const eye = { ...patrol, yaw };
  if (!player || !noticeRate(room, doorsOpen, kind, eye, player, sight)) {
    const lost: Guard = { ...guard, state: 'searching', alert: 0, fight: 0 };
    return { guard: guard.lookAt ? startSearch(room, lost, guard.lookAt, doorsOpen) : lost, fired: false };
  }
  const lookAt = { x: player.x, z: player.z };
  if (!hasLineOfFire(room, doorsOpen, eye, player))
    return { guard: { ...guard, patrol: eye, state: 'drawing', lookAt, fight: 0 }, fired: false };
  const fight = guard.fight + dt;
  return {
    guard: {
      ...guard,
      patrol: eye,
      state: fight < SHOOT_BACK.tell - EPSILON ? 'drawing' : 'firing',
      lookAt,
      fight
    },
    fired: shotsFired(fight) > shotsFired(guard.fight)
  };
}

/** Danilo's hit meter: hits taken (fractional while it refills), and seconds since the last. */
export interface Hurt {
  hits: number;
  sinceHit: number;
}

export const startHurt = (): Hurt => ({ hits: 0, sinceHit: Infinity });

/**
 * `dt` seconds on, taking `shots` hits: after a while unhit, the meter
 * refills. `repaired`: hits mended this frame besides (the flight's hull patch, #242).
 */
export function stepHurt(hurt: Hurt, shots: number, dt: number, repaired = 0): Hurt {
  if (shots > 0) return { hits: Math.max(0, hurt.hits - repaired) + shots, sinceHit: 0 };
  if (hurt.hits <= 0) return hurt;
  const sinceHit = hurt.sinceHit + dt;
  const refilling = Math.max(0, Math.min(dt, sinceHit - DANILO_HITS.refillDelay));
  return { hits: Math.max(0, hurt.hits - refilling * DANILO_HITS.refillRate - repaired), sinceHit };
}

/** Taken enough hits: Danilo's down. */
export const isDowned = (hurt: Hurt) => hurt.hits >= DANILO_HITS.downAt - EPSILON;

/** How hurt Danilo is, 0 (fine) to 1 (down): what the blue, fuzzy screen edges show. */
export const hurtLevel = (hurt: Hurt) => Math.min(1, hurt.hits / DANILO_HITS.downAt);
