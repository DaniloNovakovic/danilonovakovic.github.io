import { describe, expect, it } from 'vitest';
import { covers, COVERAGE_STEP, type CameraPlan } from './cameras';
import { coverageAt, coverageGrid, MOUNT_SLACK, SURFACE_REACH, surfaceCovered } from './coverage';
import { operate, retry, startEscape } from './escape';
import { footprintsOf, isSolidAt, REAL_WORLD_CELL, type RealWorldRoom } from './labRoom';
import { DECK_ESCAPE, SHIP_DECK } from './shipDeck';

/**
 * Camera coverage on every surface (#292): the floor, the walls and the props
 * are painted where the camera's own look would see someone standing against
 * them, so the green on a wall agrees with what sets the alarm off.
 */

/** The middle of the coverage cell `(x, z)` is in: where the grid asked the look. */
const cellMiddle = (x: number, z: number) => ({
  x: (Math.floor(x / COVERAGE_STEP) + 0.5) * COVERAGE_STEP,
  z: (Math.floor(z / COVERAGE_STEP) + 0.5) * COVERAGE_STEP
});

interface Face {
  at: { x: number; y: number; z: number };
  normal: { x: number; y: number; z: number };
}

/** Points on every wall face that looks into open floor, at three heights: a few along each face. */
function wallFaces(room: RealWorldRoom): Face[] {
  const faces: Face[] = [];
  const sides = [
    [1, 0],
    [-1, 0],
    [0, 1],
    [0, -1]
  ] as const;
  room.walls.forEach((line, row) => {
    [...line].forEach((_, col) => {
      const cx = (col + 0.5) * REAL_WORLD_CELL;
      const cz = (row + 0.5) * REAL_WORLD_CELL;
      if (!isSolidAt(room.walls, cx, cz)) return;
      for (const [nx, nz] of sides) {
        if (isSolidAt(room.walls, cx + nx * REAL_WORLD_CELL, cz + nz * REAL_WORLD_CELL)) continue;
        for (const along of [-1.1, 0, 1.1])
          for (const y of [0.5, 1.5, 2.4])
            faces.push({
              at: {
                x: cx + (nx * REAL_WORLD_CELL) / 2 + nz * along,
                y,
                z: cz + (nz * REAL_WORLD_CELL) / 2 + nx * along
              },
              normal: { x: nx, y: 0, z: nz }
            });
      }
    });
  });
  return faces;
}

const facesLens = ({ at, normal }: Face, { lens }: CameraPlan) =>
  normal.x * (lens.x - at.x) + normal.y * (lens.y - at.y) + normal.z * (lens.z - at.z) > 0;

/** On the wall a camera hangs on (#298), or behind it: `mount` the way out of it, and the lens's distance out. */
const onMount = ({ at }: Face, { lens }: CameraPlan, mount: { x: number; z: number; out: number }) =>
  (at.x - lens.x) * mount.x + (at.z - lens.z) * mount.z <= MOUNT_SLACK - mount.out;

describe('camera coverage on walls and props (#292)', () => {
  const plans = DECK_ESCAPE.hack.cameras;
  const grid = coverageGrid(SHIP_DECK, false, plans);

  it('paints the deck’s walls exactly where the look sees someone standing against them', () => {
    const faces = wallFaces(SHIP_DECK);
    plans.forEach((plan, i) => {
      let painted = 0;
      for (const face of faces) {
        const out = cellMiddle(face.at.x + face.normal.x * SURFACE_REACH, face.at.z + face.normal.z * SURFACE_REACH);
        const sees =
          face.at.y <= plan.lens.y &&
          facesLens(face, plan) &&
          !onMount(face, plan, grid.mounts[i]) &&
          covers(SHIP_DECK, false, plan, out);
        expect(surfaceCovered(grid, i, plan, face.at, face.normal)).toBe(sees);
        if (sees) painted++;
      }
      // Each camera watches a good stretch of wall, not just floor.
      expect(painted).toBeGreaterThan(10);
    });
  });

  it('paints the floor where the look sees, and nothing above the lens or turned away from it', () => {
    plans.forEach((plan, i) => {
      const { lens } = plan;
      const under = { x: lens.x - 1.5 * Math.sin(plan.look), y: 0, z: lens.z - 1.5 * Math.cos(plan.look) };
      const up = { x: 0, y: 1, z: 0 };
      expect(surfaceCovered(grid, i, plan, under, up)).toBe(
        covers(SHIP_DECK, false, plan, cellMiddle(under.x, under.z))
      );
      expect(surfaceCovered(grid, i, plan, { ...under, y: lens.y + 0.1 }, { x: 0, y: -1, z: 0 })).toBe(false);
      expect(surfaceCovered(grid, i, plan, { ...under, y: 1 }, { x: 0, y: -1, z: 0 })).toBe(false);
    });
  });

  it('the grid holds each camera’s look at every cell middle near it', () => {
    plans.forEach((plan, i) => {
      for (let dx = -8; dx <= 8; dx += 0.75)
        for (let dz = -8; dz <= 8; dz += 0.75) {
          const at = cellMiddle(plan.lens.x + dx, plan.lens.z + dz);
          if (isSolidAt(SHIP_DECK.walls, at.x, at.z)) continue;
          expect((coverageAt(grid, at.x, at.z) & (1 << i)) !== 0).toBe(covers(SHIP_DECK, false, plan, at));
        }
    });
  });

  it('a tall prop is painted on the side the camera sees, not behind', () => {
    const room: RealWorldRoom = {
      walls: ['#######', '#.....#', '#.....#', '#.....#', '#.....#', '#.....#', '#######'],
      furniture: [{ kind: 'lifeSupport', x: 10.5, z: 10.5, facing: 'south' }],
      wake: { x: 10.5, z: 16.5, yaw: 0 },
      strips: [
        { x: 10.5, z: 4.5 },
        { x: 10.5, z: 10.5 },
        { x: 10.5, z: 13.5 }
      ]
    };
    const plan: CameraPlan = {
      id: 'test',
      lens: { x: 10.5, y: 2.6, z: 4.5 },
      look: Math.PI,
      sweep: 0.3,
      period: 10,
      start: 0
    };
    const [unit] = footprintsOf(room);
    const half = 'radius' in unit ? unit.radius : unit.halfZ;
    const near = { x: unit.x, y: 1, z: unit.z - half };
    const far = { x: unit.x, y: 1, z: unit.z + half };
    const own = coverageGrid(room, false, [plan]);
    expect(surfaceCovered(own, 0, plan, near, { x: 0, y: 0, z: -1 })).toBe(true);
    expect(surfaceCovered(own, 0, plan, far, { x: 0, y: 0, z: 1 })).toBe(false);
    // Nor the wall straight behind it.
    expect(surfaceCovered(own, 0, plan, { x: unit.x, y: 1, z: 18 }, { x: 0, y: 0, z: -1 })).toBe(false);
  });

  it('is revealed once Danilo steps up to the cameras’ terminal, and stays so after a Try again', () => {
    const start = startEscape(DECK_ESCAPE);
    expect(start.camerasRevealed).toBe(false);
    expect(operate(DECK_ESCAPE, start, 'terminal:antechamber').camerasRevealed).toBe(false);
    const seen = operate(DECK_ESCAPE, start, 'terminal:corridor');
    expect(seen.camerasRevealed).toBe(true);
    expect(retry(DECK_ESCAPE, { ...seen, caught: true }).escape.camerasRevealed).toBe(true);
  });
});
