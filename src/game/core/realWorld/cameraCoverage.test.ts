import { describe, expect, it } from 'vitest';
import { cameraCoverage, COVERAGE_STEP, covers, type CameraPlan } from './cameras';
import { isSolidAt, seesThrough, type RealWorldRoom } from './labRoom';
import { DECK_ESCAPE, SHIP_DECK } from './shipDeck';
import { clarity, hasLineOfSight, noticeRate, SIGHT, sightRange, STEALTH, visibilityAt } from './stealth';

/**
 * A camera's coverage (#270), the green hatching at a terminal and under a
 * hacked-off camera: exactly where its look (`noticeRate`, through `clarity`)
 * would see someone, somewhere in its sweep. Walls and tall things stop it;
 * a pane of interior glass doesn't.
 */

const SOUTH = Math.PI;

/** Two rooms, one above the other, split by a row of `between` (z 9 to 12); the south one lit only if `lit`. */
function rooms(between: string, lit: boolean, furniture: RealWorldRoom['furniture'] = []): RealWorldRoom {
  return {
    walls: ['#######', '#.....#', '#.....#', `#${between.repeat(5)}#`, '#.....#', '#.....#', '#######'],
    furniture,
    wake: { x: 10.5, z: 16.5, yaw: 0 },
    strips: [{ x: 10.5, z: 4.5 }, ...(lit ? [{ x: 10.5, z: 13.5 }] : [])]
  };
}
const OPEN = rooms('.', true);
const GLASS = rooms('G', true);
const GLASS_DARK = rooms('G', false);
const WALL = rooms('#', true);
/** Open between, but a tall life-support unit stands across the middle of the way through. */
const BLOCKED = rooms('.', true, [{ kind: 'lifeSupport', x: 10.5, z: 10.5, facing: 'south' }]);

/** In the north room, looking south down the middle, sweeping a little either side. */
const CAM: CameraPlan = {
  id: 'test',
  lens: { x: 10.5, y: 2.6, z: 6.5 },
  look: SOUTH,
  sweep: 0.3,
  period: 10,
  start: 0
};
/** In the south room, 7 m down the camera's look, under its light. */
const BEYOND = { x: 10.5, z: 13.5 };

const has = (points: readonly { x: number; z: number }[], at: { x: number; z: number }) =>
  points.some((point) => Math.abs(point.x - at.x) < 1e-9 && Math.abs(point.z - at.z) < 1e-9);
/** The coverage point whose square `at` is in. */
const pointOf = ({ x, z }: { x: number; z: number }) => ({
  x: (Math.floor(x / COVERAGE_STEP) + 0.5) * COVERAGE_STEP,
  z: (Math.floor(z / COVERAGE_STEP) + 0.5) * COVERAGE_STEP
});

/** Every yaw across the camera's sweep, finely: whether any of them sees `at` (the look, as `stepCamera` runs it). */
function seenInSweep(room: RealWorldRoom, doorsOpen: boolean, plan: CameraPlan, at: { x: number; z: number }) {
  const steps = 720;
  for (let i = 0; i <= steps; i++) {
    const yaw = plan.look - plan.sweep + (2 * plan.sweep * i) / steps;
    if (noticeRate(room, doorsOpen, 'camera', { x: plan.lens.x, z: plan.lens.z, yaw }, at) > 0) return true;
  }
  return false;
}

/** The test rooms' floor, a coverage step apart. */
function* sweptGrid() {
  for (let x = 3.25; x < 18; x += COVERAGE_STEP) for (let z = 3.25; z < 18; z += COVERAGE_STEP) yield { x, z };
}

/**
 * At `at`: out of reach or in a wall, never covered; otherwise covered just where some yaw of the
 * sweep sees it, and, past touching distance, seen with some clarity wherever it is covered.
 */
function expectCoverageAgreesAt(
  room: RealWorldRoom,
  covered: readonly { x: number; z: number }[],
  at: { x: number; z: number }
) {
  const distance = Math.hypot(at.x - CAM.lens.x, at.z - CAM.lens.z);
  const isCovered = has(covered, at);
  if (distance >= sightRange('camera', 1) || isSolidAt(room.walls, at.x, at.z)) {
    expect(isCovered).toBe(false);
    return;
  }
  expect(isCovered).toBe(seenInSweep(room, false, CAM, at));
  if (isCovered && distance >= STEALTH.touch)
    expect(clarity('camera', visibilityAt(room, at.x, at.z), distance)).toBeGreaterThan(0);
}

