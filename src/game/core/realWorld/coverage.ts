import type { Point3 } from './aim';
import { cameraCoverage, cameraMount, COVERAGE_STEP, type CameraPlan } from './cameras';
import type { RealWorldRoom } from './labRoom';

/**
 * A floor's camera coverage as a grid (#292): one cell every `COVERAGE_STEP`
 * metres, bit `i` set where camera `i` would see someone standing, somewhere
 * in its sweep (`cameraCoverage`, the look itself). The renderer uploads it
 * as is and paints any surface by it (`surfaceCovered`), floor, walls and
 * props alike, so what's drawn is what detects. Each camera's own wall, the
 * one it hangs on, is left bare (#298): it can't see the wall behind it.
 */
export interface CoverageGrid {
  /** The room coordinates of the grid's corner (its first cell's low x and z). */
  x0: number;
  z0: number;
  step: number;
  cols: number;
  rows: number;
  /** Row by row (z), `cols` to a row: each cell's bits, one per camera. */
  cells: Uint8Array;
  /** Each camera's wall (`cameraMount`), in the plans' order: never painted for it. */
  mounts: { x: number; z: number; out: number }[];
}

/** Bits to a cell: at most this many cameras on a floor. */
export const COVERAGE_MAX_CAMERAS = 8;

/**
 * A surface is judged by the spot this far out from it, along its normal:
 * where someone standing against it would be (half a cell, the nearest
 * cell's middle). The floor is judged where it is.
 */
export const SURFACE_REACH = COVERAGE_STEP / 2;

/**
 * A surface no further out from a camera's wall than this (its face, give or
 * take) is that wall: never painted for that camera (#298).
 */
export const MOUNT_SLACK = 0.1;

/** The grid of `plans`' coverage on `room` as it stands. */
export function coverageGrid(
  room: RealWorldRoom,
  doorsOpen: boolean,
  plans: readonly CameraPlan[],
  sight = 1,
  step = COVERAGE_STEP
): CoverageGrid {
  if (plans.length > COVERAGE_MAX_CAMERAS) throw new Error(`coverageGrid: at most ${COVERAGE_MAX_CAMERAS} cameras`);
  const covered = plans.map((plan) => cameraCoverage(room, doorsOpen, plan, sight, step));
  const mounts = plans.map((plan) => cameraMount(room, plan));
  const all = covered.flat();
  if (!all.length) return { x0: 0, z0: 0, step, cols: 0, rows: 0, cells: new Uint8Array(0), mounts };
  const col = (x: number) => Math.floor(x / step);
  const lowCol = Math.min(...all.map(({ x }) => col(x)));
  const lowRow = Math.min(...all.map(({ z }) => col(z)));
  const cols = Math.max(...all.map(({ x }) => col(x))) - lowCol + 1;
  const rows = Math.max(...all.map(({ z }) => col(z))) - lowRow + 1;
  const cells = new Uint8Array(cols * rows);
  covered.forEach((points, i) => {
    for (const { x, z } of points) cells[(col(z) - lowRow) * cols + col(x) - lowCol] |= 1 << i;
  });
  return { x0: lowCol * step, z0: lowRow * step, step, cols, rows, cells, mounts };
}

/** The bits of the grid's cell at (x, z): 0 off the grid. */
export function coverageAt(grid: CoverageGrid, x: number, z: number): number {
  const col = Math.floor((x - grid.x0) / grid.step);
  const row = Math.floor((z - grid.z0) / grid.step);
  if (col < 0 || row < 0 || col >= grid.cols || row >= grid.rows) return 0;
  return grid.cells[row * grid.cols + col];
}

/**
 * Whether camera `i` (`plan`) sees the surface at `at`, facing `normal` (unit
 * length), as the coverage shows it: the surface faces its lens, isn't above
 * it (it looks down from high on the wall), isn't the wall it hangs on
 * (`mounts`, #298), and someone standing against it,
 * `SURFACE_REACH` out along the normal, would be seen (the grid's cell
 * there). The coverage pass's shader does the same sum, pixel by pixel.
 */
export function surfaceCovered(grid: CoverageGrid, i: number, plan: CameraPlan, at: Point3, normal: Point3): boolean {
  const { lens } = plan;
  if (at.y > lens.y) return false;
  if (normal.x * (lens.x - at.x) + normal.y * (lens.y - at.y) + normal.z * (lens.z - at.z) <= 0) return false;
  const mount = grid.mounts[i];
  if ((at.x - lens.x) * mount.x + (at.z - lens.z) * mount.z <= MOUNT_SLACK - mount.out) return false;
  const x = at.x + normal.x * SURFACE_REACH;
  const z = at.z + normal.z * SURFACE_REACH;
  return (coverageAt(grid, x, z) & (1 << i)) !== 0;
}
