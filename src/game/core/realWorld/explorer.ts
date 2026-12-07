import type { Point3 } from './aim';
import { rideTo, type Floor, type Lift, type LiftPlan } from './freightLift';
import type { Opened } from './interactions';
import { ARMOURY_DOOR, LAB_ROOM, unlocked, type RealWorldRoom } from './labRoom';
import { SHIP_DECK } from './shipDeck';
import { crawlAmount, eyeHeightFor, isOverDrop } from './vent';
import { stepWalker, type Walker, type WalkInput } from './walker';

/** Which room a room's vent drops into. */
const DROPS_INTO: ReadonlyMap<RealWorldRoom, RealWorldRoom> = new Map([[LAB_ROOM, SHIP_DECK]]);

/** Each floor's room: the ship deck, and the research floor round the lab (#232). */
const ROOM_OF: Readonly<Record<Floor, RealWorldRoom>> = { deck: SHIP_DECK, upper: LAB_ROOM };

/** Which floor `room` is. */
export const floorOf = (room: RealWorldRoom): Floor => (room === SHIP_DECK ? 'deck' : 'upper');

/** Dropping through a hatch: a short fall, no control. */
export const FALL_SECONDS = 0.5;

/**
 * Where Danilo is in the real world: which room (its walker is in that
 * room's own coordinates), how far down on hands and knees, and a fall in
 * progress after dropping through a hatch (from what eye height, how far).
 */
export interface Explorer {
  room: RealWorldRoom;
  walker: Walker;
  crawl: number;
  fall: { fromY: number; t: number } | null;
}

export function startExplorer(room: RealWorldRoom): Explorer {
  return { room, walker: { x: room.wake.x, z: room.wake.z, vx: 0, vz: 0 }, crawl: 0, fall: null };
}

const offsetOf = (room: RealWorldRoom) => room.offset ?? { x: 0, y: 0, z: 0 };

/** Danilo's eye in the world. */
export function eyeOf(explorer: Explorer): Point3 {
  const { room, walker, crawl, fall } = explorer;
  const offset = offsetOf(room);
  const standing = offset.y + eyeHeightFor(room.vent, crawl);
  const y = fall ? fall.fromY + (standing - fall.fromY) * fall.t * fall.t : standing;
  return { x: offset.x + walker.x, y, z: offset.z + walker.z };
}

/**
 * The doors of `room` that are open for walking through: a locked door a
 * terminal opened, the armoury's, the lift's while they stand open on this
 * floor (#232); and whether its service door (`S`) is: the storeroom's on
 * the deck, the lab's upstairs.
 */
function waysOf(room: RealWorldRoom, opened: Opened) {
  const doors =
    (opened.lockedDoor ? 'L' : '') + (opened.armoury ? ARMOURY_DOOR : '') + (opened.lift === floorOf(room) ? 'F' : '');
  const service = room === LAB_ROOM ? !!opened.labDoor : opened.serviceDoor;
  return { walls: doors ? unlocked(room, doors) : room, service };
}

/**
 * One frame: walk or crawl (with the vent grate off, the duct is open; with
 * a door open, it's a doorway), and over the opened drop grate, fall through into the room below, landing
 * under its hatch. A fall plays out before control comes back.
 */
export function stepExplorer(explorer: Explorer, input: WalkInput, dt: number, opened: Opened): Explorer {
  if (explorer.fall) {
    const t = Math.min(1, explorer.fall.t + dt / FALL_SECONDS);
    return { ...explorer, fall: t >= 1 ? null : { ...explorer.fall, t } };
  }
  const { room } = explorer;
  const { walls, service } = waysOf(room, opened);
  const walker = stepWalker(walls, explorer.walker, input, dt, { vent: opened.grate, doors: service });
  const moved = { ...explorer, walker, crawl: crawlAmount(room.vent, opened.grate, walker.x, walker.z) };
  const below = DROPS_INTO.get(room);
  if (below && isOverDrop(room.vent, opened.dropGrate, walker.x, walker.z)) {
    return { ...startExplorer(below), fall: { fromY: eyeOf(moved).y, t: 0 } };
  }
  return moved;
}

/**
 * Riding the lift (#232): once its doors have shut with Danilo in the car,
 * he's in the car on the floor it's going to, at the same spot in it. The
 * car's the same on both floors, and shut, so nothing shows the change.
 */
export function rideLift(explorer: Explorer, plan: LiftPlan, lift: Lift): Explorer {
  const from = floorOf(explorer.room);
  if (lift.doors !== 'moving' || !lift.riders.danilo || from === lift.floor) return explorer;
  const at = rideTo(plan, from, lift.floor, explorer.walker);
  return { ...explorer, room: ROOM_OF[lift.floor], walker: { ...at, vx: 0, vz: 0 }, crawl: 0 };
}

/** A view in world coordinates, moved into `room`'s own. */
export function toRoom<T extends Point3>(room: RealWorldRoom, point: T): T {
  const offset = offsetOf(room);
  return { ...point, x: point.x - offset.x, y: point.y - offset.y, z: point.z - offset.z };
}
