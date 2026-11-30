import { describe, expect, it } from 'vitest';
import {
  aimedDock,
  aimedSwitch,
  checkpointAt,
  operate,
  retry,
  startArmed,
  startEscape,
  stepEscape,
  wakeDrone,
  type DeckSwitch,
  type Escape
} from './escape';
import { REAL_WORLD_EYE_HEIGHT } from './labRoom';
import { angleBetween } from './patrol';
import { ARMOURY_CAGE, DECK_ESCAPE as PLAN } from './shipDeck';
import { lightAt } from './stealth';
import type { Noise } from './throwables';
import { stepWalker, type Walker } from './walker';

const DT = 1 / 30;
const SOUTH = Math.PI;

/** A player bot: walks to points and waits for moments, stepping the deck all the while. */
function sneak() {
  let escape = startEscape(PLAN);
  let walker: Walker = { x: PLAN.room.wake.x, z: PLAN.room.wake.z, vx: 0, vz: 0 };
  let caughtEver = false;
  const tick = (input = { forward: 0, strafe: 0, yaw: 0 }, noises: Noise[] = []) => {
    walker = stepWalker(PLAN.room, walker, input, DT, { vent: false, doors: escape.doorOpen });
    escape = stepEscape(PLAN, escape, walker, DT, noises);
    caughtEver ||= escape.caught;
  };
  const bot = {
    get escape() {
      return escape;
    },
    get walker() {
      return walker;
    },
    get caughtEver() {
      return caughtEver;
    },
    /** Stood in front of the cage, not caught. */
    get atCage() {
      return !escape.caught && Math.hypot(walker.x - ARMOURY_CAGE.x, walker.z - ARMOURY_CAGE.z) < 0.5;
    },
    set(next: Escape) {
      escape = next;
    },
    walk(...points: ReadonlyArray<readonly [number, number]>) {
      for (const [x, z] of points) {
        for (let t = 0; t < 15 && !escape.caught && !escape.storyStop; t += DT) {
          const dx = x - walker.x;
          const dz = z - walker.z;
          if (Math.hypot(dx, dz) < 0.15) break;
          tick({ forward: 1, strafe: 0, yaw: Math.atan2(-dx, -dz) });
        }
      }
      return bot;
    },
    /** Something thrown clatters down at (x, z). */
    clatter(x: number, z: number, reach = 9) {
      tick(undefined, [{ x, z, reach }]);
      return bot;
    },
    idle(seconds: number) {
      for (let t = 0; t < seconds; t += DT) tick();
      return bot;
    },
    /** Hold the action on `what` for `seconds` (standing still), then it works. */
    use(what: DeckSwitch, seconds = 0) {
      bot.idle(seconds);
      if (!escape.caught) escape = operate(PLAN, escape, what);
      return bot;
    },
    waitUntil(moment: (escape: Escape) => boolean, seconds = 120) {
      for (let t = 0; t < seconds && !moment(escape) && !escape.caught; t += DT) tick();
      expect(moment(escape), 'the moment never came').toBe(true);
      return bot;
    }
  };
  return bot;
}

const researcher = (escape: Escape) => escape.guards[0].patrol;
/** The officer has just turned to the camera screens on the desk (it turns while it waits there). */
const officerFacingAway = ({ guards: [, officer] }: Escape) =>
  officer.patrol.target === 2 &&
  Math.abs(angleBetween(officer.patrol.yaw, SOUTH)) < 0.05 &&
  officer.patrol.waited < 2.5;

