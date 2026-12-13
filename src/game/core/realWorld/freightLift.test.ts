import { describe, expect, it } from 'vitest';
import {
  aimedUpstairs,
  aimedDock,
  operate,
  retry,
  shoot,
  startArmed,
  startEscape,
  stepEscape,
  wakeDrone,
  type Escape
} from './escape';
import { floorOf, rideLift, startExplorer, stepExplorer, type Explorer } from './explorer';
import { carOpenings, LIFT_RIDE_SECONDS, liftIndicator, liftOpenAt, liftShownOpen, startLift } from './freightLift';
import { aimedFixture, type Opened } from './interactions';
import { isInside, LAB_ROOM, REAL_WORLD_EYE_HEIGHT } from './labRoom';
import { DECK_ESCAPE, SHIP_DECK } from './shipDeck';
import { isRaised } from './shipAlert';

const DT = 1 / 30;

/** The deck with nobody about: the lift and the drones on their own. */
const QUIET = { ...DECK_ESCAPE, guards: [], machines: [], bridge: { ...DECK_ESCAPE.bridge, crew: [] } };
const LANDING = { x0: 45, z0: 12, x1: 54, z1: 21 };
const LOBBY = { x0: 15, z0: 12, x1: 18, z1: 15 };

/** Danilo's eye standing at `at`, looking at `point`. */
function viewFrom(at: { x: number; z: number }, point: { x: number; y: number; z: number }) {
  const eye = { x: at.x, y: REAL_WORLD_EYE_HEIGHT, z: at.z };
  const dx = point.x - eye.x;
  const dz = point.z - eye.z;
  return { ...eye, yaw: Math.atan2(-dx, -dz), pitch: Math.atan2(point.y - eye.y, Math.hypot(dx, dz)) };
}

/** The first drone out on its round, the storeroom's door open behind it. */
function firstDroneOut(start: Escape = startEscape(QUIET)): Escape {
  let escape = wakeDrone(QUIET, start, 0);
  for (let t = 0; t < 30 && !escape.doorOpen; t += DT) escape = stepEscape(QUIET, escape, null, DT);
  expect(escape.doorOpen).toBe(true);
  return escape;
}

/** Danilo walking the real world: through doors as they stand, riding the lift with whatever's in it. */
function play(escape0: Escape, room = SHIP_DECK, at = { x: 20.75, z: 22.5 }) {
  let escape = escape0;
  let explorer: Explorer = { ...startExplorer(room), walker: { x: at.x, z: at.z, vx: 0, vz: 0 } };
  const opened = (): Opened => ({
    grate: true,
    dropGrate: true,
    serviceDoor: escape.doorOpen,
    labDoor: escape.labDoorOpen,
    lift: liftOpenAt(escape.lift)
  });
  const tick = (input = { forward: 0, strafe: 0, yaw: 0 }) => {
    explorer = stepExplorer(explorer, input, DT, opened());
    const onDeck = explorer.room === SHIP_DECK;
    escape = stepEscape(QUIET, escape, onDeck ? explorer.walker : null, DT, [], onDeck ? null : explorer.walker);
    explorer = rideLift(explorer, QUIET.lift, escape.lift);
  };
  const game = {
    get escape() {
      return escape;
    },
    get explorer() {
      return explorer;
    },
    get floor() {
      return floorOf(explorer.room);
    },
    set(next: Escape) {
      escape = next;
      return game;
    },
    walk(...points: ReadonlyArray<readonly [number, number]>) {
      for (const [x, z] of points) {
        for (let t = 0; t < 15; t += DT) {
          const dx = x - explorer.walker.x;
          const dz = z - explorer.walker.z;
          if (Math.hypot(dx, dz) < 0.15) break;
          tick({ forward: 1, strafe: 0, yaw: Math.atan2(-dx, -dz) });
        }
      }
      return game;
    },
    idle(seconds: number) {
      for (let t = 0; t < seconds; t += DT) tick();
      return game;
    },
    waitUntil(moment: () => boolean, seconds = 120) {
      for (let t = 0; t < seconds && !moment(); t += DT) tick();
      expect(moment(), 'the moment never came').toBe(true);
      return game;
    }
  };
  return game;
}

