import { describe, expect, it } from 'vitest';
import { aimedGuard } from './blaster';
import { aimedCamera, startCamera, type CameraPlan } from './cameras';
import { hears, wayTo } from './hearing';
import {
  glassAxisIsClear,
  isSolidAt,
  LAB_ROOM,
  PANE_HALF,
  paneFacesZ,
  REAL_WORLD_PLAYER_RADIUS,
  seesThrough,
  type RealWorldRoom
} from './labRoom';
import { SHIP_DECK } from './shipDeck';
import { hasLineOfFire, hasLineOfSight, noticeRate, sightFan, sightRange } from './stealth';
import { startGuard, stepGuard, type Guard, type GuardPlan } from './guardBehaviour';
import { draw, stepFight } from './shootBack';
import { stepThrowable, type Throwable } from './throwables';
import { stepWalker, type Walker } from './walker';

/**
 * Interior glass (#210): the ops room's wall onto the pod corridor. It stops
 * feet, thrown things and shots, not sight. How far a guard sees through it is
 * the light where Danilo stands, as anywhere.
 */

const DT = 1 / 60;
const NORTH = 0;
const SOUTH = Math.PI;

/** Two rooms, one above the other, split by a row of `between` (z 9 to 12). */
function rooms(between: string, lit: boolean): RealWorldRoom {
  return {
    walls: ['#######', '#.....#', '#.....#', `#${between.repeat(5)}#`, '#.....#', '#.....#', '#######'],
    furniture: [],
    wake: { x: 10.5, z: 16.5, yaw: NORTH },
    // The north room lit; the south one (the corridor) lit only if `lit`.
    strips: [{ x: 10.5, z: 4.5 }, ...(lit ? [{ x: 10.5, z: 13.5 }] : [])]
  };
}
const GLASS = rooms('G', true);
const GLASS_DARK = rooms('G', false);
const OPEN = rooms('.', true);
const OPEN_DARK = rooms('.', false);
const WALL = rooms('#', true);

/** In the north room, by the glass, looking south through it. */
const EYE = { x: 10.5, z: 7.5, yaw: SOUTH };
/** In the corridor beyond the glass, 6 m off. */
const BEYOND = { x: 10.5, z: 13.5 };

describe('interior glass', () => {
  it('stops feet: Danilo walks into it and no further', () => {
    expect(isSolidAt(GLASS.walls, 10.5, 10.5)).toBe(true);
    let walker = { x: 10.5, z: 14, vx: 0, vz: 0 };
    for (let t = 0; t < 3; t += DT) walker = stepWalker(GLASS, walker, { forward: 1, strafe: 0, yaw: NORTH }, DT);
    // Up to the pane, down the middle of the glass cells, from the floor either side of it.
    expect(walker.z).toBeGreaterThan(10.5 + PANE_HALF);
    expect(walker.z).toBeLessThan(12);
  });

  it('doesn’t stop sight, where a wall does', () => {
    expect(hasLineOfSight(GLASS, false, EYE, BEYOND)).toBe(true);
    expect(hasLineOfSight(WALL, false, EYE, BEYOND)).toBe(false);
    const fan = sightFan(GLASS, false, 'researcher', EYE, [], 8);
    expect(fan[4]).toBe(sightFan(OPEN, false, 'researcher', EYE, [], 8)[4]);
    expect(fan[4]).toBeGreaterThan(5);
  });

  it('a guard sees Danilo through it at its usual range in full light, and only close up in the dark', () => {
    for (const z of [12.6, 13.5, 15, 16.5]) {
      const at = { x: 10.5, z };
      expect(noticeRate(GLASS, false, 'officer', EYE, at)).toBe(noticeRate(OPEN, false, 'officer', EYE, at));
      expect(noticeRate(GLASS_DARK, false, 'officer', EYE, at)).toBe(noticeRate(OPEN_DARK, false, 'officer', EYE, at));
    }
    expect(noticeRate(GLASS, false, 'officer', EYE, BEYOND)).toBeGreaterThan(0);
    // In the dark it sees only a few steps: not 6 m off.
    expect(sightRange('officer', 0.15)).toBeLessThan(6);
    expect(noticeRate(GLASS_DARK, false, 'officer', EYE, BEYOND)).toBe(0);
  });

  it('a camera sees through it the same way', () => {
    const lens = { ...EYE };
    expect(noticeRate(GLASS, false, 'camera', lens, BEYOND)).toBeGreaterThan(0);
    expect(noticeRate(GLASS, false, 'camera', lens, BEYOND)).toBe(noticeRate(OPEN, false, 'camera', lens, BEYOND));
    expect(noticeRate(WALL, false, 'camera', lens, BEYOND)).toBe(0);
  });

  it('muffles a noise like a wall does', () => {
    for (const z of [3.5, 6, 8]) {
      const can = { x: 10.5, z, reach: 10 };
      expect(hears(GLASS.walls, BEYOND, can, false)).toBe(hears(WALL.walls, BEYOND, can, false));
    }
    expect(hears(GLASS.walls, BEYOND, { x: 10.5, z: 3.5, reach: 12 }, false)).toBe(false);
  });

  it('stops a thrown can: it bounces back off the glass', () => {
    let can: Throwable = { id: 'can', kind: 'can', x: 10.5, y: 1.4, z: 14, vx: 0, vy: 1, vz: -8 };
    for (let t = 0; t < 2; t += DT) {
      can = stepThrowable(GLASS, can, DT);
      expect(can.z).toBeGreaterThan(10.5 + PANE_HALF);
    }
  });

  describe('a shot', () => {
    /** Danilo in the corridor, aiming north through the glass at the chest of someone at `EYE`. */
    const view = { x: 10.5, y: 1.6, z: 15, yaw: NORTH, pitch: Math.atan2(1.25 - 1.6, 15 - EYE.z) };
    const plan: GuardPlan = {
      kind: 'researcher',
      route: { posts: [{ x: EYE.x, z: EYE.z, look: SOUTH }], speed: 1, turnSpeed: 1, mode: 'pingPong' }
    };
    const guards: Guard[] = [startGuard(plan)];

    it('stops at it: no alien behind glass is hit', () => {
      expect(aimedGuard(OPEN, false, guards, view)).toBe(0);
      expect(aimedGuard(GLASS, false, guards, view)).toBeNull();
    });

    it('stops at it: no camera behind glass is hit', () => {
      const camera: CameraPlan = {
        id: 'ops',
        lens: { x: 10.5, y: 2.6, z: 4 },
        look: SOUTH,
        sweep: 0,
        period: 10,
        start: 0
      };
      const aim = { ...view, pitch: Math.atan2(2.6 - 1.6, 15 - 4) };
      expect(aimedCamera(OPEN, false, [camera], [startCamera(camera)], aim)?.camera).toBe(0);
      expect(aimedCamera(GLASS, false, [camera], [startCamera(camera)], aim)).toBeNull();
    });

    it('stops an alien’s bolts: drawn on Danilo through it, it holds its fire', () => {
      const fire = (room: RealWorldRoom) => {
        let guard = draw(guards[0], BEYOND);
        let shots = 0;
        for (let t = 0; t < 3; t += DT) {
          const step = stepFight(room, 'researcher', guard, BEYOND, false, DT);
          guard = step.guard;
          if (step.fired) shots++;
        }
        return { shots, state: guard.state };
      };
      expect(fire(OPEN).shots).toBeGreaterThan(0);
      expect(fire(GLASS)).toEqual({ shots: 0, state: 'drawing' });
    });
  });
});