describe('the service door and the drones', () => {
  it('stays shut until a drone is woken; then it rolls out and the door opens for it', () => {
    const bot = sneak().idle(10);
    expect(bot.escape.doorOpen).toBe(false);
    bot.set(wakeDrone(PLAN, bot.escape, 0));
    bot.waitUntil((escape) => escape.doorOpen, 12);
    bot.waitUntil((escape) => escape.drone?.phase === 'cleaning', 20);
    // Out in the corridor; the door stays open behind it.
    expect(bot.escape.drone!.patrol.x).toBeLessThan(15);
    expect(bot.escape.doorOpen).toBe(true);
  });

  it('wakes only one drone, the one you’re looking at, when you’re close enough', () => {
    const [dock] = PLAN.drones.docks;
    const view = { x: dock.x, y: REAL_WORLD_EYE_HEIGHT, z: dock.z - 1.6, yaw: Math.PI, pitch: -0.6 };
    const escape = startEscape(PLAN);
    expect(aimedDock(PLAN, escape, view)).toBe(0);
    expect(aimedDock(PLAN, escape, { ...view, z: dock.z - 5 })).toBeNull();
    const woken = wakeDrone(PLAN, escape, 0);
    expect(aimedDock(PLAN, woken, view)).toBeNull();
    expect(wakeDrone(PLAN, woken, 1)).toBe(woken);
  });
});

describe('checkpoints', () => {
  it('starts you again in the shadows, never under a light', () => {
    for (const { id, spawn } of PLAN.checkpoints) expect(lightAt(PLAN.room, spawn.x, spawn.z), id).toBeLessThan(0.3);
  });

  it('moves on to the laundry or the nook, never back to the storeroom', () => {
    const laundry = checkpointAt(PLAN, 0, { x: 6, z: 20 });
    expect(PLAN.checkpoints[laundry].id).toBe('laundry');
    expect(checkpointAt(PLAN, laundry, { x: 20.75, z: 22.5 })).toBe(laundry);
    expect(PLAN.checkpoints[checkpointAt(PLAN, laundry, { x: 16.6, z: 31.5 })].id).toBe('nook');
  });
});

describe('getting caught', () => {
  it('happens walking lit down the corridor into the researcher, and puts you back at the checkpoint', () => {
    const bot = sneak();
    bot.set(wakeDrone(PLAN, bot.escape, 0));
    bot.waitUntil((escape) => escape.doorOpen, 12);
    bot.waitUntil((escape) => researcher(escape).z > 18 && researcher(escape).z < 20 && !researcher(escape).moving);
    bot.walk([16.5, 22.5], [13.5, 22.5], [13.5, 19]);
    expect(bot.escape.caught).toBe(true);
    // Everything holds still until you try again.
    const held = bot.escape;
    expect(stepEscape(PLAN, held, bot.walker, 1)).toBe(held);
    const again = retry(PLAN, held);
    expect(again.spawn).toEqual(PLAN.checkpoints[0].spawn);
    expect(again.escape.caught).toBe(false);
    expect(again.escape.doorOpen).toBe(true);
    expect(again.escape.guards[0].alert).toBe(0);
  });
});

describe('trying again before the blaster', () => {
  it('calls off any break and locks the cage again: the aliens back on their rounds', () => {
    let escape = operate(PLAN, operate(PLAN, startEscape(PLAN), 'pa'), 'release');
    escape = { ...stepEscape(PLAN, escape, null, 5), caught: true };
    const again = retry(PLAN, escape).escape;
    expect(again.breakTime).toBeNull();
    expect(again.cageOpen).toBe(false);
    expect(again.guards).toEqual(startEscape(PLAN).guards);
  });

  it('keeps the blaster in hand, and starts you again from the checkpoint after it', () => {
    const armed = operate(PLAN, operate(PLAN, startEscape(PLAN), 'release'), 'blaster');
    const { escape, spawn } = retry(PLAN, { ...armed, caught: true });
    expect(escape.armed).toBe(true);
    expect(escape.cageOpen).toBe(true);
    expect(spawn).toEqual(PLAN.checkpoints.find(({ id }) => id === 'armoury')!.spawn);
  });
});