/** Out of the storeroom and up the corridor to the lift lobby. */
const TO_LOBBY = [
  [16.5, 22.5],
  [13.5, 22.5],
  [13.5, 13.5],
  [16, 13.5]
] as const;

describe('the second drone', () => {
  it('can be woken only once the first has opened the storeroom door', () => {
    const [, dock] = QUIET.drones.docks;
    const view = { x: dock.x, y: REAL_WORLD_EYE_HEIGHT, z: dock.z - 1.6, yaw: Math.PI, pitch: -0.6 };
    const woken = wakeDrone(QUIET, startEscape(QUIET), 0);
    expect(aimedDock(QUIET, woken, view)).toBeNull();
    expect(wakeDrone(QUIET, woken, 1)).toBe(woken);
    const out = firstDroneOut();
    expect(aimedDock(QUIET, out, view)).toBe(1);
    const sent = wakeDrone(QUIET, out, 1);
    expect(sent.errand?.dock).toBe(1);
    // Both out: nothing left to wake.
    expect(aimedDock(QUIET, sent, view)).toBeNull();
    expect(wakeDrone(QUIET, sent, 1)).toBe(sent);
  });

  it('parks on the lobby pad, the lift opens for its tag, and it rides up without Danilo', () => {
    const game = play(wakeDrone(QUIET, firstDroneOut(), 1));
    game.waitUntil(() => game.escape.errand?.leg === 'wait');
    const { pad } = QUIET.lift.deck;
    expect(Math.hypot(game.escape.errand!.patrol.x - pad.x, game.escape.errand!.patrol.z - pad.z)).toBeLessThan(0.1);
    game.waitUntil(() => liftOpenAt(game.escape.lift) === 'deck', 2);
    game.waitUntil(() => game.escape.errand?.floor === 'upper', 30);
    expect(game.floor).toBe('deck');
    // Upstairs it opens the lab's door, and sweeps up the glass.
    game.waitUntil(() => game.escape.labDoorOpen, 90);
    game.waitUntil(() => game.escape.errand?.leg === 'sweep', 30);
  });

  it('comes back down after its errand and goes back to sleep on its dock, to be woken again', () => {
    const game = play(wakeDrone(QUIET, firstDroneOut(), 1));
    game.waitUntil(() => game.escape.errand?.leg === 'sweep', 150);
    game.waitUntil(() => game.escape.errand?.leg === 'home', 200);
    game.waitUntil(() => game.escape.errand === null, 90);
    const [, dock] = QUIET.drones.docks;
    const view = { x: dock.x, y: REAL_WORLD_EYE_HEIGHT, z: dock.z - 1.6, yaw: Math.PI, pitch: -0.6 };
    expect(aimedDock(QUIET, game.escape, view)).toBe(1);
    // The lab's door stays open.
    expect(game.escape.labDoorOpen).toBe(true);
  });
});