describe('seen through interior glass (#214)', () => {
  /** The two rooms with a doorway at the east end of the glass (x 15–18): a way round. */
  const withWay = (between: string): RealWorldRoom => {
    const room = rooms(between, true);
    const walls = [...room.walls];
    walls[3] = `#${between.repeat(4)}.#`;
    return { ...room, walls };
  };
  const plan: GuardPlan = {
    kind: 'officer',
    route: { posts: [{ x: EYE.x, z: EYE.z, look: SOUTH }], speed: 1, turnSpeed: 2, mode: 'pingPong' }
  };
  /** Danilo stood still at `BEYOND`, lit: the guard's states over `seconds`. */
  const watch = (room: RealWorldRoom, seconds: number) => {
    let guard = startGuard(plan);
    const states = new Set<string>();
    for (let t = 0; t < seconds && guard.state !== 'caught'; t += DT) {
      guard = stepGuard(room, plan, guard, BEYOND, false, DT);
      states.add(guard.state);
    }
    return { guard, states };
  };

  it('can’t catch him through it: a full look sends it round by the way through, and there it catches him', () => {
    // Across open floor, the same look catches him where he stands.
    expect(watch(withWay('.'), 3).guard.state).toBe('caught');
    const { guard, states } = watch(withWay('G'), 3);
    expect(guard.state).toBe('investigating');
    expect(guard.alert).toBeLessThan(1);
    expect(guard.way.length).toBeGreaterThan(0);
    expect(states.has('caught')).toBe(false);
    // Round the glass by the doorway (glass stops feet) and up to him, it catches him: if he's still there.
    const round = watch(withWay('G'), 20);
    expect(round.guard.state).toBe('caught');
    expect(round.guard.patrol.z).toBeGreaterThan(10.5);
  });

  it('with no way round, it stands and stares through it', () => {
    const { guard } = watch(GLASS, 6);
    expect(guard.state).toBe('suspicious');
    expect(guard.patrol).toMatchObject({ x: EYE.x, z: EYE.z });
  });
});