describe('the story stop', () => {
  it('ends the stretch wherever the plan puts it, and then everything holds still', () => {
    const stop = { id: 'armed', area: { x0: 19, z0: 19, x1: 22, z1: 21 } } as const;
    const plan = { ...PLAN, storyStop: stop };
    const inside = { x: 20.75, z: 20.5 };
    const escape = stepEscape(plan, startEscape(plan), inside, DT);
    expect(escape.storyStop).toBe('armed');
    expect(stepEscape(plan, escape, inside, 1)).toBe(escape);
    expect(stepEscape(plan, startEscape(plan), { x: 20.75, z: 22 }, DT).storyStop).toBeNull();
  });

  /** Taken the blaster, stood at the cage. */
  const armedAtCage = () => operate(PLAN, operate(PLAN, startEscape(PLAN), 'release'), 'blaster');

  it('ends OB4, for now, out of the security post with the blaster: not at the cage, so there’s time to shoot', () => {
    expect(stepEscape(PLAN, armedAtCage(), { x: ARMOURY_CAGE.x, z: 40.8 }, DT).storyStop).toBeNull();
    // Out through the corridor door, or the laundry's.
    expect(stepEscape(PLAN, armedAtCage(), { x: 13.5, z: 32 }, DT).storyStop).toBe('armed');
    expect(stepEscape(PLAN, armedAtCage(), { x: 4.5, z: 32 }, DT).storyStop).toBe('armed');
    // Not before the blaster.
    expect(stepEscape(PLAN, startEscape(PLAN), { x: 13.5, z: 32 }, DT).storyStop).toBeNull();
  });
});

describe('sneaking to the blaster', () => {
  it('works down the corridor: wait in the doorway, hide in the nook, slip past the officer', () => {
    const bot = sneak();
    bot.set(wakeDrone(PLAN, bot.escape, 0));
    bot.waitUntil((escape) => escape.doorOpen, 12);
    bot.walk([16.8, 22.5]);
    bot.waitUntil((escape) => researcher(escape).z < 14 && researcher(escape).moving);
    bot.walk([13.5, 22.5], [13.5, 30], [16.6, 31.5]);
    expect(PLAN.checkpoints[bot.escape.checkpoint].id).toBe('nook');
    bot.waitUntil(
      (escape) => officerFacingAway(escape) && researcher(escape).z < 22 && researcher(escape).direction === -1
    );
    bot.walk([13.5, 33.5], [13.5, 37], [ARMOURY_CAGE.x, ARMOURY_CAGE.z]);
    expect(bot.caughtEver).toBe(false);
    expect(bot.atCage).toBe(true);
  });

  it('works the long way round: north behind the researcher, through the laundry, along the lockers', () => {
    const bot = sneak();
    bot.set(wakeDrone(PLAN, bot.escape, 1));
    bot.waitUntil((escape) => escape.doorOpen, 12);
    bot.walk([16.8, 22.5]);
    bot.waitUntil((escape) => researcher(escape).z > 25 && researcher(escape).moving);
    bot.walk(
      [13.5, 22.5],
      [13.5, 7.8],
      [4.5, 7.8],
      [6, 13],
      [7.4, 18.6],
      [7.4, 21.8],
      [4.5, 22.2],
      [4.5, 26],
      [6, 32],
      [4.5, 35],
      [4.5, 38.5]
    );
    expect(PLAN.checkpoints[bot.escape.checkpoint].id).toBe('laundry');
    bot.waitUntil(officerFacingAway);
    bot.walk([4.5, 41], [ARMOURY_CAGE.x, ARMOURY_CAGE.z]);
    expect(bot.caughtEver).toBe(false);
    expect(bot.atCage).toBe(true);
  });

  it('works with a distraction: a can thrown up the corridor draws the officer off the desk', () => {
    const bot = sneak();
    bot.set(wakeDrone(PLAN, bot.escape, 1));
    bot.waitUntil((escape) => escape.doorOpen, 12);
    bot.walk([16.8, 22.5]);
    bot.waitUntil((escape) => researcher(escape).z > 25 && researcher(escape).moving);
    bot.walk(
      [13.5, 22.5],
      [13.5, 7.8],
      [4.5, 7.8],
      [6, 13],
      [7.4, 18.6],
      [7.4, 21.8],
      [4.5, 22.2],
      [4.5, 26],
      [6, 32],
      [4.5, 34.5]
    );
    // From the laundry's doorway, lob it over towards the corridor's end: the officer goes to look.
    bot.clatter(13.5, 31);
    expect(bot.escape.guards[1].state).toBe('investigating');
    bot.waitUntil(({ guards: [, officer] }) => officer.patrol.z < 36);
    bot.walk([4.5, 38.5], [4.5, 41], [ARMOURY_CAGE.x, ARMOURY_CAGE.z]);
    expect(bot.caughtEver).toBe(false);
    expect(bot.atCage).toBe(true);
  });

  it('is not a stroll: walking in through the corridor door while the officer watches it gets you caught', () => {
    const bot = sneak();
    // At the end of the corridor as the officer turns to watch the door (the researcher is up in the break room).
    bot.set({ ...bot.escape, doorOpen: true });
    bot.walk([16.8, 22.5], [16.6, 31.5]);
    bot.waitUntil(
      ({ guards: [, officer] }) =>
        officer.patrol.target === 0 && officer.patrol.waited > 1 && officer.patrol.waited < 1.2
    );
    bot.walk([13.5, 33.5], [13.5, 37], [ARMOURY_CAGE.x, ARMOURY_CAGE.z]);
    expect(bot.caughtEver).toBe(true);
    expect(bot.atCage).toBe(false);
  });
});

