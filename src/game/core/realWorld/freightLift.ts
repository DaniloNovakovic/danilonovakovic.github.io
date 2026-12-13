import type { Point3 } from './aim';
import type { Roller } from './droneTraffic';
import { isInside, REAL_WORLD_CELL, REAL_WORLD_PLAYER_RADIUS, type Area, type CellCenter } from './labRoom';
import { startPatrol, stepPatrol, type Patrol, type Post, type Route } from './patrol';

/**
 * The freight lift (#232): between the deck's lift lobby and the research
 * floor's landing, one car with a door on each floor (`F`). Going up needs a
 * tag: the second cleaning drone's, on its errand to sweep up the glass from
 * Danilo's pod. Coming down, the landing's call panel takes anyone.
 *
 * The car is a room on each floor, the same size on both: whoever is inside
 * when the doors shut rides, and gets off at the same spot in the car on the
 * other floor.
 */

/** The ship deck (where the lab's vent drops), or the research floor round the lab. */
export type Floor = 'deck' | 'upper';

const otherFloor = (floor: Floor): Floor => (floor === 'deck' ? 'upper' : 'deck');

/** The lift on one floor, in that floor's own coordinates. */
export interface LiftStop {
  /** The car's floor: whoever is inside rides. */
  car: Area;
  /** The middle of the doors' cell (`F`). */
  doors: CellCenter;
  /** The drone pad in front of the doors, where a drone waits for the lift. */
  pad: CellCenter;
  /** Where a drone stands in the car, riding. */
  park: CellCenter;
}

export interface LiftPlan {
  deck: LiftStop;
  upper: LiftStop;
  /** The landing's call panel: held, it brings the lift and takes Danilo down. */
  panel: Point3;
  /** The checkpoint that riding down to the lobby sets. */
  checkpoint: string;
}

/** The second drone's errand upstairs: its ways, in each floor's own coordinates. */
export interface ErrandPlan {
  /** On the deck: on from outside the storeroom's door to the lobby's pad. */
  toLift: readonly Post[];
  /** Upstairs: from the landing's pad, along the corridor and through the gowning room, to the smashed pod. */
  toLab: readonly Post[];
  /** In the lab: sweeping up the glass round the pod, there and back. */
  sweep: readonly Post[];
  sweepSeconds: number;
  /**
   * Its upstairs charger in the goods-in bay (#257): done sweeping, it parks on
   * it (the post's `wait`) before heading back to the pad and down.
   */
  charger: Post;
  /** The lab's door: it opens for a drone this close, and stays open. */
  labDoor: CellCenter;
}

/**
 * The car's doors: `shut` and still; `open` where it is; `closing`, sliding
 * shut (for a trip when `going`); `moving`, on its way to `floor`.
 */
export type LiftDoors = 'shut' | 'open' | 'closing' | 'moving';

export interface Lift {
  /** Where the car is; on the move, where it's going. */
  floor: Floor;
  doors: LiftDoors;
  /** Seconds in this state. */
  t: number;
  /** Closing for a trip, not just shutting with nobody in it. */
  going: boolean;
  /** Called from the landing's panel: it comes up, and takes Danilo down once he's in. */
  called: boolean;
  /** Who's riding, set as the doors shut for a trip. */
  riders: { danilo: boolean; drone: boolean };
}

/** Where someone is: which floor, and where on it. */
export interface Spot {
  floor: Floor;
  at: CellCenter;
}

/** The lift's sliding doors, shutting or opening. */
const LIFT_DOOR_SECONDS = 1.2;
/** Open at least this long before it leaves. */
const DWELL = 1.5;
/** Open this long with nobody in it and nobody waiting, it shuts. */
const IDLE = 4;
/** The ride itself. */
export const LIFT_RIDE_SECONDS = 3;
/** A drone on the pad waits this long with the doors open before it rolls in. */
const PAD_WAIT = 3;
/** A drone opens the lab's door from this close. */
const LAB_DOOR_REACH = 1.6;
const DRONE_SPEED = 0.9;
const NOBODY = { danilo: false, drone: false } as const;

/** At the start: down at the deck, shut, its doors' lamp red. */
export const startLift = (): Lift => ({
  floor: 'deck',
  doors: 'shut',
  t: 0,
  going: false,
  called: false,
  riders: NOBODY
});

