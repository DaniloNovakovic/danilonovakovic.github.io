import type { Floor, LiftPlan, Spot } from './freightLift';
import { homeFloor, isFighting, isOutOfIt, isPosted, type Guard, type GuardPlan } from './guardBehaviour';
import { liftTripOf, type FloorWalk } from './guardLift';
import { wayTo } from './hearing';
import type { CellCenter } from './labRoom';
import type { Post } from './patrol';

/**
 * Who answers the ship's alarm, and how (#269). The cap (Danilo's call): every
 * guard on the alarm's floor, plus the nearest officer from the other floor,
 * who comes by the lift. Nobody beyond that.
 *
 * - An officer on the alarm's floor runs to the spot (`hunt`), unless it's
 *   posted in its own room (a desk, a seat): that one holds its post, facing
 *   the way in (`hold`).
 * - A researcher on the alarm's floor doesn't fight: it runs for safety, its
 *   place of safety, the break room say (`shelter`).
 * - The nearest free officer on the other floor (by its walk to the lift; never
 *   a posted one) comes up or down in the lift (`lift`), unless one already
 *   has: one at a time from the other floor.
 *
 * Pure: who does what. `escape.ts` hands each order to the guard machine.
 */
export type AlarmOrder =
  | { kind: 'hunt'; at: CellCenter }
  | { kind: 'hold'; post: Post; at: CellCenter }
  | { kind: 'shelter'; shelter: CellCenter; at: CellCenter }
  | { kind: 'lift'; to: Floor; at: CellCenter };

export interface Roster {
  plans: readonly GuardPlan[];
  guards: readonly Guard[];
  lift: LiftPlan;
  floors: Readonly<Record<Floor, FloorWalk>>;
}

/** Able to answer at all: not out of it, fighting, fleeing for a pod, or busy on a task. */
const canAnswer = (guard: Guard) => !isOutOfIt(guard) && !isFighting(guard) && !guard.task && guard.state !== 'fleeing';

/** Off its own floor, or on its way to the other one: one from the other floor comes at a time. */
const isVisiting = (plan: GuardPlan, guard: Guard) =>
  guard.floor !== homeFloor(plan) || (liftTripOf(guard)?.then ?? null) !== null;

/** How far it would walk to the lift's pad on its floor; null if it can't get there. */
function walkToLift(roster: Roster, guard: Guard): number | null {
  const { room, doorsOpen } = roster.floors[guard.floor];
  const way = wayTo(room, guard.patrol, roster.lift[guard.floor].pad, doorsOpen);
  if (!way) return null;
  let from: CellCenter = guard.patrol;
  let length = 0;
  for (const point of way) {
    length += Math.hypot(point.x - from.x, point.z - from.z);
    from = point;
  }
  return length;
}

/** One guard on the alarm's floor: hunt, hold, or shelter. */
function onTheFloor(roster: Roster, i: number, at: CellCenter): AlarmOrder | null {
  const plan = roster.plans[i];
  const guard = roster.guards[i];
  if (plan.kind === 'researcher')
    return guard.floor === homeFloor(plan) ? { kind: 'shelter', shelter: plan.shelter ?? guard.patrol, at } : null;
  const posted = isPosted(plan.route) && guard.floor === homeFloor(plan);
  return posted ? { kind: 'hold', post: plan.route.posts[0], at } : { kind: 'hunt', at };
}

/** The nearest free officer on the other floor, by its walk to the lift; null if there's none, or one's already come. */
function fromTheOtherFloor(roster: Roster, alarm: Spot): number | null {
  const { plans, guards } = roster;
  if (guards.some((guard, i) => isVisiting(plans[i], guard))) return null;
  let nearest: number | null = null;
  let best = Infinity;
  guards.forEach((guard, i) => {
    const plan = plans[i];
    if (guard.floor === alarm.floor || plan.kind !== 'officer' || isPosted(plan.route) || !canAnswer(guard)) return;
    if (guard.state === 'dozing' || guard.state === 'combat') return;
    const walk = walkToLift(roster, guard);
    if (walk !== null && walk < best) [nearest, best] = [i, walk];
  });
  return nearest;
}

/**
 * Each guard's order (in the plan's order) for an alarm with Danilo last
 * known at `alarm` (or, unseen, what raised it): null for those who carry on.
 */
export function alarmOrders(roster: Roster, alarm: Spot): (AlarmOrder | null)[] {
  const orders = roster.guards.map((guard, i) =>
    guard.floor === alarm.floor && canAnswer(guard) ? onTheFloor(roster, i, alarm.at) : null
  );
  const comes = fromTheOtherFloor(roster, alarm);
  if (comes !== null) orders[comes] = { kind: 'lift', to: alarm.floor, at: alarm.at };
  return orders;
}