describe('sneaking on high alert (#187): every sneak route stays open', () => {
  /** The deck on high alert the whole way: it never dies down. */
  const onHighAlert = () => {
    const bot = sneak();
    bot.set({ ...bot.escape, highAlert: { left: Infinity } });
    return bot;
  };

  it('down the corridor: the doorway, the nook, past the officer', () => {
    const bot = onHighAlert();
    bot.set(wakeDrone(PLAN, bot.escape, 0));
    bot.waitUntil((escape) => escape.doorOpen, 12);
    bot.walk([16.8, 22.5]);
    bot.waitUntil((escape) => researcher(escape).z < 14 && researcher(escape).moving);
    bot.walk([13.5, 22.5], [13.5, 30], [16.6, 31.5]);
    bot.waitUntil(
      (escape) => officerFacingAway(escape) && researcher(escape).z < 22 && researcher(escape).direction === -1
    );
    bot.walk([13.5, 33.5], [13.5, 37], [ARMOURY_CAGE.x, ARMOURY_CAGE.z]);
    expect(bot.escape.highAlert).not.toBeNull();
    expect(bot.caughtEver).toBe(false);
    expect(bot.atCage).toBe(true);
  });

  it('the long way round, through the laundry', () => {
    const bot = onHighAlert();
    bot.set(wakeDrone(PLAN, bot.escape, 1));
    bot.waitUntil((escape) => escape.doorOpen, 12);
    bot.walk([16.8, 22.5]);
    bot.waitUntil((escape) => researcher(escape).z > 25 && researcher(escape).moving);
    bot.walk(
      [13.5, 22.5],
      [13.5, 7.8],
      [4.5, 7.8],
      [6, 13],
      [7.4, 18.6],
      [7.4, 21.8],
      [4.5, 22.2],
      [4.5, 26],
      [6, 32],
      [4.5, 35],
      [4.5, 38.5]
    );
    bot.waitUntil(officerFacingAway);
    bot.walk([4.5, 41], [ARMOURY_CAGE.x, ARMOURY_CAGE.z]);
    expect(bot.escape.highAlert).not.toBeNull();
    expect(bot.caughtEver).toBe(false);
    expect(bot.atCage).toBe(true);
  });
});

