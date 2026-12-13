import {
  cellAt,
  distanceTo,
  finishAt,
  finishSpan,
  footprintsOf,
  isInside,
  NEIGHBOURS,
  REAL_WORLD_CELL,
  type CellCenter,
  type RealWorldRoom
} from './labRoom';

/**
 * The ribs up the walls (#271): some floor cells get one up the middle of
 * each plain wall face round them, so the ink has shapes to find, and a finish
 * that stops halfway along a wall ends at one. Standing out from the wall,
 * a rib is a pillar to whoever looks along it: none goes up in front of
 * furniture set against the wall, or of anything on the wall that's used
 * (`keepClear`: a terminal's screen, a panel; see `usablesOf`).
 */
export interface WallRib extends CellCenter {
  /** The floor cell it stands in (its centre), for building a room in parts. */
  cell: CellCenter;
  /** Which way from the cell's middle its wall is. */
  side: readonly [number, number];
}

/** How far a rib stands out from its wall. */
export const RIB_DEPTH = 0.3;
/** How wide a rib is along its wall. */
export const RIB_WIDTH = 0.4;
/** How close furniture can be to where a rib would go before the rib is left out. */
const RIB_CLEARANCE = 0.4;
/** How close something used on the wall can be (its middle; a terminal is 0.62 m across) before the rib is left out. */
const USED_CLEARANCE = 0.8;

/** The cells that are floor with a door across them: walled in like floor, no finish of their own. */
const DOOR_FLOORS = new Set(['A', 'S', 'L', 'F', 'P']);

/** Every rib in `room`, clear of its furniture and of everything in `keepClear` used on its walls. */
export function wallRibs(room: RealWorldRoom, keepClear: readonly CellCenter[] = []): WallRib[] {
  const ribs: WallRib[] = [];
  room.walls.forEach((row, zi) => {
    [...row].forEach((char, xi) => {
      if (char !== '.' && !DOOR_FLOORS.has(char)) return;
      const cell = { x: (xi + 0.5) * REAL_WORLD_CELL, z: (zi + 0.5) * REAL_WORLD_CELL };
      // The freight lift's car is lined by its own steel box (`liftCar`, #256): no ribs inside it.
      if (room.liftCar && isInside(room.liftCar, cell.x, cell.z)) return;
      for (const side of NEIGHBOURS) {
        const rib = ribAt(room, cell, side, (xi + zi) % 3 === 0, char === '.');
        if (rib && isClear(room, rib, char === '.', keepClear)) ribs.push(rib);
      }
    });
  });
  return ribs;
}

/**
 * The rib on the plain wall from `cell` towards `side`, if one goes there:
 * on a `ribbed` cell, or (plain `floor`, done up) where its finish stops
 * halfway along that wall.
 */
function ribAt(
  room: RealWorldRoom,
  cell: CellCenter,
  side: readonly [number, number],
  ribbed: boolean,
  floor: boolean
): WallRib | null {
  const [dx, dz] = side;
  const wallX = cell.x + dx * REAL_WORLD_CELL;
  const wallZ = cell.z + dz * REAL_WORLD_CELL;
  if (cellAt(room.walls, wallX, wallZ) !== '#') return null;
  const span = floor && finishAt(room, cell.x, cell.z) ? finishSpan(room, cell.x, cell.z, side) : 0;
  if (!ribbed && !span) return null;
  const out = REAL_WORLD_CELL / 2 - RIB_DEPTH / 2;
  return { x: cell.x + dx * out, z: cell.z + dz * out, cell, side };
}

/** Clear of furniture against the wall (a rib would cut through a notice board or a rack) and of what's used. */
function isClear(room: RealWorldRoom, { x, z }: WallRib, floor: boolean, keepClear: readonly CellCenter[]) {
  if (floor && footprintsOf(room).some((footprint) => distanceTo(footprint, x, z) < RIB_CLEARANCE)) return false;
  return !keepClear.some((used) => Math.hypot(used.x - x, used.z - z) < USED_CLEARANCE);
}

/** Whether (x, z) is inside `rib`. */
export function inRib({ x, z, side: [dx] }: WallRib, px: number, pz: number): boolean {
  const halfX = (dx ? RIB_DEPTH : RIB_WIDTH) / 2;
  const halfZ = (dx ? RIB_WIDTH : RIB_DEPTH) / 2;
  return Math.abs(px - x) <= halfX && Math.abs(pz - z) <= halfZ;
}