/** The floor where the lift's doors stand open (or are only now sliding shut), if any: a doorway there. */
export const liftOpenAt = (lift: Lift): Floor | null =>
  lift.doors === 'open' || lift.doors === 'closing' ? lift.floor : null;

/**
 * Whether the lift's doors on `floor` show open: only once it's `open` there.
 * Sliding shut for a trip (`closing`), they show shutting, so they're shut
 * before it leaves (#256), though it's still a doorway for whoever steps in it.
 */
export const liftShownOpen = (lift: Lift, floor: Floor) => lift.floor === floor && lift.doors === 'open';

/** A doorway in the car's wall, in the car's own metres (from its x0, z0 corner): its middle, and which way is out. */
export interface CarOpening {
  x: number;
  z: number;
  /** Out of the car through it, a cell's step: (-1, 0) is out west. */
  out: readonly [number, number];
}

/** Where `doors` (the middle of the doors' cell, just outside the car) meet `car`'s wall. */
function openingOf(car: Area, doors: CellCenter): CarOpening {
  const along = { x: doors.x - car.x0, z: doors.z - car.z0 };
  if (doors.x < car.x0) return { x: 0, z: along.z, out: [-1, 0] };
  if (doors.x > car.x1) return { x: car.x1 - car.x0, z: along.z, out: [1, 0] };
  if (doors.z < car.z0) return { x: along.x, z: 0, out: [0, -1] };
  return { x: along.x, z: car.z1 - car.z0, out: [0, 1] };
}

/**
 * The car's doorways (#256), one for each floor's doors: the same car on both
 * floors, so both are in its walls on both, each floor's open only there. The
 * deck's doors are in the car's west end and the landing's in its south side:
 * a car with only its own floor's doorway would swap a wall for doors as it
 * rides, and a wall would pop in.
 */
export function carOpenings(plan: LiftPlan): Readonly<Record<Floor, CarOpening>> {
  return { deck: openingOf(plan.deck.car, plan.deck.doors), upper: openingOf(plan.upper.car, plan.upper.doors) };
}

/** What the floor indicator over the doors shows: a floor, and on the way, which way it's going. */
export interface LiftIndicator {
  floor: Floor;
  going: 'up' | 'down' | null;
}

/** The deck is below the research floor: the indicator changes floor halfway through the ride. */
export function liftIndicator(lift: Lift): LiftIndicator {
  if (lift.doors !== 'moving') return { floor: lift.floor, going: null };
  const past = lift.t >= LIFT_RIDE_SECONDS / 2;
  return { floor: past ? lift.floor : otherFloor(lift.floor), going: lift.floor === 'upper' ? 'up' : 'down' };
}

/** Whether `spot` is in the car, on the car's floor. */
const inCar = (plan: LiftPlan, lift: Lift, spot: Spot | null) =>
  !!spot && spot.floor === lift.floor && isInside(plan[spot.floor].car, spot.at.x, spot.at.z);

/** Whether `spot` is in the lift's doorway on its floor, even a little: nobody shuts the doors on anyone. */
const inDoorway = (plan: LiftPlan, lift: Lift, spot: Spot | null) => {
  if (!spot || spot.floor !== lift.floor) return false;
  const { doors } = plan[lift.floor];
  const reach = REAL_WORLD_CELL / 2 + REAL_WORLD_PLAYER_RADIUS;
  return Math.abs(spot.at.x - doors.x) < reach && Math.abs(spot.at.z - doors.z) < reach;
};

/** The same spot in the car on the other floor: the car is the same on both. */
export function rideTo(plan: LiftPlan, from: Floor, to: Floor, at: CellCenter): CellCenter {
  const [a, b] = [plan[from].car, plan[to].car];
  return { x: at.x - a.x0 + b.x0, z: at.z - a.z0 + b.z0 };
}

/** What someone wants of the lift: waiting for it, walking (or rolling) in, or in it to ride; null: nothing. */
export type LiftWant = 'lift' | 'boarding' | 'ride' | null;

/** Someone who uses the lift: where they are, and what they want of it. */
export type LiftUser = Spot & { wants: LiftWant };

/** Who the lift has to think about this frame. */
export interface LiftUsers {
  /** Danilo, wherever he is (null: falling, say). */
  danilo: Spot | null;
  /** The second drone, if it's out: where it is, and what it wants of the lift. */
  drone: LiftUser | null;
  /** Crew riding it (#269): an officer answering an alarm on the other floor, or coming home after. */
  crew?: readonly LiftUser[];
}

