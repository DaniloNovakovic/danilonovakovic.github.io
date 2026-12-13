import { describe, expect, it } from 'vitest';
import {
  aimedUpstairs,
  canPullBreaker,
  corridorPowerOut,
  floorRoom,
  operate,
  startEscape,
  stepEscape,
  type Escape
} from './escape';
import { escapeLog } from './escapeLog';
import { startExplorer, stepExplorer, type Explorer } from './explorer';
import { startErrand, stepErrand, startLift, type Errand } from './freightLift';
import { isInside, LAB_ROOM, REAL_WORLD_EYE_HEIGHT } from './labRoom';
import { startPatrol } from './patrol';
import { DECK_ESCAPE } from './shipDeck';
import { lightAt, STEALTH } from './stealth';

const DT = 1 / 30;

/** The research floor with nobody about but its cameras. */
const QUIET = { ...DECK_ESCAPE, guards: [], machines: [], bridge: { ...DECK_ESCAPE.bridge, crew: [] } };
const { breaker } = QUIET.upstairs;
const GOWNING_ROOM = { x0: 3, z0: 21, x1: 12, z1: 24 };
/** Just inside the service chase's sliding door, coming in from the corridor. */
const CHASE_WAY_IN = { x: 37.5, z: 17.4 };

/** Danilo's eye standing at `at`, looking at `point`. */
function viewFrom(at: { x: number; z: number }, point: { x: number; y: number; z: number }) {
  const eye = { x: at.x, y: REAL_WORLD_EYE_HEIGHT, z: at.z };
  const dx = point.x - eye.x;
  const dz = point.z - eye.z;
  return { ...eye, yaw: Math.atan2(-dx, -dz), pitch: Math.atan2(point.y - eye.y, Math.hypot(dx, dz)) };
}

/** The escape run on `seconds`, Danilo stood upstairs at `at`. */
function idle(escape0: Escape, seconds: number, at = CHASE_WAY_IN): Escape {
  let escape = escape0;
  for (let t = 0; t < seconds; t += DT) escape = stepEscape(QUIET, escape, null, DT, [], at);
  return escape;
}

/** Danilo walking the research floor from `from` through `points`, the escape stepped round him. */
function walk(escape0: Escape, from: { x: number; z: number }, ...points: ReadonlyArray<readonly [number, number]>) {
  let escape = escape0;
  let explorer: Explorer = { ...startExplorer(LAB_ROOM), walker: { ...from, vx: 0, vz: 0 } };
  const opened = { grate: false, dropGrate: false, serviceDoor: false, labDoor: false, lift: null };
  for (const [x, z] of points)
    for (let t = 0; t < 15 && Math.hypot(x - explorer.walker.x, z - explorer.walker.z) >= 0.15; t += DT) {
      const yaw = Math.atan2(-(x - explorer.walker.x), -(z - explorer.walker.z));
      explorer = stepExplorer(explorer, { forward: 1, strafe: 0, yaw }, DT, opened);
      escape = stepEscape(QUIET, escape, null, DT, [], explorer.walker);
    }
  return { escape, at: explorer.walker };
}

/** Pulled at the panel, from just inside the chase's door. */
function pulled(escape = startEscape(QUIET)): Escape {
  const what = aimedUpstairs(QUIET, escape, viewFrom({ x: 37.5, z: 16.6 }, breaker.handle));
  expect(what).toBe('breaker');
  return operate(QUIET, escape, 'breaker');
}

