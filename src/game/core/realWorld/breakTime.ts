import type { Point3 } from './aim';
import { wayTo } from './hearing';
import type { RealWorldRoom } from './labRoom';
import { startPatrol, type Patrol, type Post } from './patrol';
import { isOutOfIt, offToBreak, type Guard, type GuardPlan } from './guardBehaviour';

/**
 * Break time (#184): hijack the PA panel by the galley sink and it calls the
 * crew to the break room. Every alien leaves its round for its spot there,
 * stands about until the chime, then walks back to where it left off and
 * carries on. While they're away, the security post is empty.
 */
export interface BreakTimePlan {
  /** The PA panel on the wall by the galley sink. */
  panel: Point3;
  /** From the call to the chime. */
  seconds: number;
  /** Where each alien (in the plan's `guards` order) takes its break, and which way it looks. */
  spots: readonly Post[];
}

/** One alien's break: the way there (`going`) or back, as a round of its own, and where it left its round. */
export interface BreakErrand {
  phase: 'going' | 'back';
  plan: GuardPlan;
  resume: Patrol;
}

export interface BreakTime {
  /** Seconds to the chime; at or under 0, they're on their way back. */
  left: number;
  /** Each alien's errand, in `guards` order; null once it's back on its round. */
  errands: readonly (BreakErrand | null)[];
}

/** Called to the break room (and back), they hurry a little. */
const HURRY = 1.3;
/** Back where it left off, the time it takes to turn the way it was facing. */
const SETTLE_SECONDS = 2.5;

/**
 * A walk from where `guard` stands to `to`, round the walls, ending stood
 * there `wait` long, looking `look`; `hurry` times quicker than its round.
 */
export function errand(
  room: RealWorldRoom,
  plan: GuardPlan,
  from: Patrol,
  to: Post,
  doorsOpen: boolean,
  hurry: number = HURRY
): { plan: GuardPlan; patrol: Patrol } {
  const way = wayTo(room, from, to, doorsOpen) ?? [to];
  const posts: Post[] = [{ x: from.x, z: from.z }, ...way.slice(0, -1), to];
  const route = {
    mode: 'once' as const,
    speed: plan.route.speed * hurry,
    turnSpeed: plan.route.turnSpeed * hurry,
    posts
  };
  // Set off facing the way it was facing: no snapping round.
  return { plan: { kind: plan.kind, route }, patrol: { ...startPatrol(route), yaw: from.yaw } };
}

/** The PA calls break time: everyone not caught or stunned drops what it's doing and heads for its spot. */
export function callBreak(
  room: RealWorldRoom,
  plans: readonly GuardPlan[],
  guards: readonly Guard[],
  breakTime: BreakTimePlan,
  doorsOpen: boolean
): { guards: Guard[]; breakTime: BreakTime } {
  const errands: (BreakErrand | null)[] = [];
  const called = guards.map((guard, i) => {
    const spot = breakTime.spots[i];
    if (!spot || isOutOfIt(guard)) {
      errands.push(null);
      return guard;
    }
    // Stood at its spot until the chime.
    const going = errand(room, plans[i], guard.patrol, { ...spot, wait: Infinity }, doorsOpen);
    errands.push({ phase: 'going', plan: going.plan, resume: guard.patrol });
    return { ...offToBreak(guard), patrol: going.patrol };
  });
  return { guards: called, breakTime: { left: breakTime.seconds, errands } };
}

/**
 * After the guards' frame: count down to the chime; at the chime, send each
 * one back to where it left its round; once one is back and settled, it's on
 * its round again (one stunned on the way stays where it fell). Null once
 * everyone's back.
 */
export function stepBreak(
  room: RealWorldRoom,
  guards: Guard[],
  breakTime: BreakTime,
  doorsOpen: boolean,
  dt: number
): { guards: Guard[]; breakTime: BreakTime | null } {
  const left = breakTime.left - dt;
  const errands = breakTime.errands.map((errandOf, i) => {
    const guard = guards[i];
    // Stunned on the way, it's out of it, lying where it fell; called off to raise the alarm or
    // see to a body, it's done with its break (after, it goes back to its own round).
    if (!errandOf || guard.state === 'stunned' || guard.task) return null;
    if (left <= 0 && errandOf.phase === 'going') {
      const { resume } = errandOf;
      const back = errand(
        room,
        errandOf.plan,
        guard.patrol,
        { x: resume.x, z: resume.z, look: resume.yaw, wait: SETTLE_SECONDS },
        doorsOpen
      );
      guards[i] = { ...guard, patrol: back.patrol };
      return { ...errandOf, phase: 'back' as const, plan: back.plan };
    }
    if (errandOf.phase === 'back' && guard.patrol.done && guard.state === 'patrol') {
      guards[i] = { ...guard, patrol: errandOf.resume };
      return null;
    }
    return errandOf;
  });
  const over = left <= 0 && errands.every((each) => each === null);
  return { guards, breakTime: over ? null : { left, errands } };
}