describe('the freight lift', () => {
  /** Follow the drone into the car and ride up with it. */
  const rideUp = (start: Escape) => {
    const game = play(wakeDrone(QUIET, start, 1));
    game.walk(...TO_LOBBY);
    game.waitUntil(() => liftOpenAt(game.escape.lift) === 'deck', 60);
    game.walk([19.5, 13.3], [22.5, 12.8]);
    return game.waitUntil(() => game.floor === 'upper', 40);
  };

  it.each([
    ['before the blaster', () => firstDroneOut()],
    ['after the blaster', () => firstDroneOut(startArmed(QUIET))]
  ])('takes Danilo up with the drone %s, onto the landing', (_, start) => {
    const game = rideUp(start());
    game.waitUntil(() => liftOpenAt(game.escape.lift) === 'upper', 10);
    game.walk([46.5, 8], [46.5, 11], [46.5, 15]);
    expect(game.explorer.room).toBe(LAB_ROOM);
    expect(isInside(LANDING, game.explorer.walker.x, game.explorer.walker.z)).toBe(true);
  });

  it('won’t take Danilo up alone: its doors stay shut, and the lobby’s panel wants a crew tag', () => {
    const game = play(firstDroneOut()).walk(...TO_LOBBY, [19.5, 13.5]);
    game.idle(20);
    expect(game.escape.lift).toMatchObject({ floor: 'deck', doors: 'shut' });
    expect(game.explorer.walker.x).toBeLessThan(18);
    const panel = QUIET.room.furniture.find(({ kind }) => kind === 'callPanel')!;
    const view = viewFrom({ x: 15.6, z: 13.6 }, { x: panel.x, y: 1.3, z: panel.z });
    expect(aimedFixture(SHIP_DECK, view, { grate: true, dropGrate: true, serviceDoor: true })).toBe('callPanel');
  });

  it('comes up for the landing’s call panel and takes Danilo down to the lobby, a checkpoint', () => {
    // By the call panel, beside the lift's doors.
    const game = play(firstDroneOut(), LAB_ROOM, { x: 46.2, z: 13.4 });
    const { panel } = QUIET.lift;
    expect(aimedUpstairs(QUIET, game.escape, viewFrom(game.explorer.walker, panel))).toBe('call');
    game.set(operate(QUIET, game.escape, 'call'));
    game.waitUntil(() => liftOpenAt(game.escape.lift) === 'upper', 10);
    game.walk([46.5, 11], [44, 7.5]);
    game.waitUntil(() => game.floor === 'deck', 10);
    game.waitUntil(() => liftOpenAt(game.escape.lift) === 'deck', 10);
    expect(QUIET.checkpoints[game.escape.checkpoint].id).toBe('lobby');
    game.walk([19.5, 13.5], [16.5, 13.5]);
    expect(isInside(LOBBY, game.explorer.walker.x, game.explorer.walker.z)).toBe(true);
    // Caught later, he's back where he got off, the lift as it was.
    const caught = { ...game.escape, caught: true };
    const again = retry(QUIET, caught);
    expect(again.spawn).toEqual(QUIET.checkpoints.find(({ id }) => id === 'lobby')!.spawn);
    expect(again.escape.lift).toBe(caught.lift);
  });

  it('never sets the lobby over a later checkpoint: after the blaster, a Try again is still at the armoury', () => {
    const game = play(firstDroneOut(startArmed(QUIET)), LAB_ROOM, { x: 49.2, z: 13.4 });
    game.set(operate(QUIET, game.escape, 'call'));
    game.waitUntil(() => liftOpenAt(game.escape.lift) === 'upper', 10);
    game.walk([46.5, 11], [44, 7.5]);
    game.waitUntil(() => liftOpenAt(game.escape.lift) === 'deck' && game.floor === 'deck', 20);
    expect(QUIET.checkpoints[game.escape.checkpoint].id).toBe('armoury');
  });

  it('doesn’t shut its doors on Danilo standing in them', () => {
    const game = play(firstDroneOut(), LAB_ROOM, { x: 49.2, z: 13.4 });
    game.set(operate(QUIET, game.escape, 'call'));
    game.waitUntil(() => liftOpenAt(game.escape.lift) === 'upper', 10);
    game.walk([46.5, 10.5]).idle(10);
    expect(game.escape.lift.doors).toBe('open');
    expect(game.floor).toBe('upper');
  });

  it('lets Danilo follow the drone through the lab’s door once it has opened it, and not before', () => {
    const shut = play(firstDroneOut(), LAB_ROOM, { x: 10.5, z: 22.5 }).walk([10.5, 16.5]);
    expect(shut.explorer.walker.z).toBeGreaterThan(20);
    const game = rideUp(firstDroneOut());
    game.waitUntil(() => game.escape.labDoorOpen, 90);
    game.walk([46.5, 8], [46.5, 11], [46.5, 22.5], [13.5, 22.5], [10.5, 22.5], [10.5, 16.5]);
    expect(isInside({ x0: 3, z0: 3, x1: 24, z1: 18 }, game.explorer.walker.x, game.explorer.walker.z)).toBe(true);
  });
});

