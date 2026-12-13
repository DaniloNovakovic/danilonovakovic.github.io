import {
  cellAt,
  distanceTo,
  finishAt,
  finishSpan,
  footprintsOf,
  isSolidAt,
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
  const footprints = footprintsOf(room);
  const ribs: WallRib[] = [];
  room.walls.forEach((row, zi) => {
    [...row].forEach((char, xi) => {
      const floor = char === '.';
      if (!floor && !DOOR_FLOORS.has(char)) return;
      const cell = { x: (xi + 0.5) * REAL_WORLD_CELL, z: (zi + 0.5) * REAL_WORLD_CELL };
      const ribbed = (xi + zi) % 3 === 0;
      for (const side of NEIGHBOURS) {
        const [dx, dz] = side;
        const wallX = cell.x + dx * REAL_WORLD_CELL;
        const wallZ = cell.z + dz * REAL_WORLD_CELL;
        if (!isSolidAt(room.walls, wallX, wallZ) || cellAt(room.walls, wallX, wallZ) !== '#') continue;
        // Only plain floor is done up: where its finish stops halfway along the wall, it ends at a rib.
        const span = floor && finishAt(room, cell.x, cell.z) ? finishSpan(room, cell.x, cell.z, side) : 0;
        if (!ribbed && !span) continue;
        const x = cell.x + dx * (REAL_WORLD_CELL / 2 - RIB_DEPTH / 2);
        const z = cell.z + dz * (REAL_WORLD_CELL / 2 - RIB_DEPTH / 2);
        // A rib would cut through a notice board or a rack set against the wall.
        if (floor && footprints.some((footprint) => distanceTo(footprint, x, z) < RIB_CLEARANCE)) continue;
        if (keepClear.some((used) => Math.hypot(used.x - x, used.z - z) < USED_CLEARANCE)) continue;
        ribs.push({ x, z, cell, side });
      }
    });
  });
  return ribs;
}

/** Whether (x, z) is inside `rib`. */
export function inRib({ x, z, side: [dx] }: WallRib, px: number, pz: number): boolean {
  const halfX = (dx ? RIB_DEPTH : RIB_WIDTH) / 2;
  const halfZ = (dx ? RIB_WIDTH : RIB_DEPTH) / 2;
  return Math.abs(px - x) <= halfX && Math.abs(pz - z) <= halfZ;
}
