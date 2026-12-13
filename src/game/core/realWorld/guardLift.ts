import { rideTo, type Floor, type Lift, type LiftPlan, type LiftUser } from './freightLift';
import { goBack, HUNT, huntTo, type Guard, type LiftTrip } from './guardBehaviour';
import { wayTo } from './hearing';
import type { CellCenter, RealWorldRoom } from './labRoom';
import { walkToward, type Route } from './patrol';

/**
 * An officer rides the freight lift (#269): the nearest officer from the
 * other floor answering an alarm (\`alarmResponse.ts\`), and the same officer
 * going home once the ship is calm again. It walks to the lift's pad on its
 * floor, waits for the car (an officer's tag calls it either way), walks in,
 * rides, and walks out on the other floor, where it hunts the alarm's spot or
 * walks back to its round. The lift itself (\`stepLift\`) sees it as one of its
 * \`crew\`: it comes for it, waits for it to walk in, and never shuts on it.
 *
 * Its state reads as what it's doing: \`hunting\` on the way to an alarm,
 * \`returning\` on the way home.
 */

/** A floor's room as it stands, and whether its doors are open: where it walks. */
export interface FloorWalk {
  room: RealWorldRoom;
  doorsOpen: boolean;
}

/** Everything a ride needs this frame: the lift's plan, the car as it stands, and each floor to walk. */
export interface LiftRide {
  lift: LiftPlan;
  car: Lift;
  floors: Readonly<Record<Floor, FloorWalk>>;
}

/**
 * Off to the lift to ride to \`to\`: then hunting \`then\` there, or (null) home
 * to its round. Unchanged if there's no way to the lift's pad.
 */
export function startLiftTrip(
  lift: LiftPlan,
  { room, doorsOpen }: FloorWalk,
  guard: Guard,
  to: Floor,
  then: CellCenter | null
): Guard {
  const way = wayTo(room, guard.patrol, lift[guard.floor].pad, doorsOpen);
  if (!way) return guard;
  const task: LiftTrip = { kind: 'lift', leg: 'toLift', to, then: then && { x: then.x, z: then.z }, way };
  return {
    ...guard,
    state: then ? 'hunting' : 'returning',
    since: 0,
    lead: 'alarm',
    lookAt: null,
    search: null,
    way: [],
    task,
    woken: true
  };
}

/** On a ride in the lift, and where it's got to. */
export const liftTripOf = (guard: Guard): LiftTrip | null => (guard.task?.kind === 'lift' ? guard.task : null);

/** What it wants of the lift this frame, for \`stepLift\`; null if it's not riding. */
export function liftWants(guard: Guard): LiftUser | null {
  const trip = liftTripOf(guard);
  if (!trip) return null;
  const wants = { wait: 'lift', board: 'boarding', aboard: 'ride', riding: 'ride' } as const;
  const at = { x: guard.patrol.x, z: guard.patrol.z };
  return { floor: guard.floor, at, wants: wants[trip.leg as keyof typeof wants] ?? null };
}

/** Walking the ride's way, still able to see (the legs out in the open, not in the car). */
export const liftTripWalking = (guard: Guard) => {
  const leg = liftTripOf(guard)?.leg;
  return leg === 'toLift' || leg === 'wait' || leg === 'out';
};

/** Walk the next stretch of the trip's way; true in \`arrived\` once there's none left. */
function walkTrip(guard: Guard, trip: LiftTrip, route: Route, dt: number) {
  const [next, ...rest] = trip.way;
  if (!next) return { guard: { ...guard, patrol: { ...guard.patrol, moving: false } }, arrived: true };
  const pace = { speed: route.speed * HUNT.run, turnSpeed: route.turnSpeed * HUNT.run };
  const walked = walkToward(guard.patrol, next, pace, dt);
  const task: LiftTrip = walked ? trip : { ...trip, way: rest };
  return { guard: { ...guard, patrol: walked ?? guard.patrol, task }, arrived: false };
}

const onLeg = (guard: Guard, trip: LiftTrip, leg: LiftTrip['leg'], way: CellCenter[] = []): Guard => ({
  ...guard,
  task: { ...trip, leg, way }
});

/** Off the lift on the floor it rode to: hunting the alarm's spot, or back to its round. */
function arrive(ride: LiftRide, guard: Guard, trip: LiftTrip): Guard {
  const { room, doorsOpen } = ride.floors[guard.floor];
  const off: Guard = { ...guard, task: null, way: [] };
  if (trip.then) {
    const hunting = huntTo(room, off, trip.then, doorsOpen);
    // No way to the spot from the lift: it searches round where it stands.
    return hunting === off ? goBack(room, off, doorsOpen) : hunting;
  }
  return goBack(room, off, doorsOpen);
}

/** One leg of a ride, one frame: everything it needs. */
interface LegStep {
  ride: LiftRide;
  guard: Guard;
  trip: LiftTrip;
  route: Route;
  dt: number;
}

/** Walks the leg's way; at the end of it, `then`. */
const walkThen =
  (then: (walked: Guard, step: LegStep) => Guard) =>
  (step: LegStep): Guard => {
    const { guard: walked, arrived } = walkTrip(step.guard, step.trip, step.route, step.dt);
    return arrived ? then(walked, step) : walked;
  };

/** The car's doors stand open on its floor. */
const openHere = ({ ride: { car }, guard }: LegStep) => car.floor === guard.floor && car.doors === 'open';

const LEGS: Readonly<Record<LiftTrip['leg'], (step: LegStep) => Guard>> = {
  toLift: walkThen((walked, { trip }) => onLeg(walked, trip, 'wait')),
  wait: (step) => {
    const { ride, guard, trip } = step;
    const way = [ride.lift[guard.floor].doors, carMiddle(ride.lift, guard.floor)];
    return openHere(step) ? onLeg(guard, trip, 'board', way) : guard;
  },
  board: walkThen((walked, { trip }) => onLeg(walked, trip, 'aboard')),
  // Off with it inside: it's on the other floor, at the same spot in the car.
  aboard: ({ ride: { lift, car }, guard, trip }) => {
    if (car.doors !== 'moving' || car.floor === guard.floor) return guard;
    const at = rideTo(lift, guard.floor, car.floor, guard.patrol);
    return onLeg({ ...guard, floor: car.floor, patrol: { ...guard.patrol, ...at } }, trip, 'riding');
  },
  riding: (step) => {
    const { ride, guard, trip } = step;
    const { doors, pad } = ride.lift[guard.floor];
    return openHere(step) ? onLeg(guard, trip, 'out', [doors, pad]) : guard;
  },
  out: walkThen((walked, { ride, trip }) => arrive(ride, walked, trip))
};

/**
 * One frame of a ride, `ride.car` the lift as it stands this frame (stepped
 * first), `route` its round (for its pace). Each leg in turn: to the pad,
 * waiting for the car's doors, walking in to the middle of the car, in it until
 * it's off, riding until it opens on the other floor, walking out past the
 * pad; then `arrive`.
 */
export function stepLiftTrip(ride: LiftRide, guard: Guard, route: Route, dt: number): Guard {
  const trip = liftTripOf(guard);
  return trip ? LEGS[trip.leg]({ ride, guard, trip, route, dt }) : guard;
}

/** Where it stands riding: the middle of the car. */
function carMiddle(lift: LiftPlan, floor: Floor): CellCenter {
  const { car } = lift[floor];
  return { x: (car.x0 + car.x1) / 2, z: (car.z0 + car.z1) / 2 };
}