/** Whether the lift is at `floor` and was called from the landing's panel. */
const calledAt = (lift: Lift, floor: Floor) => lift.floor === floor && lift.called;

/** What the drone wants of the lift on the lift's floor, and whether it's waiting for it on the other. */
function droneWants(lift: Lift, drone: LiftUsers['drone']) {
  if (!drone) return { here: null, there: false };
  if (drone.floor === lift.floor) return { here: drone.wants, there: false };
  return { here: null, there: drone.wants === 'lift' };
}

/** What the crew want of the lift: someone waiting or walking in here, waiting on the other floor, in it to ride. */
function crewWants(plan: LiftPlan, lift: Lift, crew: readonly LiftUser[]) {
  const here = crew.filter((each) => each.floor === lift.floor);
  return {
    here: here.some(({ wants }) => wants === 'lift' || wants === 'boarding'),
    boarding: here.some(({ wants }) => wants === 'boarding'),
    there: crew.some((each) => each.floor !== lift.floor && each.wants === 'lift'),
    riding: here.some((each) => each.wants === 'ride' && inCar(plan, lift, each)),
    inCar: here.some((each) => inCar(plan, lift, each)),
    inDoorway: here.some((each) => inDoorway(plan, lift, each))
  };
}

/** What the lift makes of this frame, `t` its seconds in this state by the end of it. */
interface Sensed {
  t: number;
  droneHere: LiftWant;
  daniloIn: boolean;
  droneIn: boolean;
  /** Crew in the car to ride (#269), none still walking in. */
  crewReady: boolean;
  /** Crew in the car at all. */
  crewIn: boolean;
  /** Crew still walking in: it waits for them. */
  crewBoarding: boolean;
  /** Someone on its floor wants it open: a drone on the pad or boarding, or a call upstairs. */
  wantedHere: boolean;
  /** Someone on the other floor wants it: a drone on the pad, or a call with the car down at the deck. */
  wantedThere: boolean;
  /** Someone in the doorway. */
  blocked: boolean;
}

function sense(plan: LiftPlan, lift: Lift, { danilo, drone, crew = [] }: LiftUsers, dt: number): Sensed {
  const wants = droneWants(lift, drone);
  const crewing = crewWants(plan, lift, crew);
  return {
    t: lift.t + dt,
    droneHere: wants.here,
    daniloIn: inCar(plan, lift, danilo),
    droneIn: inCar(plan, lift, drone),
    crewReady: crewing.riding && !crewing.boarding,
    crewIn: crewing.inCar,
    crewBoarding: crewing.boarding,
    wantedHere: wants.here === 'lift' || wants.here === 'boarding' || crewing.here || calledAt(lift, 'upper'),
    wantedThere: wants.there || crewing.there || calledAt(lift, 'deck'),
    blocked: inDoorway(plan, lift, danilo) || inDoorway(plan, lift, drone) || crewing.inDoorway
  };
}

/** On its way: there, it opens, and down at the deck the call's answered. */
const ride = (lift: Lift, s: Sensed): Lift =>
  s.t < LIFT_RIDE_SECONDS
    ? { ...lift, t: s.t }
    : { ...lift, doors: 'open', t: 0, called: calledAt(lift, 'upper'), riders: NOBODY };

/** Shut: it opens for whoever wants it here, or goes empty to whoever wants it on the other floor. */
function shut(lift: Lift, s: Sensed): Lift {
  if (s.wantedHere) return { ...lift, doors: 'open', t: 0 };
  if (s.wantedThere) return { ...lift, doors: 'moving', floor: otherFloor(lift.floor), t: 0 };
  return { ...lift, t: s.t };
}

/** Time to go: a drone rolled in to ride, crew in to ride, Danilo in after a call upstairs, or wanted on the other floor. */
const tripReady = (lift: Lift, s: Sensed) =>
  (s.droneHere === 'ride' && s.droneIn) ||
  s.crewReady ||
  (calledAt(lift, 'upper') && s.daniloIn) ||
  (s.wantedThere && s.droneHere !== 'boarding' && !s.crewBoarding);

/** Nobody in it, nobody waiting, open long enough. */
const idle = (s: Sensed) => !s.wantedHere && !s.daniloIn && !s.droneIn && !s.crewIn && s.t >= IDLE;

