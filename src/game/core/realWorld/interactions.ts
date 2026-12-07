import { aimMiss, type Point3, type View } from './aim';
import type { Floor } from './freightLift';
import {
  ARMOURY_DOOR,
  findCells,
  isSolidAt,
  LAB_ROOM,
  NEIGHBOURS,
  REAL_WORLD_CELL,
  type RealWorldRoom,
  type VentDuct
} from './labRoom';
import { floorGrateCentre, grateCentre } from './vent';

/**
 * What else the crosshair can rest on, besides loose things: the lab's vent
 * grate, the bolted grate over the corridor, the grate that drops into the
 * storeroom, locked doors, the storeroom's service door (it opens for the
 * drones), the armoury's locked door (#212), and the lift's call panels
 * (#232: on the deck, it wants a crew tag).
 */
export type Fixture =
  | 'grate'
  | 'peekGrate'
  | 'dropGrate'
  | 'door'
  | 'serviceDoor'
  | 'labDoor'
  | 'armoury'
  | 'callPanel';

/** The fixtures that pry off. */
export type Pryable = 'grate' | 'dropGrate';

/**
 * Which grates are already off (nothing left there to aim at), whether the
 * service door is open (a doorway now, not a door), whether a terminal has
 * opened the locked door (#188), and whether the release button has opened
 * the armoury's (#212; each shut unless it says), whether the drone on its
 * errand has opened the lab's door, and the floor where the lift's doors stand open (#232).
 */
export type Opened = Readonly<
  Record<Pryable | 'serviceDoor', boolean> & {
    lockedDoor?: boolean;
    armoury?: boolean;
    labDoor?: boolean;
    lift?: Floor | null;
  }
>;

interface Target {
  fixture: Fixture;
  centre: Point3;
  reach: number;
  /** How far the look ray may pass from the centre: about half the thing's size. */
  slack: number;
}

/** The middle of each of a wall cell's faces that look into a room, at height `y`. */
function wallFaces(room: RealWorldRoom, cell: { x: number; z: number }, y: number): Point3[] {
  return NEIGHBOURS.filter(
    ([dx, dz]) => !isSolidAt(room.walls, cell.x + dx * REAL_WORLD_CELL, cell.z + dz * REAL_WORLD_CELL)
  ).map(([dx, dz]) => ({ x: cell.x + (dx * REAL_WORLD_CELL) / 2, y, z: cell.z + (dz * REAL_WORLD_CELL) / 2 }));
}

const targetsByRoom = new WeakMap<RealWorldRoom, Target[]>();

/** The doors in the walls: one target on each face that looks into a room. */
function doorTargets(room: RealWorldRoom): Target[] {
  const walled: ReadonlyArray<[string, Fixture]> = [
    ['D', 'door'],
    // Upstairs the S door is the lab's (#232): staff and drones only, not the storeroom's drones-only door.
    ['S', room === LAB_ROOM ? 'labDoor' : 'serviceDoor'],
    [ARMOURY_DOOR, 'armoury']
  ];
  return walled.flatMap(([char, fixture]) =>
    findCells(room.walls, char).flatMap((cell) =>
      wallFaces(room, cell, 1.35).map((centre) => ({ fixture, centre, reach: 2.6, slack: 1.1 }))
    )
  );
}

/** The vent's grates: the one in the wall, and the ones in the duct's floor. */
function ventTargets(vent: VentDuct | undefined): Target[] {
  if (!vent) return [];
  const peek = floorGrateCentre(vent, 'g');
  const drop = floorGrateCentre(vent, 'o');
  return [
    { fixture: 'grate', centre: grateCentre(vent), reach: 2.4, slack: 0.75 },
    ...(peek ? [{ fixture: 'peekGrate' as const, centre: peek, reach: 2.2, slack: 0.7 }] : []),
    ...(drop ? [{ fixture: 'dropGrate' as const, centre: drop, reach: 2.2, slack: 0.7 }] : [])
  ];
}

function targetsOf(room: RealWorldRoom): Target[] {
  const cached = targetsByRoom.get(room);
  if (cached) return cached;
  const panels = room.furniture
    .filter(({ kind }) => kind === 'callPanel')
    .map((panel): Target => ({
      fixture: 'callPanel',
      centre: { x: panel.x, y: 1.3, z: panel.z },
      reach: 2.2,
      slack: 0.5
    }));
  const targets = [...doorTargets(room), ...panels, ...ventTargets(room.vent)];
  targetsByRoom.set(room, targets);
  return targets;
}

/** The grates that pry off, in the order they're met. */
export const PRYABLES = ['grate', 'dropGrate'] as const satisfies readonly Pryable[];

export const isPryable = (fixture: Fixture | null): fixture is Pryable =>
  fixture === 'grate' || fixture === 'dropGrate';

/** Whether `fixture` is open: nothing left there to aim at. */
function isOpen(fixture: Fixture, opened: Opened): boolean {
  if (fixture === 'serviceDoor') return opened.serviceDoor;
  if (fixture === 'labDoor') return !!opened.labDoor;
  if (isPryable(fixture)) return opened[fixture];
  return fixture === 'armoury' && !!opened.armoury;
}

/** The fixture under the crosshair and within reach, if any; grates already off and doors open don't count. */
export function aimedFixture(room: RealWorldRoom, view: View, opened: Opened): Fixture | null {
  let best: Fixture | null = null;
  let bestMiss = Infinity;
  for (const target of targetsOf(room)) {
    if (isOpen(target.fixture, opened)) continue;
    const aim = aimMiss(view, target.centre, target.reach);
    if (aim && aim.miss < target.slack && aim.miss < bestMiss) {
      best = target.fixture;
      bestMiss = aim.miss;
    }
  }
  return best;
}

/** How long holding on the grate takes to work it loose. */
export const PRY_SECONDS = 1.1;
/** Letting go: the grate springs back, faster than it gave. */
const PRY_SPRING_BACK = 2;

/** A grate: how far it has been worked loose (0..1), and whether it's off. */
export interface Pry {
  progress: number;
  open: boolean;
}

/**
 * One frame of prying (holding on the grate) or not. Once it's off, it stays
 * off. Anything else worked by holding (waking a drone) takes its own `seconds`.
 */
export function stepPry(pry: Pry, prying: boolean, dt: number, seconds = PRY_SECONDS): Pry {
  if (pry.open) return pry;
  const progress = prying ? Math.min(1, pry.progress + dt / seconds) : Math.max(0, pry.progress - dt * PRY_SPRING_BACK);
  return { progress, open: progress >= 1 };
}