describe('the armoury cage', () => {
  /** Standing at the officer's side of the desk, looking down at the release button. */
  const atDesk = { x: 16.3, y: REAL_WORLD_EYE_HEIGHT, z: 39.9, yaw: SOUTH, pitch: -0.5 };

  it('opens with the release button on the desk', () => {
    const escape = startEscape(PLAN);
    expect(escape.cageOpen).toBe(false);
    expect(aimedSwitch(PLAN, escape, atDesk)).toBe('release');
    const opened = operate(PLAN, escape, 'release');
    expect(opened.cageOpen).toBe(true);
    // Nothing left to press.
    expect(aimedSwitch(PLAN, opened, atDesk)).toBeNull();
  });

  /** In front of the cage, looking in at the blaster on its pegs. */
  const atCage = { x: ARMOURY_CAGE.x, y: REAL_WORLD_EYE_HEIGHT, z: 40.8, yaw: SOUTH, pitch: -0.16 };
  const player = { x: atCage.x, z: atCage.z };

  it('lets you take the blaster once it’s open: a checkpoint, and the stretch goes on', () => {
    const shut = startEscape(PLAN);
    expect(aimedSwitch(PLAN, shut, atCage)).toBeNull();
    // Unarmed at the bars, the stretch goes on.
    expect(stepEscape(PLAN, shut, player, DT).storyStop).toBeNull();
    const open = operate(PLAN, shut, 'release');
    expect(aimedSwitch(PLAN, open, atCage)).toBe('blaster');
    const armed = operate(PLAN, open, 'blaster');
    expect(armed.armed).toBe(true);
    expect(aimedSwitch(PLAN, armed, atCage)).toBeNull();
    const after = stepEscape(PLAN, armed, player, DT);
    expect(PLAN.checkpoints[after.checkpoint].id).toBe('armoury');
    expect(after.storyStop).toBeNull();
  });
});

describe('break time', () => {
  const BREAK_ROOM = { x0: 3, z0: 3, x1: 21, z1: 9 };
  const inBreakRoom = ({ patrol }: Escape['guards'][number]) =>
    patrol.x > BREAK_ROOM.x0 && patrol.x < BREAK_ROOM.x1 && patrol.z > BREAK_ROOM.z0 && patrol.z < BREAK_ROOM.z1;
  /** At the galley sink, looking at the PA panel on the wall by it. */
  const atSink = { x: 3.7, y: REAL_WORLD_EYE_HEIGHT, z: 4.3, yaw: 0, pitch: -0.16 };

  it('is called from the PA panel by the galley sink: both aliens go to the break room, then back to their rounds', () => {
    const bot = sneak().idle(2);
    expect(aimedSwitch(PLAN, bot.escape, atSink)).toBe('pa');
    bot.set(operate(PLAN, bot.escape, 'pa'));
    // Already called: nothing to hijack until it's over.
    expect(aimedSwitch(PLAN, bot.escape, atSink)).toBeNull();
    bot.waitUntil(({ guards }) => guards.every(inBreakRoom), PLAN.breakTime.seconds);
    expect(bot.escape.breakTime).not.toBeNull();
    // The chime: back to their rounds, the officer back at its desk.
    bot.waitUntil((escape) => escape.breakTime === null, 90);
    const [, officer] = bot.escape.guards;
    const desk = PLAN.guards[1].route.posts[0];
    expect(Math.hypot(officer.patrol.x - desk.x, officer.patrol.z - desk.z)).toBeLessThan(0.1);
    expect(bot.escape.guards.every(({ state }) => state === 'patrol')).toBe(true);
    expect(aimedSwitch(PLAN, bot.escape, atSink)).toBe('pa');
  });

  it('ends with the officer coming back to an open cage: it starts searching, at the cage', () => {
    const bot = sneak().idle(2);
    bot.set(operate(PLAN, bot.escape, 'pa'));
    bot.waitUntil(({ guards: [, officer] }) => officer.patrol.z < 30);
    // The cage opened while the post was empty, and the blaster left in it.
    bot.set(operate(PLAN, bot.escape, 'release'));
    bot.waitUntil(({ guards: [, officer] }) => officer.state === 'searching', 120);
    const [, officer] = bot.escape.guards;
    expect(officer.lookAt).toEqual({ x: ARMOURY_CAGE.x, z: ARMOURY_CAGE.z });
    // It goes over to look.
    bot.waitUntil(
      ({ guards: [, { patrol }] }) => Math.hypot(patrol.x - ARMOURY_CAGE.x, patrol.z - ARMOURY_CAGE.z) < 2,
      20
    );
  });

  it('is a risk to call: stand at the panel through the researcher’s drink stop and it sees you', () => {
    const atPanel = { x: atSink.x, z: atSink.z };
    let escape = startEscape(PLAN);
    let seenAt: number | null = null;
    for (let t = 0; t < 30 && !escape.caught; t += DT) {
      escape = stepEscape(PLAN, escape, atPanel, DT);
      if (seenAt === null && escape.guards[0].alert > 0) seenAt = researcher(escape).x;
    }
    // Over in the break room with its drink, not from down the corridor.
    expect(seenAt).not.toBeNull();
    expect(seenAt!).toBeLessThan(13);
    expect(escape.caught).toBe(true);
  });
});

