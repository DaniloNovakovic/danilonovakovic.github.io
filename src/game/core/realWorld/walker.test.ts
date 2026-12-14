import { describe, expect, it } from 'vitest';
import {
  cellAt,
  distanceTo,
  findCells,
  footprintOf,
  footprintsOf,
  furnitureOf,
  isSolidAt,
  LAB_AREA,
  PANE_HALF,
  LAB_ROOM,
  REAL_WORLD_CELL,
  REAL_WORLD_PLAYER_RADIUS,
  REAL_WORLD_WALK_SPEED
} from './labRoom';
import { REAL_WORLD_CROUCH_SPEED, stepWalker, type Walker, type WalkInput } from './walker';

function walk(from: Walker, input: WalkInput, seconds: number): Walker {
  let walker = from;
  for (let t = 0; t < seconds; t += 1 / 60) walker = stepWalker(LAB_ROOM, walker, input, 1 / 60);
  return walker;
}

const start = (): Walker => ({ x: LAB_ROOM.wake.x, z: LAB_ROOM.wake.z, vx: 0, vz: 0 });
const NORTH = 0;
const WEST = Math.PI / 2;
const EAST = -Math.PI / 2;
const SOUTH_EAST = (-3 * Math.PI) / 4;
const walls = LAB_ROOM.walls;

describe('the lab room', () => {
  it("has Danilo's pod, people still plugged in, a vent and a door that opens only for the drones", () => {
    const kinds = LAB_ROOM.furniture.map((piece) => piece.kind);
    expect(kinds.filter((kind) => kind === 'myPod')).toHaveLength(1);
    expect(kinds.filter((kind) => kind === 'sleeperPod').length).toBeGreaterThanOrEqual(2);
    expect(findCells(walls, 'V')).toHaveLength(1);
    const doors = findCells(walls, 'S');
    expect(doors).toHaveLength(1);
    // In the lab's own south wall: the lab is one room of the research floor (#232).
    expect(doors[0].z).toBe(LAB_AREA.z1 - REAL_WORLD_CELL / 2);
  });

  it('treats walls, the vent, the door and anything off the map as solid', () => {
    const [vent] = findCells(walls, 'V');
    const [door] = findCells(walls, 'S');
    expect(isSolidAt(walls, vent.x, vent.z)).toBe(true);
    expect(isSolidAt(walls, door.x, door.z)).toBe(true);
    expect(isSolidAt(walls, door.x, door.z, true)).toBe(false);
    expect(isSolidAt(walls, -1, -1)).toBe(true);
    expect(cellAt(walls, 999, 999)).toBe('#');
  });

  it('keeps every piece of furniture on the floor, clear of the walls', () => {
    for (const footprint of footprintsOf(LAB_ROOM)) {
      const reach =
        'radius' in footprint
          ? { x: footprint.radius, z: footprint.radius }
          : {
              x: footprint.halfX,
              z: footprint.halfZ
            };
      for (const [sx, sz] of [
        [-1, -1],
        [1, -1],
        [-1, 1],
        [1, 1]
      ])
        expect(isSolidAt(walls, footprint.x + sx * (reach.x - 0.01), footprint.z + sz * (reach.z - 0.01))).toBe(false);
    }
  });

  it('wakes Danilo standing free, with a clear way to the door and the vent', () => {
    const blocked = (x: number, z: number) =>
      footprintsOf(LAB_ROOM).some((footprint) => distanceTo(footprint, x, z) < REAL_WORLD_PLAYER_RADIUS);
    expect(blocked(LAB_ROOM.wake.x, LAB_ROOM.wake.z)).toBe(false);
    // The lab's own door, into the gowning room (#232).
    const [door] = findCells(walls, 'S');
    const [vent] = findCells(walls, 'V');
    expect(blocked(door.x, door.z - REAL_WORLD_CELL / 2 - 0.6)).toBe(false);
    expect(blocked(vent.x - REAL_WORLD_CELL / 2 - 0.6, vent.z)).toBe(false);
  });

  it('lets Danilo walk from the corridor in to everything the research rooms show (#233)', () => {
    const STEP = 0.25;
    const radius = REAL_WORLD_PLAYER_RADIUS;
    const footprints = footprintsOf(LAB_ROOM);
    const free = (x: number, z: number) =>
      [0, 1, 2, 3, 4, 5, 6, 7].every((k) => {
        const a = (k * Math.PI) / 4;
        return !isSolidAt(walls, x + Math.cos(a) * radius, z + Math.sin(a) * radius);
      }) && footprints.every((footprint) => distanceTo(footprint, x, z) >= radius);
    // Only the corridor (row 7) and the rooms below it.
    const top = 7 * REAL_WORLD_CELL;
    const key = (i: number, j: number) => `${i},${j}`;
    const toGrid = (x: number, z: number) => [Math.round(x / STEP), Math.round((z - top) / STEP)] as const;
    const start = toGrid(30, top + REAL_WORLD_CELL / 2);
    const seen = new Set([key(...start)]);
    const queue = [start];
    while (queue.length) {
      const [i, j] = queue.shift()!;
      for (const [di, dj] of [
        [1, 0],
        [-1, 0],
        [0, 1],
        [0, -1]
      ]) {
        const [ni, nj] = [i + di, j + dj];
        if (nj < 0 || seen.has(key(ni, nj)) || !free(ni * STEP, top + nj * STEP)) continue;
        seen.add(key(ni, nj));
        queue.push([ni, nj]);
      }
    }
    const spots = {
      "the logger's screen": [22.2, 31],
      'the monitor wall': [12, 34.3],
      'the scanning bench': [34.5, 28.8],
      "the store's aisle": [33, 33.5],
      'the whiteboard': [43.2, 28.3],
      'the pinboard': [53, 32],
      "the office's visitor chair": [46, 29.6],
      // The reading corner (#260): in front of the armchair, and the side table with the notebook on it.
      'the reading chair': [50.4, 34.1],
      "the side table's notebook": [51.85, 34.5],
      'the coat stand': [52.6, 29.2],
      // The night watch's shift journal (#262), behind its workstation's chair.
      'the shift journal': [7.15, 31.3]
    };
    for (const [name, [x, z]] of Object.entries(spots))
      expect(seen.has(key(...toGrid(x, z))), `${name} cut off`).toBe(true);
  });
});