/** Open: it shuts for a trip, or when idle; never on anyone in the doorway, and not before it's dwelt. */
function open(lift: Lift, s: Sensed): Lift {
  if (s.blocked || s.t < DWELL) return { ...lift, t: s.t };
  if (tripReady(lift, s)) return { ...lift, doors: 'closing', t: 0, going: true };
  if (idle(s)) return { ...lift, doors: 'closing', t: 0, going: false };
  return { ...lift, t: s.t };
}

/** Sliding shut: back open for anyone in the doorway; shut, it leaves with whoever's inside if it's a trip. */
function closing(lift: Lift, s: Sensed): Lift {
  if (s.blocked) return { ...lift, doors: 'open', t: 0, going: false };
  if (s.t < LIFT_DOOR_SECONDS) return { ...lift, t: s.t };
  if (!lift.going) return { ...lift, doors: 'shut', t: 0 };
  const riders = { danilo: s.daniloIn, drone: s.droneIn };
  return { ...lift, doors: 'moving', floor: otherFloor(lift.floor), t: 0, going: false, riders };
}

const DOOR_STEPS: Readonly<Record<LiftDoors, (lift: Lift, s: Sensed) => Lift>> = {
  moving: ride,
  shut,
  open,
  closing
};

/**
 * One frame of the lift. Shut, it opens for a drone waiting on its floor's pad
 * (or, upstairs, for a call from the panel), or goes empty to wherever one is
 * waiting. Open, it leaves once a drone has rolled in to ride, or (upstairs,
 * called) once Danilo's in; with nobody in it and nobody waiting, it shuts.
 * The doors never shut on anyone in the doorway. Whoever's in the car when
 * they've shut rides.
 */
export function stepLift(plan: LiftPlan, lift: Lift, users: LiftUsers, dt: number): Lift {
  return DOOR_STEPS[lift.doors](lift, sense(plan, lift, users, dt));
}

/** Whether the lift has just arrived at `floor` with Danilo in it: `before` on the way, `after` open there. */
export const arrivedWithDanilo = (before: Lift, after: Lift, floor: Floor) =>
  before.doors === 'moving' && before.riders.danilo && after.doors === 'open' && after.floor === floor;

/**
 * The second drone's errand: rolling `out` to the lift, waiting on the pad
 * (`wait`), rolling in (`board`), in the car (`aboard`, then `riding` once
 * it's off), upstairs `toLab`, sweeping (`sweep`), `back` to the pad (a rest on its
 * upstairs charger on the way, #257), and down
 * again, `home` to its dock.
 */
export type ErrandLeg = 'out' | 'wait' | 'board' | 'aboard' | 'riding' | 'toLab' | 'sweep' | 'back' | 'home';

export interface Errand extends Roller {
  dock: number;
  floor: Floor;
  leg: ErrandLeg;
  route: Route;
  patrol: Patrol;
  /** Seconds sweeping, or waiting on the pad with the doors open. */
  t: number;
  /** Its way on the deck, from its dock to the lobby's pad: back home, the other way. */
  way: readonly Post[];
}

const routeOf = (posts: readonly Post[], mode: Route['mode'] = 'once'): Route => ({
  mode,
  speed: DRONE_SPEED,
  turnSpeed: 2.4,
  posts
});

/** On along `posts` from where it stands. */
const onFrom = (patrol: Patrol, posts: readonly Post[], mode: Route['mode'] = 'once') => ({
  route: routeOf(posts, mode),
  patrol: { ...patrol, target: 0, direction: 1 as const, waited: 0, moving: false, done: false }
});

/** `posts` the other way round, without their waits: back the way it came. */
const backAlong = (posts: readonly Post[]): Post[] => [...posts].reverse().map(({ x, z }) => ({ x, z }));

/** Back home along `way`, settling on its dock facing out, as it was. */
const homeAlong = (way: readonly Post[]): Post[] => {
  const posts = backAlong(way);
  posts[posts.length - 1] = { ...posts[posts.length - 1], look: way[0].look ?? 0 };
  return posts;
};

/** Woken on `dock`: off along `way` (out of the storeroom to the lobby's pad). */
export function startErrand(dock: number, way: readonly Post[]): Errand {
  const route = routeOf(way);
  return { dock, floor: 'deck', leg: 'out', route, patrol: startPatrol(route), t: 0, way, givingWay: null };
}

