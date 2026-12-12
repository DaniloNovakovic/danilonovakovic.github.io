import {
  autoDoorOpen,
  autoDoorsOf,
  distanceTo,
  footprintsOf,
  inAutoDoor,
  isSolidAt,
  NEIGHBOURS,
  type CellCenter,
  type RealWorldMap,
  type RealWorldRoom
} from './labRoom';
import type { Noise } from './throwables';

/**
 * Hearing things (#145): a can clattering down the corridor carries through
 * open doorways but not through walls, and an alien who hears it walks over
 * to look. The way there goes round the walls and the furniture, like anyone
 * would walk it.
 */

/** Through a wall, a sound carries this much of its reach (the walls are thin, the ship is quiet). */
const THROUGH_WALLS = 0.35;

/** Nothing `blocked` at any point between the two, stepping `step` at a time (the ends don't count). */
export function clearAlong(
  from: CellCenter,
  to: CellCenter,
  step: number,
  blocked: (x: number, z: number) => boolean
): boolean {
  const steps = Math.ceil(Math.hypot(to.x - from.x, to.z - from.z) / step);
  for (let i = 1; i < steps; i++) {
    if (blocked(from.x + ((to.x - from.x) * i) / steps, from.z + ((to.z - from.z) * i) / steps)) return false;
  }
  return true;
}

/** No wall in a straight line between the two (furniture doesn't count: you walk round it). */
export const clearLine = (map: RealWorldMap, from: CellCenter, to: CellCenter, doorsOpen: boolean) =>
  clearAlong(from, to, 0.25, (x, z) => isSolidAt(map, x, z, doorsOpen));

/** The walking grid: fine enough to thread between the furniture. */
const STEP = 0.5;
/** How much room an alien keeps from walls and furniture as it walks. */
const CLEARANCE = 0.4;

/** Whether (x, z) is somewhere to walk: not in or against a wall, and (`roundFurniture`) clear of the furniture. */
function standableNow(room: RealWorldRoom, x: number, z: number, doorsOpen: boolean, roundFurniture: boolean) {
  if (isSolidAt(room.walls, x, z, doorsOpen)) return false;
  for (const [dx, dz] of NEIGHBOURS) {
    if (isSolidAt(room.walls, x + dx * CLEARANCE, z + dz * CLEARANCE, doorsOpen)) return false;
  }
  return !roundFurniture || footprintsOf(room).every((footprint) => distanceTo(footprint, x, z) >= CLEARANCE);
}

const standableByRoom = new WeakMap<RealWorldRoom, Map<string, boolean>>();
/** `standableNow`, remembered per room on a quarter-metre grid (the room never moves). */
function standable(room: RealWorldRoom, x: number, z: number, doorsOpen: boolean, roundFurniture: boolean) {
  let known = standableByRoom.get(room);
  if (!known) standableByRoom.set(room, (known = new Map()));
  const qx = Math.round(x * 4) / 4;
  const qz = Math.round(z * 4) / 4;
  const key = `${+doorsOpen}${+roundFurniture}${qx},${qz}`;
  let answer = known.get(key);
  if (answer === undefined) known.set(key, (answer = standableNow(room, qx, qz, doorsOpen, roundFurniture)));
  return answer;
}

/** A straight walk from one to the other keeps clear of walls and (`roundFurniture`) furniture. */
const walkable = (room: RealWorldRoom, from: CellCenter, to: CellCenter, doorsOpen: boolean, roundFurniture: boolean) =>
  clearAlong(from, to, STEP / 2, (x, z) => !standable(room, x, z, doorsOpen, roundFurniture));

/** Close to where it sets off or where it's headed, anything goes: an alien at a desk can always get up from it. */
const ENDS_FREE = 1;

type Node = readonly [number, number];
const nodeOf = (point: CellCenter): Node => [Math.round(point.x / STEP), Math.round(point.z / STEP)];
const pointOf = ([nx, nz]: Node): CellCenter => ({ x: nx * STEP, z: nz * STEP });

/** Walk back from `goal` to the start along `cameFrom`, as points from the start. */
function pathBack(cameFrom: Map<string, Node | null>, goal: Node): CellCenter[] {
  const points: CellCenter[] = [];
  for (let at: Node | null = goal; at; at = cameFrom.get(`${at[0]},${at[1]}`) ?? null) points.unshift(pointOf(at));
  return points;
}