describe('the car (#256)', () => {
  it('is the same car on both floors: each floor’s doorway is in its walls on both, at the same spot', () => {
    const { deck, upper } = carOpenings(QUIET.lift);
    // The deck's doors in the west end, the landing's in the south side of the east half.
    expect(deck).toEqual({ x: 0, z: 1.5, out: [-1, 0] });
    expect(upper).toEqual({ x: 4.5, z: 3, out: [0, 1] });
    // Same size on both floors, so the same spot in the car is the same spot in its walls.
    const size = (floor: 'deck' | 'upper') => {
      const { car } = QUIET.lift[floor];
      return [car.x1 - car.x0, car.z1 - car.z0];
    };
    expect(size('deck')).toEqual(size('upper'));
  });

  it('shows its doors shutting as soon as it’s off, so they’re shut before it leaves', () => {
    const game = play(wakeDrone(QUIET, firstDroneOut(), 1));
    game.walk(...TO_LOBBY);
    game.waitUntil(() => liftShownOpen(game.escape.lift, 'deck'), 60);
    game.walk([19.5, 13.3], [22.5, 12.8]);
    game.waitUntil(() => game.escape.lift.doors === 'closing', 20);
    expect(liftOpenAt(game.escape.lift)).toBe('deck');
    expect(liftShownOpen(game.escape.lift, 'deck')).toBe(false);
  });

  it('changes floor on the indicator halfway up, an arrow the way it’s going, and none once there', () => {
    const moving = { ...startLift(), floor: 'upper' as const, doors: 'moving' as const };
    expect(liftIndicator({ ...moving, t: 0.2 })).toEqual({ floor: 'deck', going: 'up' });
    expect(liftIndicator({ ...moving, t: LIFT_RIDE_SECONDS - 0.2 })).toEqual({ floor: 'upper', going: 'up' });
    expect(liftIndicator({ ...moving, floor: 'deck', t: 0.2 })).toEqual({ floor: 'upper', going: 'down' });
    expect(liftIndicator(startLift())).toEqual({ floor: 'deck', going: null });
  });
});

