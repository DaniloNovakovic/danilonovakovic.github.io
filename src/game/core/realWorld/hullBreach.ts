import { errand } from './breakTime';
import type { CellCenter, RealWorldRoom } from './labRoom';
import { stepPatrol, type Post, type Route } from './patrol';
import { isOutOfIt, type Guard, type GuardPlan } from './guardBehaviour';

/**
 * The bridge (#189, #213), where OB4 ends: the pilot seat, the escape pods,
 * and the hull breach the damage-control panel fakes. Called, the crew drop
 * whatever they're doing and file out in an orderly panic, each to its own
 * pod: in it goes, and the pod launches. The bridge is left empty. Or
 * stun them, tip the pilot off the seat, and sit.
 */
export interface BridgePlan {
  /** The pilot seat: where whoever's in it sits, and which way it faces (the window). */
  seat: Post;
  /** Tipped out of the seat, a stunned one lies here. */
  tipped: CellCenter;
  /** In front of each escape pod's hatch, facing it. */
  pods: readonly Post[];
  /** Who flees on a hull breach (in `guards` order), each to the pod at the same place in `pods`. */
  crew: readonly number[];
}

/**
 * A faked hull breach, once called: each of the crew's way to its pod (in the
 * plan's `crew` order); null for one already out of it when it was called.
 */
export interface HullBreach {
  ways: readonly (Route | null)[];
}

/** Fleeing, they hurry. */
const PANIC = 1.7;
/** At its pod's hatch, the moment it takes to clamber in before the pod launches. */
const BOARD_SECONDS = 0.8;
/** Within this of the seat, someone's in it. */
const IN_SEAT = 0.5;

/**
 * The terminal sounds a hull breach: every one of the crew not stunned (or
 * caught, or gone) drops everything and makes for its pod, minding nobody.
 */
export function callBreach(
  room: RealWorldRoom,
  plans: readonly GuardPlan[],
  guards: readonly Guard[],
  bridge: BridgePlan,
  doorsOpen: boolean
): { guards: Guard[]; breach: HullBreach } {
  const next = guards.slice();
  const ways = bridge.crew.map((i, pod) => {
    const guard = guards[i];
    if (!guard || !bridge.pods[pod] || isOutOfIt(guard)) return null;
    const to = { ...bridge.pods[pod], wait: BOARD_SECONDS };
    const going = errand(room, plans[i], guard.patrol, to, doorsOpen, PANIC);
    next[i] = {
      ...guard,
      state: 'fleeing',
      alert: 0,
      lookAt: null,
      lead: null,
      way: [],
      search: null,
      left: null,
      task: null,
      fight: 0,
      patrol: going.patrol
    };
    return going.plan.route;
  });
  return { guards: next, breach: { ways } };
}

/** Alien `i`'s way to its pod on `breach`, if it's one of the crew and was sent. */
export function wayOf(bridge: BridgePlan, breach: HullBreach, i: number): Route | null {
  const at = bridge.crew.indexOf(i);
  return at < 0 ? null : (breach.ways[at] ?? null);
}

/** One frame of a fleeing alien along `way`: in its pod, it's gone (and the pod launches). */
export function stepFlee(way: Route, guard: Guard, dt: number): Guard {
  const patrol = stepPatrol(way, guard.patrol, dt);
  return patrol.done ? { ...guard, state: 'gone', patrol: { ...patrol, moving: false } } : { ...guard, patrol };
}

/** Who's in the pilot seat (in `guards` order), stunned or not; null if it's free. */
export function inSeat(bridge: BridgePlan, guards: readonly Guard[]): number | null {
  const { seat } = bridge;
  const i = guards.findIndex(
    ({ state, patrol }) => state !== 'gone' && Math.hypot(patrol.x - seat.x, patrol.z - seat.z) < IN_SEAT
  );
  return i < 0 ? null : i;
}