/** What the drone wants of the lift this frame. */
export function errandWants(errand: Errand): LiftUsers['drone'] {
  const at = { x: errand.patrol.x, z: errand.patrol.z };
  const wants = { wait: 'lift', board: 'boarding', aboard: 'ride', riding: 'ride' } as const;
  return { floor: errand.floor, at, wants: wants[errand.leg as keyof typeof wants] ?? null };
}

/** Whether the drone is at the lab's door on its way in: it opens. */
export const atLabDoor = (plan: ErrandPlan, errand: Errand) =>
  errand.floor === 'upper' &&
  errand.leg === 'toLab' &&
  Math.hypot(errand.patrol.x - plan.labDoor.x, errand.patrol.z - plan.labDoor.z) <= LAB_DOOR_REACH;

/** One frame of the errand: everything a leg needs. */
interface ErrandStep {
  lift: LiftPlan;
  plan: ErrandPlan;
  errand: Errand;
  car: Lift;
  dt: number;
}

/** Rolls on along its route; at the end of it, `then`. */
const rollThen =
  (then: (errand: Errand, step: ErrandStep) => Errand | null) =>
  (step: ErrandStep): Errand | null => {
    const errand = { ...step.errand, patrol: stepPatrol(step.errand.route, step.errand.patrol, step.dt) };
    return errand.patrol.done ? then(errand, step) : errand;
  };

/** On the pad: once the doors have stood open a moment, it rolls in. */
function waitOnPad({ lift, errand, car, dt }: ErrandStep): Errand {
  const open = car.floor === errand.floor && car.doors === 'open';
  const t = open ? errand.t + dt : 0;
  if (t < PAD_WAIT) return { ...errand, t };
  const stop = lift[errand.floor];
  return { ...errand, leg: 'board', t: 0, ...onFrom(errand.patrol, [stop.doors, stop.park]) };
}

/** In the car: once it's off with the drone in it, the drone's on the other floor. */
function aboard({ lift, errand, car }: ErrandStep): Errand {
  if (car.doors !== 'moving' || !car.riders.drone || car.floor === errand.floor) return errand;
  const at = rideTo(lift, errand.floor, car.floor, errand.patrol);
  return { ...errand, leg: 'riding', floor: car.floor, patrol: { ...errand.patrol, ...at } };
}

/** Riding: the doors open, and it rolls out: upstairs to the lab, down at the deck home. */
function riding({ lift, plan, errand, car }: ErrandStep): Errand {
  if (car.doors !== 'open' || car.floor !== errand.floor) return errand;
  const up = errand.floor === 'upper';
  const out = [lift[errand.floor].doors, ...(up ? plan.toLab : homeAlong(errand.way))];
  return { ...errand, leg: up ? 'toLab' : 'home', ...onFrom(errand.patrol, out) };
}

/** Back the way it came, by way of its charger (#257): a rest on it, then on to the pad. */
function backByCharger(plan: ErrandPlan): Post[] {
  const way = backAlong(plan.toLab);
  return [...way.slice(0, -1), plan.charger, way[way.length - 1]];
}

/** Sweeping the glass round the pod; done, back the way it came, resting on its charger on the way. */
function sweep({ plan, errand, dt }: ErrandStep): Errand {
  const t = errand.t + dt;
  if (t >= plan.sweepSeconds) return { ...errand, leg: 'back', t: 0, ...onFrom(errand.patrol, backByCharger(plan)) };
  return { ...errand, t, patrol: stepPatrol(errand.route, errand.patrol, dt) };
}

const toPad = rollThen((errand) => ({ ...errand, leg: 'wait', t: 0 }));

const LEGS: Readonly<Record<ErrandLeg, (step: ErrandStep) => Errand | null>> = {
  out: toPad,
  wait: waitOnPad,
  board: rollThen((errand) => ({ ...errand, leg: 'aboard' })),
  aboard,
  riding,
  toLab: rollThen((errand, { plan }) => ({
    ...errand,
    leg: 'sweep',
    t: 0,
    ...onFrom(errand.patrol, plan.sweep, 'pingPong')
  })),
  sweep,
  back: toPad,
  home: rollThen(() => null)
};

/**
 * One frame of the errand, `car` the lift as it stands this frame (stepped first).
 * Null once it's back on its dock: asleep, and it can be woken again.
 */
export function stepErrand(lift: LiftPlan, plan: ErrandPlan, errand: Errand, car: Lift, dt: number): Errand | null {
  return LEGS[errand.leg]({ lift, plan, errand, car, dt });
}