describe('the research floor’s corridor cameras (#234)', () => {
  const { cameras: PLANS } = QUIET.upstairs;
  const GOWNING_ROOM = { x0: 3, z0: 21, x1: 12, z1: 24 };
  /** In front of each camera's door, under its night light. */
  const DOORS = { gowning: { x: 14.8, z: 22.5 }, office: { x: 52.5, z: 23.4 } } as const;
  /** Off the landing, into the corridor, and west along it to the gowning room. */
  const TO_GOWNING = [
    [49.5, 19.5],
    [47, 23],
    [15, 23],
    [9, 22.5]
  ] as const;

  it.each(PLANS.map(({ id }, i) => [id, i] as const))('the %s camera sees its own door', (id, i) => {
    // The other one shot: only this one is watching.
    const others = startEscape(QUIET).upstairsCameras.map((camera, j) =>
      j === i ? camera : { state: 'dead' as const, phase: 0 }
    );
    const game = play({ ...startEscape(QUIET), upstairsCameras: others }, LAB_ROOM, DOORS[id as keyof typeof DOORS]);
    game.waitUntil(() => isRaised(game.escape.shipAlert), 3);
  });

  it('leaves the dark between them: Danilo can stand mid-corridor a full sweep unseen', () => {
    const game = play(startEscape(QUIET), LAB_ROOM, { x: 30, z: 22.5 }).idle(PLANS[0].period + 1);
    expect(game.escape.shipAlert.level).toBe('calm');
    expect(game.escape.upstairsCameras.map(({ state }) => state)).toEqual(['sweeping', 'sweeping']);
  });

  it('lets Danilo time a walk from the landing into the gowning room past both, and catches him if he doesn’t', () => {
    const timed = play(startEscape(QUIET), LAB_ROOM, { x: 49.5, z: 16.5 })
      .idle(4)
      .walk(...TO_GOWNING);
    expect(isInside(GOWNING_ROOM, timed.explorer.walker.x, timed.explorer.walker.z)).toBe(true);
    expect(timed.escape.shipAlert.level).toBe('calm');
    expect(timed.escape.record.alarms).toBe(0);
    const rushed = play(startEscape(QUIET), LAB_ROOM, { x: 49.5, z: 16.5 })
      .idle(1)
      .walk(...TO_GOWNING);
    expect(rushed.escape.shipAlert.level).toBe('alarm');
  });

  it.each([
    ['straight down', 0],
    ['after a dawdle upstairs', 15]
  ])('sends the whole ship to alarm, logged, and it’s still on alarm riding down (%s) (#265)', (_, dawdle) => {
    const game = play(firstDroneOut(), LAB_ROOM, DOORS.office);
    game.waitUntil(() => isRaised(game.escape.shipAlert), 3);
    expect(game.escape.record.alarms).toBe(1);
    expect(game.escape.shipAlert).toMatchObject({
      level: 'alarm',
      source: { cause: 'camera', id: 'office', spot: { floor: 'upper' } },
      lastSeen: { floor: 'upper' }
    });
    game
      .walk([49.2, 13.4])
      .idle(dawdle)
      .set(operate(QUIET, game.escape, 'call'));
    game.waitUntil(() => liftOpenAt(game.escape.lift) === 'upper', 10);
    game.walk([46.5, 11], [44, 7.5]);
    game.waitUntil(() => liftOpenAt(game.escape.lift) === 'deck' && game.floor === 'deck', 20);
    expect(QUIET.checkpoints[game.escape.checkpoint].id).toBe('lobby');
    // Ship-wide: the level downstairs is the one raised upstairs, the camera still its source.
    expect(game.escape.shipAlert.level).toBe('alarm');
    expect(game.escape.shipAlert.source?.id).toBe('office');
    expect(game.escape.record.alarms).toBe(1);
  });

  it('can be shot upstairs: dead for good, the shot logged, nothing heard on the deck', () => {
    const at = { x: 30, z: 22.5 };
    const armed = startArmed(QUIET);
    const shot = shoot(QUIET, armed, viewFrom(at, PLANS[0].lens), 'upper');
    expect(shot).toMatchObject({ fired: true, camera: 0, hit: null, noise: null });
    expect(shot.escape.upstairsCameras.map(({ state }) => state)).toEqual(['dead', 'sweeping']);
    expect(shot.escape.cameras).toBe(armed.cameras);
    expect(shot.escape.record.shots).toBe(armed.record.shots + 1);
    // Standing in front of its door now, nothing; a Try again leaves it dead and the other sweeping.
    const game = play(shot.escape, LAB_ROOM, DOORS.gowning).idle(PLANS[0].period);
    expect(game.escape.shipAlert.level).toBe('calm');
    const again = retry(QUIET, { ...game.escape, caught: true }).escape;
    expect(again.upstairsCameras.map(({ state }) => state)).toEqual(['dead', 'sweeping']);
  });

  it('can’t be shot from the deck, nor the deck’s cameras from upstairs', () => {
    const armed = startArmed(QUIET);
    const lens = PLANS[1].lens;
    expect(shoot(QUIET, armed, viewFrom({ x: 46, z: 22.5 }, lens)).escape.upstairsCameras).toBe(armed.upstairsCameras);
    const deckLens = QUIET.hack.cameras[0].lens;
    const up = shoot(QUIET, armed, viewFrom({ x: deckLens.x, z: deckLens.z + 3 }, deckLens), 'upper');
    expect(up.escape.cameras).toBe(armed.cameras);
  });
});