describe('two ways into the cage', () => {
  /** Through the laundry to its doorway into the security post. */
  const LONG_WAY = [
    [13.5, 22.5],
    [13.5, 7.8],
    [4.5, 7.8],
    [6, 13],
    [7.4, 18.6],
    [7.4, 21.8],
    [4.5, 22.2],
    [4.5, 26],
    [6, 32],
    [4.5, 34.5]
  ] as const;
  const DESK = [16.3, 39.9] as const;
  const CAGE = [ARMOURY_CAGE.x, 40.8] as const;

  it('the can way: draw the officer off, hold the release button, take the blaster', () => {
    const bot = sneak();
    bot.set(wakeDrone(PLAN, bot.escape, 1));
    bot.waitUntil((escape) => escape.doorOpen, 12);
    bot.walk([16.8, 22.5]);
    bot.waitUntil((escape) => researcher(escape).z > 25 && researcher(escape).moving);
    bot.walk(...LONG_WAY);
    bot.clatter(13.5, 31);
    bot.waitUntil(({ guards: [, officer] }) => officer.patrol.z < 36);
    bot.walk([4.5, 38.5], [12, 39.5], DESK).use('release', 1);
    expect(bot.escape.cageOpen).toBe(true);
    bot.walk(CAGE).use('blaster');
    bot.idle(DT);
    expect(bot.caughtEver).toBe(false);
    expect(bot.escape.armed).toBe(true);
  });

  it('the hack way: break time over the PA, out through the laundry, the post empty', () => {
    const bot = sneak();
    bot.set(wakeDrone(PLAN, bot.escape, 1));
    bot.waitUntil((escape) => escape.doorOpen, 12);
    bot.walk([16.8, 22.5]);
    bot.waitUntil((escape) => researcher(escape).z > 25 && researcher(escape).moving);
    bot.walk([13.5, 22.5], [13.5, 7.8], [3.7, 4.3]);
    bot.use('pa', 2.5);
    expect(bot.escape.breakTime).not.toBeNull();
    // Out through the laundry as they come in, and the long way round to the empty post.
    bot.walk(...LONG_WAY.slice(3), [4.5, 38.5], [12, 39.5], DESK).use('release', 1);
    bot.walk(CAGE).use('blaster');
    bot.idle(DT);
    expect(bot.caughtEver).toBe(false);
    expect(bot.escape.armed).toBe(true);
  });
});

describe('the armed dev start', () => {
  it('starts as the hack way ends: break called, the cage open, the blaster in hand', () => {
    const escape = startArmed(PLAN);
    expect(escape.doorOpen).toBe(true);
    expect(escape.breakTime).not.toBeNull();
    expect(escape.cageOpen).toBe(true);
    expect(escape.armed).toBe(true);
    expect(PLAN.checkpoints[escape.checkpoint].id).toBe(PLAN.cage.checkpoint);
  });

  it('is safe to stand at the cage while they are on their break', () => {
    let escape = startArmed(PLAN);
    const at = { x: ARMOURY_CAGE.x, z: 40.8 };
    for (let t = 0; t < 5; t += DT) escape = stepEscape(PLAN, escape, at, DT, []);
    expect(escape.caught).toBe(false);
  });
});