describe('a thin pane down the middle of its cell (#253)', () => {
  /** The glass row's two halves: floor either side of the pane, at z 10.5. */
  const NORTH_HALF = { x: 10.5, z: 9.6 };
  const SOUTH_HALF = { x: 10.5, z: 11.4 };

  it('is solid only in its pane; either side of it is floor', () => {
    expect(isSolidAt(GLASS.walls, 10.5, 10.5)).toBe(true);
    expect(isSolidAt(GLASS.walls, 10.5, 10.5 - PANE_HALF + 0.01)).toBe(true);
    expect(isSolidAt(GLASS.walls, NORTH_HALF.x, NORTH_HALF.z)).toBe(false);
    expect(isSolidAt(GLASS.walls, SOUTH_HALF.x, SOUTH_HALF.z)).toBe(false);
    // Sight goes through the pane, and nothing else counts as glass.
    expect(seesThrough(GLASS.walls, 10.5, 10.5)).toBe(true);
    expect(seesThrough(GLASS.walls, NORTH_HALF.x, NORTH_HALF.z)).toBe(false);
  });

  it('runs along the wall it is set in, on every plan, without doubt', () => {
    expect(paneFacesZ(GLASS.walls, 3, 3)).toBe(true);
    expect(paneFacesZ(['#####', '#.G.#', '#####'], 2, 1)).toBe(false);
    for (const room of [LAB_ROOM, SHIP_DECK, GLASS])
      room.walls.forEach((row, r) =>
        [...row].forEach((char, c) => {
          if (char === 'G') expect(glassAxisIsClear(room.walls, c, r), `glass at col ${c}, row ${r}`).toBe(true);
        })
      );
    // The lab's viewing window: the lab north of it, the corridor south.
    expect(paneFacesZ(LAB_ROOM.walls, 5, 6)).toBe(true);
  });

  it('Danilo walks right up to it from either side, and never through', () => {
    for (const [from, yaw, side] of [
      [{ x: 10.5, z: 4.5 }, SOUTH, -1],
      [{ x: 10.5, z: 16.5 }, NORTH, 1]
    ] as const) {
      let walker: Walker = { ...from, vx: 0, vz: 0 };
      for (let t = 0; t < 4; t += DT) walker = stepWalker(GLASS, walker, { forward: 1, strafe: 0, yaw }, DT);
      // Into the glass cell's own half, to a body's width from the pane.
      expect(Math.abs(walker.z - 10.5)).toBeCloseTo(PANE_HALF + REAL_WORLD_PLAYER_RADIUS, 1);
      expect(Math.sign(walker.z - 10.5)).toBe(side);
    }
  });

  it('a thrown can stops at the pane, not at the cell’s edge', () => {
    let can: Throwable = { id: 'can', kind: 'can', x: 10.5, y: 1.4, z: 14, vx: 0, vy: 1, vz: -8 };
    let nearest = can.z;
    for (let t = 0; t < 2; t += DT) {
      can = stepThrowable(GLASS, can, DT);
      nearest = Math.min(nearest, can.z);
    }
    expect(nearest).toBeLessThan(12);
    expect(nearest).toBeGreaterThan(10.5 + PANE_HALF);
  });

  it('a shot stops at the pane: through it, nothing is hit; on the same side, in the glass cell, it is', () => {
    expect(hasLineOfFire(GLASS, false, SOUTH_HALF, NORTH_HALF)).toBe(false);
    expect(hasLineOfFire(GLASS, false, BEYOND, SOUTH_HALF)).toBe(true);
    expect(hasLineOfFire(GLASS, false, EYE, NORTH_HALF)).toBe(true);
  });

  it('sight passes through it, whoever stands in the glass cell', () => {
    expect(hasLineOfSight(GLASS, false, SOUTH_HALF, NORTH_HALF)).toBe(true);
    expect(hasLineOfSight(GLASS, false, EYE, SOUTH_HALF)).toBe(true);
    expect(hasLineOfSight(GLASS, false, NORTH_HALF, BEYOND)).toBe(true);
    // A look from the same side, into the glass cell's half, isn't through glass: it sees him as in the open.
    expect(noticeRate(GLASS, false, 'officer', EYE, NORTH_HALF)).toBe(
      noticeRate(OPEN, false, 'officer', EYE, NORTH_HALF)
    );
  });

  it('finds a way to and from the glass cell’s halves, never through the pane', () => {
    const walls = [...GLASS.walls];
    walls[3] = '#GGGG.#';
    const room: RealWorldRoom = { ...GLASS, walls };
    // From the north half, round by the doorway at the east end, to the corridor.
    const way = wayTo(room, NORTH_HALF, BEYOND, false);
    expect(way).not.toBeNull();
    let at = NORTH_HALF;
    for (const point of way!) {
      expect(hasLineOfFire(room, false, at, point)).toBe(true);
      at = point;
    }
    expect(way!.some(({ x }) => x > 15)).toBe(true);
    // And into the south half from the corridor, straight there.
    expect(wayTo(room, BEYOND, SOUTH_HALF, false)).toEqual([SOUTH_HALF]);
  });
});