describe('a camera’s coverage (#270)', () => {
  it('covers a lit spot down its look, as the look would see someone there', () => {
    const point = pointOf(BEYOND);
    const distance = Math.hypot(point.x - CAM.lens.x, point.z - CAM.lens.z);
    expect(clarity('camera', visibilityAt(OPEN, point.x, point.z), distance)).toBeGreaterThan(0);
    expect(has(cameraCoverage(OPEN, false, CAM), point)).toBe(true);
  });

  it('stops at a wall: nothing beyond it is covered', () => {
    const point = pointOf(BEYOND);
    expect(hasLineOfSight(WALL, false, CAM.lens, point)).toBe(false);
    const covered = cameraCoverage(WALL, false, CAM);
    expect(has(covered, point)).toBe(false);
    expect(covered.every(({ z }) => z < 9)).toBe(true);
  });

  it('stops at anything tall: the spot behind the life-support unit isn’t covered', () => {
    const behind = pointOf({ x: 10.5, z: 12.5 });
    expect(hasLineOfSight(BLOCKED, false, CAM.lens, behind)).toBe(false);
    expect(has(cameraCoverage(BLOCKED, false, CAM), behind)).toBe(false);
    expect(has(cameraCoverage(OPEN, false, CAM), behind)).toBe(true);
  });

  it('sees through a pane of interior glass, but covers nothing in the pane itself', () => {
    const covered = cameraCoverage(GLASS, false, CAM);
    // Beyond the pane, just as if it were open.
    expect(has(covered, pointOf(BEYOND))).toBe(true);
    expect(covered.filter(({ z }) => z > 12)).toEqual(cameraCoverage(OPEN, false, CAM).filter(({ z }) => z > 12));
    // The pane is never covered: nobody stands in it.
    expect(covered.filter(({ x, z }) => seesThrough(GLASS.walls, x, z))).toEqual([]);
    // Either side of it, in the glass cells, is floor: covered as if the glass weren't there.
    const open = cameraCoverage(OPEN, false, CAM);
    const offPane = open.filter(({ x, z }) => z > 9 && z < 12 && !isSolidAt(GLASS.walls, x, z));
    expect(offPane.length).toBeGreaterThan(0);
    for (const at of offPane) expect(has(covered, at)).toBe(true);
  });

  it('beyond the glass in the dark, only its dark sight: 7 m off is out of it', () => {
    const point = pointOf(BEYOND);
    const distance = Math.hypot(point.x - CAM.lens.x, point.z - CAM.lens.z);
    expect(clarity('camera', visibilityAt(GLASS_DARK, point.x, point.z), distance)).toBe(0);
    expect(has(cameraCoverage(GLASS_DARK, false, CAM), point)).toBe(false);
  });

  // A full sweep of five rooms: about 2 s alone, past the 5 s default when the whole suite runs in parallel.
  it('every point agrees with the look, swept across the camera’s turn, and with clarity', { timeout: 20_000 }, () => {
    for (const room of [OPEN, GLASS, GLASS_DARK, WALL, BLOCKED]) {
      const covered = cameraCoverage(room, false, CAM);
      for (const at of sweptGrid()) expectCoverageAgreesAt(room, covered, at);
    }
  });

  it('on the deck: each camera’s coverage is where its look sees, and the alert makes it reach further', () => {
    for (const plan of DECK_ESCAPE.hack.cameras) {
      const covered = cameraCoverage(SHIP_DECK, false, plan);
      expect(covered.length).toBeGreaterThan(20);
      for (const at of covered) expect(covers(SHIP_DECK, false, plan, at)).toBe(true);
      // Never further than it sees anyone, in full light.
      for (const at of covered)
        expect(Math.hypot(at.x - plan.lens.x, at.z - plan.lens.z)).toBeLessThan(SIGHT.camera.range);
      // On alert it sees further: it covers all it did, and more.
      const alert = cameraCoverage(SHIP_DECK, false, plan, 1.4);
      expect(covered.every((at) => has(alert, at))).toBe(true);
      expect(alert.length).toBeGreaterThan(covered.length);
    }
  });
});