describe('the corridor’s breaker in the service chase (#263)', () => {
  it('is in clear view from the chase’s way in, and within reach a step further', () => {
    // Looking straight at it from the doorway: nothing in between (rule: nothing usable behind a pillar).
    const room = floorRoom(QUIET, startEscape(QUIET), 'upper');
    expect(isInside({ x0: 33, z0: 15, x1: 39, z1: 18 }, CHASE_WAY_IN.x, CHASE_WAY_IN.z)).toBe(true);
    expect(room.walls[5].slice(11, 13)).toBe('..');
    expect(aimedUpstairs(QUIET, startEscape(QUIET), viewFrom({ x: 37.5, z: 16.6 }, breaker.handle))).toBe('breaker');
  });

  it('cuts the corridor’s two cameras and its night lights for about 40 s, then they come back on', () => {
    const night = { x: 52.5, z: 22.5 };
    const before = startEscape(QUIET);
    expect(lightAt(floorRoom(QUIET, before, 'upper'), night.x, night.z)).toBeGreaterThan(0.9);

    const cut = pulled(before);
    expect(cut.upstairsCameras.map(({ state }) => state)).toEqual(['hacked', 'hacked']);
    expect(corridorPowerOut(cut)).toBe(true);
    // Darker is safer: the light model itself has the night lights off.
    expect(lightAt(floorRoom(QUIET, cut, 'upper'), night.x, night.z)).toBeCloseTo(STEALTH.ambient, 5);
    // The chase's own work light and the bay's stay on: not on the corridor's circuit.
    expect(lightAt(floorRoom(QUIET, cut, 'upper'), 49.5, 16.5)).toBeGreaterThan(0.9);
    // Pulled again while it's out: nothing more to pull.
    expect(canPullBreaker(cut)).toBe(false);
    expect(aimedUpstairs(QUIET, cut, viewFrom({ x: 37.5, z: 16.6 }, breaker.handle))).toBeNull();

    const nearlyBack = idle(cut, breaker.seconds - 1);
    expect(corridorPowerOut(nearlyBack)).toBe(true);
    const back = idle(nearlyBack, 2);
    expect(back.upstairsCameras.map(({ state }) => state)).toEqual(['sweeping', 'sweeping']);
    expect(lightAt(floorRoom(QUIET, back, 'upper'), night.x, night.z)).toBeGreaterThan(0.9);
    expect(canPullBreaker(back)).toBe(true);
  });

  it('lets Danilo walk straight from the goods-in bay into the gowning room while it’s out, untimed', () => {
    const route = [
      [37.5, 22.5],
      [47, 23],
      [15, 23],
      [9, 22.5]
    ] as const;
    // With the power on, rushed down the corridor, a camera makes him out.
    const rushed = walk(startEscape(QUIET), { x: 49.5, z: 16.5 }, [49.5, 19.5], ...route.slice(1));
    expect(rushed.escape.shipAlert.level).toBe('alarm');
    // From the bay to the chase, the breaker pulled, and straight down the corridor.
    const there = walk(startEscape(QUIET), { x: 49.5, z: 16.5 }, [49.5, 19.5], [44, 22.5], [37.5, 22.5], [37.5, 16.6]);
    const done = walk(pulled(there.escape), there.at, ...route);
    expect(isInside(GOWNING_ROOM, done.at.x, done.at.z)).toBe(true);
    expect(done.escape.record.alarms).toBe(0);
  });

  it('is logged as a power fault in the corridor, and a shot camera stays dead through it', () => {
    const shot: Escape = {
      ...startEscape(QUIET),
      upstairsCameras: [{ state: 'dead', phase: 0 }, startEscape(QUIET).upstairsCameras[1]]
    };
    const cut = pulled(shot);
    expect(cut.upstairsCameras.map(({ state }) => state)).toEqual(['dead', 'hacked']);
    expect(escapeLog(QUIET, cut)).toContainEqual({ line: 'powerFaults', count: 1 });
    expect(escapeLog(QUIET, startEscape(QUIET)).some(({ line }) => line === 'powerFaults')).toBe(false);
  });
});

describe('the goods-in bay’s drone charger (#257)', () => {
  it('done sweeping, the lift drone parks on its charger a while, then heads for the pad to ride down', () => {
    const plan = QUIET.drones.errand;
    const { charger } = plan;
    const sweeping: Errand = {
      ...startErrand(0, plan.toLift),
      floor: 'upper',
      leg: 'sweep',
      t: plan.sweepSeconds - DT,
      route: { mode: 'pingPong', speed: 0.9, turnSpeed: 2.4, posts: plan.sweep },
      patrol: startPatrol({ mode: 'pingPong', speed: 0.9, turnSpeed: 2.4, posts: plan.sweep })
    };
    let errand: Errand | null = sweeping;
    let parked = 0;
    for (let t = 0; t < 180 && errand && errand.leg !== 'wait'; t += DT) {
      errand = stepErrand(QUIET.lift, plan, errand, startLift(), DT);
      const onIt = errand && Math.hypot(errand.patrol.x - charger.x, errand.patrol.z - charger.z) < 0.1;
      if (onIt && !errand!.patrol.moving) parked += DT;
    }
    expect(parked).toBeGreaterThan(10);
    expect(errand?.leg).toBe('wait');
    expect(errand?.patrol).toMatchObject({ x: QUIET.lift.upper.pad.x, z: QUIET.lift.upper.pad.z });
  });
});