describe('stepWalker', () => {
  it('stands still with no input', () => {
    const walker = walk(start(), { forward: 0, strafe: 0, yaw: NORTH }, 1);
    expect(walker).toMatchObject({ x: start().x, z: start().z });
  });

  it('walks where it faces, easing up to speed', () => {
    const first = stepWalker(LAB_ROOM, start(), { forward: 1, strafe: 0, yaw: EAST }, 1 / 60);
    expect(first.vx).toBeGreaterThan(0);
    expect(first.vx).toBeLessThan(1);
    const walker = walk(start(), { forward: 1, strafe: 0, yaw: EAST }, 0.5);
    expect(walker.x).toBeGreaterThan(start().x + 1);
    expect(walker.z).toBeCloseTo(start().z, 5);
  });

  it('stops at the west wall, a radius short of it', () => {
    const walker = walk(start(), { forward: 1, strafe: 0, yaw: WEST }, 8);
    expect(walker.x).toBeGreaterThanOrEqual(REAL_WORLD_CELL + REAL_WORLD_PLAYER_RADIUS - 0.1);
    expect(walker.x).toBeLessThan(REAL_WORLD_CELL + REAL_WORLD_PLAYER_RADIUS + 0.2);
  });

  it('bumps into the pod instead of walking through it', () => {
    const pod = footprintOf(furnitureOf(LAB_ROOM, 'myPod')!);
    const walker = walk(start(), { forward: 1, strafe: 0, yaw: NORTH }, 3);
    expect(distanceTo(pod, walker.x, walker.z)).toBeGreaterThanOrEqual(REAL_WORLD_PLAYER_RADIUS - 0.1);
    expect(walker.z).toBeLessThan(start().z);
  });

  it('stops at the edge of the operating table, a box, not a circle', () => {
    const table = footprintOf(furnitureOf(LAB_ROOM, 'table')!);
    if (!('halfZ' in table)) throw new Error('the table should be a box');
    const walker = walk({ x: table.x, z: table.z - 3, vx: 0, vz: 0 }, { forward: -1, strafe: 0, yaw: NORTH }, 3);
    expect(walker.z).toBeCloseTo(table.z - table.halfZ - REAL_WORLD_PLAYER_RADIUS, 1);
  });

  it('slides along a wall when walking into it at an angle', () => {
    const walker = walk({ x: 12, z: 15, vx: 0, vz: 0 }, { forward: 1, strafe: 0, yaw: SOUTH_EAST }, 3);
    expect(walker.x).toBeGreaterThan(16);
    // Along the lab's south wall to its viewing window, and on up to the glass, a pane down the middle of its cell.
    expect(walker.z).toBeCloseTo(LAB_AREA.z1 - REAL_WORLD_CELL / 2 - PANE_HALF - REAL_WORLD_PLAYER_RADIUS, 1);
  });

  it('never walks out of the room', () => {
    for (const yaw of [0, Math.PI / 2, Math.PI, -Math.PI / 2, 0.7, 2.3]) {
      const walker = walk(start(), { forward: 1, strafe: 0.4, yaw }, 8);
      expect(isSolidAt(walls, walker.x, walker.z)).toBe(false);
    }
  });

  it('does not walk faster diagonally', () => {
    const straight = walk(start(), { forward: 1, strafe: 0, yaw: EAST }, 0.3);
    const diagonal = walk(start(), { forward: 1, strafe: 1, yaw: EAST }, 0.3);
    expect(Math.hypot(diagonal.vx, diagonal.vz)).toBeCloseTo(Math.hypot(straight.vx, straight.vz), 5);
  });

  it('walks slower crouched (#304), and stays crouched until told otherwise', () => {
    const east = { forward: 1, strafe: 0, yaw: EAST };
    const standing = walk(start(), east, 1);
    const crouched = walk({ ...start(), crouched: true }, east, 1);
    expect(crouched.crouched).toBe(true);
    expect(Math.hypot(crouched.vx, crouched.vz)).toBeCloseTo(REAL_WORLD_CROUCH_SPEED, 1);
    expect(Math.hypot(standing.vx, standing.vz)).toBeCloseTo(REAL_WORLD_WALK_SPEED, 1);
    expect(crouched.x - start().x).toBeLessThan((standing.x - start().x) * 0.6);
  });
});