/** Grid points from `from`'s to `to`'s by the fewest steps over open floor; null if there's no way. */
function stepsBetween(
  room: RealWorldRoom,
  from: CellCenter,
  to: CellCenter,
  doorsOpen: boolean,
  roundFurniture: boolean
) {
  const start = nodeOf(from);
  const goal = nodeOf(to);
  const goalKey = `${goal[0]},${goal[1]}`;
  const cameFrom = new Map<string, Node | null>([[`${start[0]},${start[1]}`, null]]);
  const queue: Node[] = [start];
  for (let head = 0; head < queue.length && !cameFrom.has(goalKey); head++) {
    const [nx, nz] = queue[head];
    for (const [dx, dz] of NEIGHBOURS) {
      const next = [nx + dx, nz + dz] as const;
      const key = `${next[0]},${next[1]}`;
      if (cameFrom.has(key)) continue;
      const { x, z } = pointOf(next);
      const nearEnds = Math.min(Math.hypot(x - from.x, z - from.z), Math.hypot(x - to.x, z - to.z)) <= ENDS_FREE;
      if (isSolidAt(room.walls, x, z, doorsOpen)) continue;
      if (!nearEnds && !standable(room, x, z, doorsOpen, roundFurniture)) continue;
      cameFrom.set(key, [nx, nz]);
      queue.push(next);
    }
  }
  return cameFrom.has(goalKey) ? pathBack(cameFrom, goal) : null;
}

/** The fewest straight walks along `points` from `from`, each as far as it can go before something's in the way. */
function cutCorners(points: CellCenter[], from: CellCenter, clear: (a: CellCenter, b: CellCenter) => boolean) {
  const way: CellCenter[] = [];
  let at = from;
  let i = 0;
  while (i < points.length) {
    let next = i;
    while (next + 1 < points.length && clear(at, points[next + 1])) next += 1;
    way.push(points[next]);
    at = points[next];
    i = next + 1;
  }
  return way;
}

/**
 * The way from `from` to `to` round the walls and the furniture: the points
 * to walk to in turn, ending at `to`, with every corner that can be cut cut.
 * If furniture hems the walker in, the way ignores it rather than not going.
 * Null if there's no way past the walls.
 */
export function wayTo(room: RealWorldRoom, from: CellCenter, to: CellCenter, doorsOpen: boolean): CellCenter[] | null {
  for (const roundFurniture of [true, false]) {
    const steps = stepsBetween(room, from, to, doorsOpen, roundFurniture);
    if (!steps) continue;
    const points = [...steps.slice(1, -1), to];
    return cutCorners(points, from, (a, b) => walkable(room, a, b, doorsOpen, roundFurniture));
  }
  return null;
}

/**
 * The floor someone at `from` could walk to within `reach` metres of walking,
 * round the walls and the furniture and through open doorways: walking-grid
 * points, nearest first (`from`'s own first). What a search looks round for
 * places to hide (#267): the room, and the rooms next door if they're close.
 */
export function floorAround(room: RealWorldRoom, from: CellCenter, reach: number, doorsOpen: boolean): CellCenter[] {
  const start = nodeOf(from);
  const most = Math.floor(reach / STEP);
  const depth = new Map<string, number>([[`${start[0]},${start[1]}`, 0]]);
  const queue: Node[] = [start];
  for (let head = 0; head < queue.length; head++) {
    const [nx, nz] = queue[head];
    const steps = depth.get(`${nx},${nz}`)!;
    if (steps >= most) continue;
    for (const [dx, dz] of NEIGHBOURS) {
      const next = [nx + dx, nz + dz] as const;
      const key = `${next[0]},${next[1]}`;
      if (depth.has(key)) continue;
      const { x, z } = pointOf(next);
      if (!standable(room, x, z, doorsOpen, true)) continue;
      depth.set(key, steps + 1);
      queue.push(next);
    }
  }
  return queue.map(pointOf);
}

/**
 * Whether someone at `ear` hears `noise`: in its reach in the open, less of it
 * through walls and shut sliding doors (a sliding door is open only while the
 * ear or the noise is up at it, as for a look).
 */
export function hears(map: RealWorldMap, ear: CellCenter, noise: Noise, doorsOpen: boolean): boolean {
  const distance = Math.hypot(noise.x - ear.x, noise.z - ear.z);
  if (distance > noise.reach) return false;
  if (distance <= noise.reach * THROUGH_WALLS) return true;
  const shut = autoDoorsOf(map).filter((door) => !autoDoorOpen(door, [ear, noise]));
  return clearAlong(
    ear,
    noise,
    0.25,
    (x, z) => isSolidAt(map, x, z, doorsOpen) || shut.some((door) => inAutoDoor(door, x, z))
  );
}
