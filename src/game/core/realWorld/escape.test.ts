import { describe, expect, it } from 'vitest';
import {
  aimedDock,
  aimedSwitch,
  canPick,
  checkpointAt,
  choiceStatus,
  deckRoom,
  hack,
  leaveScreen,
  operate,
  retry,
  shoot,
  startArmed,
  startEscape,
  stepEscape,
  wakeDrone,
  type DeckSwitch,
  type Escape
} from './escape';
import { hit } from './blaster';
import { ARMOURY_DOOR, autoDoorsOf, cellAt, findCells, isInside, REAL_WORLD_EYE_HEIGHT } from './labRoom';
import { angleBetween } from './patrol';
import { ARMOURY_FRONT, DECK_ESCAPE as PLAN } from './shipDeck';
import { lightAt } from './stealth';
import type { Noise } from './throwables';
import type { HackChoice } from './hacking';
import { stepWalker, type Walker } from './walker';
import { CALM, isRaised, type ShipAlert } from './shipAlert';

/** The ship on alarm, held there: it never comes down on its own. */
const HELD_ALARM: ShipAlert = { ...CALM, level: 'alarm', quiet: -Infinity };

const DT = 1 / 30;
const SOUTH = Math.PI;
const NORTH = 0;

/** Danilo's eye standing at `at`, looking at `point`. */
function viewFrom(at: { x: number; z: number }, point: { x: number; y: number; z: number }) {
  const eye = { x: at.x, y: REAL_WORLD_EYE_HEIGHT, z: at.z };
  const dx = point.x - eye.x;
  const dz = point.z - eye.z;
  return { ...eye, yaw: Math.atan2(-dx, -dz), pitch: Math.atan2(point.y - eye.y, Math.hypot(dx, dz)) };
}

/** The bridge checkpoint's sliding door, at the camera corridor's east end. */
const ANTECHAMBER_DOOR = autoDoorsOf(PLAN.room.walls).find(({ x, z }) => x === 34.5 && z === 49.5)!;
/** Just inside the bridge checkpoint, in the dark. */
const JUST_INSIDE = [37.5, 52] as const;

/** A player bot: walks to points and waits for moments, stepping the deck all the while. */
function sneak(
  from: { escape: Escape; at: { x: number; z: number } } = { escape: startEscape(PLAN), at: PLAN.room.wake }
) {
  let escape = from.escape;
  let walker: Walker = { x: from.at.x, z: from.at.z, vx: 0, vz: 0 };
  let caughtEver = false;
  let alertEver = false;
  /** Shots fired last frame: heard this one. */
  let bangs: Noise[] = [];
  const tick = (input = { forward: 0, strafe: 0, yaw: 0 }, noises: Noise[] = []) => {
    // Walking the deck as it stands: the side room's door open once it's been hacked.
    walker = stepWalker(deckRoom(PLAN, escape), walker, input, DT, { vent: false, doors: escape.doorOpen });
    escape = stepEscape(PLAN, escape, walker, DT, [...noises, ...bangs]);
    bangs = [];
    caughtEver ||= escape.caught;
    alertEver ||= isRaised(escape.shipAlert);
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
    /** The ship went on high alert at some point. */
    get alertEver() {
      return alertEver;
    },
    /** Stood in front of the armoury's door, not caught. */
    get atArmoury() {
      return !escape.caught && Math.hypot(walker.x - ARMOURY_FRONT.x, walker.z - ARMOURY_FRONT.z) < 0.5;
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
    /** Pick `choice` on the screen he's at. */
    hack(choice: HackChoice) {
      escape = hack(PLAN, escape, choice);
      return bot;
    },
    /** Pull the trigger, aiming at `point` from where he stands; its bang is heard next frame. */
    shootAt(point: { x: number; y: number; z: number }) {
      const shot = shoot(PLAN, escape, viewFrom(walker, point));
      escape = shot.escape;
      if (shot.noise) bangs.push(shot.noise);
      return shot;
    },
    /** What the crosshair offers, looking at `point` from where he stands. */
    aimAt(point: { x: number; y: number; z: number }) {
      return aimedSwitch(PLAN, escape, viewFrom(walker, point));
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
/** Break time called from the PA panel's screen, and a step back from it. */
const calledBreak = (escape: Escape) => leaveScreen(hack(PLAN, operate(PLAN, escape, 'pa'), 'break'));
/** The officer has just turned round to the doors board behind the desk (it turns while it waits there). */
const officerFacingAway = ({ guards: [, officer] }: Escape) =>
  officer.patrol.target === 3 &&
  Math.abs(angleBetween(officer.patrol.yaw, SOUTH)) < 0.05 &&
  officer.patrol.waited < 2.5;

describe('the service door and the drones', () => {
  it('stays shut until a drone is woken; then it rolls out and the door opens for it', () => {
    const bot = sneak().idle(10);
    expect(bot.escape.doorOpen).toBe(false);
    bot.set(wakeDrone(PLAN, bot.escape, 0));
    bot.waitUntil((escape) => escape.doorOpen, 12);
    bot.waitUntil((escape) => !!escape.drone && escape.drone.patrol.x < 15, 20);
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
  it('calls off any break and locks the armoury again: the aliens back on their rounds', () => {
    let escape = operate(PLAN, calledBreak(startEscape(PLAN)), 'release');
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
    bot.walk([13.5, 33.5], [13.5, 37], [ARMOURY_FRONT.x, ARMOURY_FRONT.z]);
    expect(bot.caughtEver).toBe(false);
    expect(bot.atArmoury).toBe(true);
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
    bot.walk([4.5, 41], [ARMOURY_FRONT.x, ARMOURY_FRONT.z]);
    expect(bot.caughtEver).toBe(false);
    expect(bot.atArmoury).toBe(true);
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
    bot.clatter(13.5, 33);
    // It turns to the clatter first (#267), then walks over.
    expect(bot.escape.guards[1].state).toBe('suspicious');
    bot.waitUntil(({ guards: [, officer] }) => officer.patrol.z < 36);
    bot.walk([4.5, 38.5], [4.5, 41], [ARMOURY_FRONT.x, ARMOURY_FRONT.z]);
    expect(bot.caughtEver).toBe(false);
    expect(bot.atArmoury).toBe(true);
  });

  it('is not a stroll: walking in through the corridor door while the officer watches it gets you caught', () => {
    const bot = sneak();
    // At the end of the corridor as the officer turns to watch the door (the researcher is up in the break room).
    bot.set({ ...bot.escape, doorOpen: true });
    bot.walk([16.8, 22.5], [13.5, 22.5], [13.5, 30], [16.6, 31.5]);
    expect(PLAN.checkpoints[bot.escape.checkpoint].id).toBe('nook');
    bot.waitUntil(
      ({ guards: [, officer] }) =>
        officer.patrol.target === 0 && officer.patrol.waited > 1 && officer.patrol.waited < 1.2
    );
    bot.walk([13.5, 33.5], [13.5, 37], [ARMOURY_FRONT.x, ARMOURY_FRONT.z]);
    expect(bot.caughtEver).toBe(true);
    expect(bot.atArmoury).toBe(false);
  });
});

describe('sneaking on high alert (#187): every sneak route stays open', () => {
  /** The deck on high alert the whole way: it never dies down. */
  const onHighAlert = () => {
    const bot = sneak();
    bot.set({ ...bot.escape, shipAlert: HELD_ALARM });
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
    bot.walk([13.5, 33.5], [13.5, 37], [ARMOURY_FRONT.x, ARMOURY_FRONT.z]);
    expect(bot.escape.shipAlert.level).toBe('alarm');
    expect(bot.caughtEver).toBe(false);
    expect(bot.atArmoury).toBe(true);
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
    bot.walk([4.5, 41], [ARMOURY_FRONT.x, ARMOURY_FRONT.z]);
    expect(bot.escape.shipAlert.level).toBe('alarm');
    expect(bot.caughtEver).toBe(false);
    expect(bot.atArmoury).toBe(true);
  });
});

describe('the armoury (#212)', () => {
  /** Standing at the officer's side of the desk, looking down at the release button. */
  const atDesk = { x: 16, y: REAL_WORLD_EYE_HEIGHT, z: 41.2, yaw: NORTH, pitch: -0.65 };

  it('opens with the release button on the desk', () => {
    const escape = startEscape(PLAN);
    expect(escape.cageOpen).toBe(false);
    expect(aimedSwitch(PLAN, escape, atDesk)).toBe('release');
    const opened = operate(PLAN, escape, 'release');
    expect(opened.cageOpen).toBe(true);
    // Nothing left to press.
    expect(aimedSwitch(PLAN, opened, atDesk)).toBeNull();
  });

  /** Inside the armoury, beside the sealed crate, looking at the blaster on its charging pegs. */
  const player = { x: 23, z: 40.6 };
  const atPegs = viewFrom(player, PLAN.cage.blaster);
  /** The armoury: through its door in the post's north-east corner. */
  const ARMOURY = { x0: 21, z0: 36, x1: 24, z1: 42 };

  it('lets you take the blaster off its pegs once it’s open: a checkpoint, and the stretch goes on', () => {
    const shut = startEscape(PLAN);
    expect(aimedSwitch(PLAN, shut, atPegs)).toBeNull();
    const open = operate(PLAN, shut, 'release');
    expect(aimedSwitch(PLAN, open, atPegs)).toBe('blaster');
    const armed = operate(PLAN, open, 'blaster');
    expect(armed.armed).toBe(true);
    expect(aimedSwitch(PLAN, armed, atPegs)).toBeNull();
    const after = stepEscape(PLAN, armed, player, DT);
    expect(PLAN.checkpoints[after.checkpoint].id).toBe('armoury');
    expect(after.storyStop).toBeNull();
  });

  it('starts you again inside the armoury, by its door, at the dim edge of its light', () => {
    const { spawn } = PLAN.checkpoints.find(({ id }) => id === PLAN.cage.checkpoint)!;
    expect(isInside(ARMOURY, spawn.x, spawn.z)).toBe(true);
    expect(spawn.z).toBeLessThan(39);
    const open = deckRoom(PLAN, operate(PLAN, startEscape(PLAN), 'release'));
    expect(lightAt(open, spawn.x, spawn.z)).toBeLessThan(0.3);
  });

  it('has its light on only while its door is open', () => {
    const middle = { x: 22.5, z: 39 };
    expect(PLAN.room.strips!.filter(({ x, z }) => isInside(ARMOURY, x, z))).toEqual([
      { ...middle, whileOpen: ARMOURY_DOOR }
    ]);
    expect(lightAt(PLAN.room, middle.x, middle.z)).toBeLessThan(0.2);
    const open = deckRoom(PLAN, operate(PLAN, startEscape(PLAN), 'release'));
    expect(lightAt(open, middle.x, middle.z)).toBe(1);
  });
});

describe('break time', () => {
  const BREAK_ROOM = { x0: 3, z0: 3, x1: 21, z1: 9 };
  const inBreakRoom = ({ patrol }: Escape['guards'][number]) =>
    patrol.x > BREAK_ROOM.x0 && patrol.x < BREAK_ROOM.x1 && patrol.z > BREAK_ROOM.z0 && patrol.z < BREAK_ROOM.z1;
  /** At the galley sink, looking at the PA panel on the wall by it. */
  const atSink = { x: 3.7, y: REAL_WORLD_EYE_HEIGHT, z: 4.3, yaw: 0, pitch: -0.16 };

  it('is called from the PA panel’s screen by the galley sink: both aliens go to the break room, then back to their rounds', () => {
    const bot = sneak().idle(2);
    expect(aimedSwitch(PLAN, bot.escape, atSink)).toBe('pa');
    bot.use('pa');
    expect(bot.escape.screen).toBe('pa');
    expect(choiceStatus(bot.escape, 'break')).toBe('off');
    bot.hack('break');
    // The screen stays up; called, it reads on until it's over, and can't be called off.
    expect(bot.escape.screen).toBe('pa');
    expect(bot.escape.breakTime).not.toBeNull();
    expect(choiceStatus(bot.escape, 'break')).toBe('on');
    expect(canPick(PLAN, bot.escape, 'break')).toBe(false);
    expect(hack(PLAN, bot.escape, 'break')).toBe(bot.escape);
    bot.set(leaveScreen(bot.escape));
    bot.waitUntil(({ guards }) => guards.slice(0, 2).every(inBreakRoom), PLAN.breakTime.seconds);
    expect(bot.escape.breakTime).not.toBeNull();
    // The chime: back to their rounds, the officer back at its desk.
    bot.waitUntil((escape) => escape.breakTime === null, 90);
    const [, officer] = bot.escape.guards;
    const desk = PLAN.guards[1].route.posts[0];
    expect(Math.hypot(officer.patrol.x - desk.x, officer.patrol.z - desk.z)).toBeLessThan(0.1);
    expect(bot.escape.guards.slice(0, 2).every(({ state }) => state === 'patrol')).toBe(true);
    expect(choiceStatus(bot.escape, 'break')).toBe('off');
  });

  it('ends with the officer coming back to the armoury standing open: it starts searching, at its door', () => {
    const bot = sneak().idle(2);
    bot.set(calledBreak(bot.escape));
    bot.waitUntil(({ guards: [, officer] }) => officer.patrol.z < 30);
    // The armoury opened while the post was empty, and the blaster left in it.
    bot.set(operate(PLAN, bot.escape, 'release'));
    bot.waitUntil(({ guards: [, officer] }) => officer.state === 'searching', 120);
    const [, officer] = bot.escape.guards;
    expect(officer.lookAt).toEqual({ x: ARMOURY_FRONT.x, z: ARMOURY_FRONT.z });
    // It goes over to look.
    bot.waitUntil(
      ({ guards: [, { patrol }] }) => Math.hypot(patrol.x - ARMOURY_FRONT.x, patrol.z - ARMOURY_FRONT.z) < 2,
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

describe('two ways into the armoury', () => {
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
  const DESK = [16, 41.2] as const;
  /** Through the armoury's door, round the sealed crate to the charging pegs at the back. */
  const TO_PEGS = [
    [ARMOURY_FRONT.x, ARMOURY_FRONT.z],
    [22.6, 38.2],
    [23, 40.6]
  ] as const;

  it('the can way: draw the officer off, hold the release button, take the blaster', () => {
    const bot = sneak();
    bot.set(wakeDrone(PLAN, bot.escape, 1));
    bot.waitUntil((escape) => escape.doorOpen, 12);
    bot.walk([16.8, 22.5]);
    bot.waitUntil((escape) => researcher(escape).z > 25 && researcher(escape).moving);
    bot.walk(...LONG_WAY);
    bot.clatter(13.5, 33);
    bot.waitUntil(({ guards: [, officer] }) => officer.patrol.z < 36);
    bot.walk([4.5, 38.5], [12, 41.2], DESK).use('release', 1);
    expect(bot.escape.cageOpen).toBe(true);
    bot.walk(...TO_PEGS);
    expect(bot.aimAt(PLAN.cage.blaster)).toBe('blaster');
    bot.use('blaster');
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
    bot.use('pa', 1).hack('break');
    expect(bot.escape.breakTime).not.toBeNull();
    // Out through the laundry as they come in, and the long way round to the empty post.
    bot.walk(...LONG_WAY.slice(3), [4.5, 38.5], [12, 41.2], DESK).use('release', 1);
    bot.walk(...TO_PEGS);
    expect(bot.aimAt(PLAN.cage.blaster)).toBe('blaster');
    bot.use('blaster');
    bot.idle(DT);
    expect(bot.caughtEver).toBe(false);
    expect(bot.escape.armed).toBe(true);
  });
});

describe('the armed dev start', () => {
  it('starts as the hack way ends: break called, the armoury open, the blaster in hand', () => {
    const escape = startArmed(PLAN);
    expect(escape.doorOpen).toBe(true);
    expect(escape.breakTime).not.toBeNull();
    expect(escape.cageOpen).toBe(true);
    expect(escape.armed).toBe(true);
    expect(PLAN.checkpoints[escape.checkpoint].id).toBe(PLAN.cage.checkpoint);
  });

  it('is safe to stand at the pegs in the armoury while they are on their break', () => {
    let escape = startArmed(PLAN);
    const at = { x: 23, z: 40.6 };
    for (let t = 0; t < 5; t += DT) escape = stepEscape(PLAN, escape, at, DT, []);
    expect(escape.caught).toBe(false);
  });
});

describe('the camera corridor (#188)', () => {
  const [west] = PLAN.hack.cameras;
  /** Lit, in front of the west camera. */
  const underWest = { x: west.lens.x, z: west.lens.z + 1.6 };

  it('has a camera raise high alert itself once its meter fills', () => {
    let escape = startArmed(PLAN);
    expect(escape.cameras.map(({ state }) => state)).toEqual(['sweeping', 'sweeping']);
    for (let t = 0; t < west.period && !isRaised(escape.shipAlert); t += DT)
      escape = stepEscape(PLAN, escape, underWest, DT);
    expect(escape.shipAlert.level).toBe('alarm');
    expect(escape.caught).toBe(false);
  });
});

describe('shooting a camera (#188)', () => {
  const [west] = PLAN.hack.cameras;
  /** In the dark down the corridor from it, aiming up at its lens. */
  const from = { x: west.lens.x - 7, y: REAL_WORLD_EYE_HEIGHT, z: 49.5 };
  const atLens = {
    ...from,
    yaw: Math.atan2(-(west.lens.x - from.x), -(west.lens.z - from.z)),
    pitch: Math.atan2(west.lens.y - from.y, Math.hypot(west.lens.x - from.x, west.lens.z - from.z))
  };

  it('takes one hit: sparks, and it’s dead, with a bang as loud as any shot', () => {
    const shot = shoot(PLAN, startArmed(PLAN), atLens);
    expect(shot.fired).toBe(true);
    expect(shot.camera).toBe(0);
    expect(shot.hit).toBeNull();
    expect(shot.escape.cameras[0].state).toBe('dead');
    expect(shot.escape.cameras[1].state).toBe('sweeping');
    const missed = shoot(PLAN, startArmed(PLAN), { ...atLens, yaw: atLens.yaw + 1 });
    expect(missed.camera).toBeNull();
    expect(shot.noise).toEqual(missed.noise);
  });

  it('stays dead for good: it never comes back on, Try again or not', () => {
    let escape = shoot(PLAN, startArmed(PLAN), atLens).escape;
    for (let t = 0; t < 60; t += 0.25) escape = stepEscape(PLAN, escape, from, 0.25);
    expect(escape.cameras[0].state).toBe('dead');
    const again = retry(PLAN, { ...escape, caught: true }).escape;
    expect(again.cameras[0].state).toBe('dead');
    expect(again.cameras[1].state).toBe('sweeping');
  });
});

describe('a terminal’s screen (#202)', () => {
  const [terminal] = PLAN.hack.terminals;
  /** Stood at the terminal, in the dark at the corridor's west end. */
  const atTerminal = { x: terminal.face.x + 1.2, z: terminal.face.z };
  const lookingAtIt = {
    ...atTerminal,
    y: REAL_WORLD_EYE_HEIGHT,
    yaw: Math.PI / 2,
    pitch: Math.atan2(terminal.face.y - REAL_WORLD_EYE_HEIGHT, 1.2)
  };
  const atScreen = () => operate(PLAN, startArmed(PLAN), `terminal:${terminal.id}`);
  const statuses = (escape: Escape) => terminal.choices.map((choice) => choiceStatus(escape, choice));

  it('comes up holding the action on a terminal, and the world goes on while he’s at it', () => {
    const escape = startArmed(PLAN);
    expect(aimedSwitch(PLAN, escape, lookingAtIt)).toBe(`terminal:${terminal.id}`);
    const open = atScreen();
    expect(open.screen).toBe(terminal.id);
    expect(terminal.choices).toEqual(['cameras', 'door', 'alarm']);
    // Already at it: nothing more to hold there.
    expect(aimedSwitch(PLAN, open, lookingAtIt)).toBeNull();
    const later = stepEscape(PLAN, open, atTerminal, 1);
    expect(later.screen).toBe(terminal.id);
    expect(later.guards[0].patrol).not.toEqual(open.guards[0].patrol);
    expect(later.cameras[0].phase).not.toBe(open.cameras[0].phase);
  });

  it('stays up after a choice: every switch in one visit, each reading off', () => {
    let escape: Escape = { ...atScreen(), shipAlert: { ...CALM, level: 'alarm' } };
    expect(statuses(escape)).toEqual(['on', 'on', 'on']);
    escape = hack(PLAN, escape, 'cameras');
    expect(escape.screen).toBe(terminal.id);
    escape = hack(PLAN, hack(PLAN, escape, 'door'), 'alarm');
    expect(escape.screen).toBe(terminal.id);
    expect(statuses(escape)).toEqual(['off', 'off', 'off']);
    expect(escape.cameras.map(({ state }) => state)).toEqual(['hacked', 'hacked']);
    expect(escape.lockedDoorOpen).toBe(true);
    expect(escape.shipAlert.level).toBe('calm');
  });

  it('cameras: off, every camera on the deck hacked off for a while; on again by itself, or early from the screen', () => {
    const off = hack(PLAN, atScreen(), 'cameras');
    expect(choiceStatus(off, 'cameras')).toBe('off');
    // Picked again: back on early, sweeping where they were.
    const later = stepEscape(PLAN, off, atTerminal, 5);
    const early = hack(PLAN, later, 'cameras');
    expect(choiceStatus(early, 'cameras')).toBe('on');
    expect(early.cameras).toEqual(later.cameras.map(({ phase }) => ({ state: 'sweeping', phase })));
    let back = later;
    for (let t = 0; t < 40 && back.cameras.some(({ state }) => state === 'hacked'); t += DT)
      back = stepEscape(PLAN, back, atTerminal, DT);
    expect(choiceStatus(back, 'cameras')).toBe('on');
  });

  it('cameras: shot dead stay dead; once every one is, they read off and there’s nothing to switch', () => {
    const oneDead: Escape = { ...atScreen(), cameras: [{ state: 'dead', phase: 0 }, atScreen().cameras[1]] };
    const off = hack(PLAN, oneDead, 'cameras');
    expect(off.cameras.map(({ state }) => state)).toEqual(['dead', 'hacked']);
    expect(hack(PLAN, off, 'cameras').cameras.map(({ state }) => state)).toEqual(['dead', 'sweeping']);
    const allDead: Escape = {
      ...atScreen(),
      cameras: [
        { state: 'dead', phase: 0 },
        { state: 'dead', phase: 0 }
      ]
    };
    expect(choiceStatus(allDead, 'cameras')).toBe('off');
    expect(canPick(PLAN, allDead, 'cameras')).toBe(false);
    expect(hack(PLAN, allDead, 'cameras')).toBe(allDead);
  });

  it('the side door: unlocked, the side room’s doorway opens; picked again, it locks', () => {
    const [locked] = findCells(PLAN.room.walls, 'L');
    expect(locked).toBeDefined();
    expect(choiceStatus(atScreen(), 'door')).toBe('on');
    const open = hack(PLAN, atScreen(), 'door');
    expect(open.lockedDoorOpen).toBe(true);
    expect(choiceStatus(open, 'door')).toBe('off');
    expect(cellAt(deckRoom(PLAN, open).walls, locked.x, locked.z)).toBe('.');
    const shut = hack(PLAN, open, 'door', atTerminal);
    expect(shut.lockedDoorOpen).toBe(false);
    expect(cellAt(deckRoom(PLAN, shut).walls, locked.x, locked.z)).toBe('L');
  });

  it('the side door won’t lock on anyone in its doorway: Danilo, or an alien', () => {
    const [doorway] = findCells(PLAN.room.walls, 'L');
    const open = hack(PLAN, atScreen(), 'door');
    // Danilo half in it.
    const halfIn = { x: doorway.x, z: doorway.z - 1.6 };
    expect(canPick(PLAN, open, 'door', halfIn)).toBe(false);
    expect(hack(PLAN, open, 'door', halfIn)).toBe(open);
    // An alien in it.
    const [researcher, officer] = open.guards;
    const blocked: Escape = {
      ...open,
      guards: [{ ...researcher, patrol: { ...researcher.patrol, ...doorway } }, officer]
    };
    expect(canPick(PLAN, blocked, 'door', atTerminal)).toBe(false);
    expect(canPick(PLAN, open, 'door', atTerminal)).toBe(true);
  });

  it.each(['alarm', 'alert'] as const)(
    'the alarm system: off, the ship called back to calm from %s (logged) and every panel hacked; on again, the panels live (still calm)',
    (level) => {
      const alerted: Escape = { ...atScreen(), shipAlert: { ...CALM, level } };
      const off = hack(PLAN, alerted, 'alarm');
      expect(off.shipAlert).toEqual(CALM);
      expect(off.record.standDowns).toBe(1);
      expect(off.panelsHacked.every(Boolean)).toBe(true);
      expect(choiceStatus(off, 'alarm')).toBe('off');
      const on = hack(PLAN, off, 'alarm');
      expect(on.panelsHacked.some(Boolean)).toBe(false);
      expect(on.shipAlert.level).toBe('calm');
      expect(choiceStatus(on, 'alarm')).toBe('on');
    }
  );

  it('steps back from the screen, walking off, or downed', () => {
    expect(leaveScreen(atScreen()).screen).toBeNull();
    const away = stepEscape(PLAN, atScreen(), { x: atTerminal.x + 3, z: atTerminal.z }, DT);
    expect(away.screen).toBeNull();
    const downed = stepEscape(PLAN, { ...atScreen(), hurt: { hits: 99, sinceHit: 0 } }, atTerminal, DT);
    expect(downed.caught).toBe(true);
    expect(downed.screen).toBeNull();
  });

  it('steps back caught, unarmed', () => {
    const unarmed = operate(PLAN, startEscape(PLAN), `terminal:${terminal.id}`);
    const [researcher, officer] = unarmed.guards;
    const seen = { ...unarmed, guards: [{ ...researcher, state: 'caught' as const }, officer] };
    const caught = stepEscape(PLAN, seen, atTerminal, DT);
    expect(caught.caught).toBe(true);
    expect(caught.screen).toBeNull();
  });

  it('does nothing with no screen up, or with a choice its screen doesn’t offer', () => {
    const escape = startArmed(PLAN);
    expect(hack(PLAN, escape, 'cameras')).toBe(escape);
    const at = atScreen();
    expect(hack(PLAN, at, 'break')).toBe(at);
  });
});

describe('through the camera corridor (#188): from its checkpoint to the bridge checkpoint’s door', () => {
  const [west, east] = PLAN.hack.cameras;
  const [terminal] = PLAN.hack.terminals;
  const door = ANTECHAMBER_DOOR;
  /** Just short of the bridge checkpoint's door, along the corridor's south side. */
  const theDoor = [door.x - 2, 50.3] as const;
  const atTheDoor = [door.x - 1, door.z] as const;
  /** Camera `camera` (in the plan's order) is sweeping, this far into its sweep. */
  const sweptTo = (camera: number, phase: number) => (escape: Escape) =>
    escape.cameras[camera].state === 'sweeping' && Math.abs(escape.cameras[camera].phase - phase) < 0.05;
  /**
   * Past the west camera (on the spine's north wall, looking south-west at the lit passage door): down
   * the middle as it turns away. Hugging the north wall would take him within its touch; it glimpses
   * him (a "?"), but not for long enough.
   */
  const pastWest = [
    [6.5, 49.5],
    [12.5, 49.5]
  ] as const;
  /** Past the emergency locker, to the south wall short of the east camera, out of its widest look. */
  const toEast = [
    [17, 49.8],
    [23, 50.4]
  ] as const;
  /** Quickly round the east camera (on the south wall, looking north at the landing), just out of its touch. */
  const roundEast = [
    [25.5, 49.5],
    [26.8, 50.3]
  ] as const;
  /** Armed (the hack way), out of the post by the sliding door in its corner and into the corridor. */
  const inCorridor = (highAlert = false) => {
    const escape = startArmed(PLAN);
    const at = PLAN.checkpoints[escape.checkpoint].spawn;
    const bot = sneak({ escape: highAlert ? { ...escape, shipAlert: HELD_ALARM } : escape, at });
    return bot.walk([4.8, 41], [4.5, 44], [4.5, 47], [4.5, 50.3]);
  };
  /** On through the bridge checkpoint's sliding door, into the dark just inside: its checkpoint. */
  const reached = (bot: ReturnType<typeof sneak>) => {
    bot.walk(JUST_INSIDE);
    expect(bot.caughtEver).toBe(false);
    expect(PLAN.checkpoints[bot.escape.checkpoint].id).toBe('antechamber');
  };

  it('keeps the corridor’s checkpoint if he goes back for the blaster after', () => {
    const corridor = PLAN.checkpoints.findIndex(({ id }) => id === 'corridor');
    const opened = operate(PLAN, { ...startEscape(PLAN), checkpoint: corridor }, 'release');
    expect(operate(PLAN, opened, 'blaster').checkpoint).toBe(corridor);
  });

  it('starts with a checkpoint on entering', () => {
    const bot = inCorridor();
    expect(PLAN.checkpoints[bot.escape.checkpoint].id).toBe('corridor');
    const { spawn } = retry(PLAN, { ...bot.escape, caught: true });
    expect(spawn).toEqual(PLAN.checkpoints.find(({ id }) => id === 'corridor')!.spawn);
    expect(lightAt(PLAN.room, spawn.x, spawn.z)).toBeLessThan(0.3);
  });

  it('sneaks through: past each camera as it swings away, waiting in the dark between them', () => {
    const bot = inCorridor()
      .waitUntil(sweptTo(0, 0.75))
      .walk(...pastWest, ...toEast)
      .waitUntil(sweptTo(1, 8))
      .walk(...roundEast, theDoor, atTheDoor);
    reached(bot);
    expect(bot.alertEver).toBe(false);
    expect(bot.escape.cameras.map(({ state }) => state)).not.toContain('dead');
  });

  it('sneaks through on high alert, too', () => {
    const bot = inCorridor(true)
      .waitUntil(sweptTo(0, 0.75))
      .walk(...pastWest, ...toEast)
      .waitUntil(sweptTo(1, 8))
      .walk(...roundEast, theDoor, atTheDoor);
    reached(bot);
  });

  it('is not a stroll: walking straight down it as the cameras swing round sets the alarm off', () => {
    const bot = inCorridor().waitUntil(sweptTo(0, 2)).walk(theDoor);
    expect(bot.alertEver).toBe(true);
  });

  it('hacks through: the cameras off from the terminal, then a walk down the corridor', () => {
    const bot = inCorridor()
      .walk([terminal.face.x + 1.2, terminal.face.z])
      .use(`terminal:${terminal.id}`, 1)
      .hack('cameras')
      .walk(theDoor, atTheDoor);
    reached(bot);
    expect(bot.alertEver).toBe(false);
  });

  it('hacks round: the service passage’s door opened from the terminal, through the passage, out by the bridge checkpoint', () => {
    const [locked] = findCells(PLAN.room.walls, 'L');
    const bot = inCorridor()
      .walk([terminal.face.x + 1.2, terminal.face.z])
      .use(`terminal:${terminal.id}`, 1)
      .hack('door')
      // In while the west camera looks away from the passage door, then through the passage:
      .waitUntil(sweptTo(0, 1))
      // south of the drone charger, past the ladder, north of the spools.
      .walk([locked.x, 50], [locked.x, 55.7], [22, 55.7], [24.5, 54.8], [28.5, 54.8], [28.5, 49.5], atTheDoor);
    reached(bot);
    expect(bot.alertEver).toBe(false);
    expect(bot.escape.cameras.map(({ state }) => state)).toEqual(['sweeping', 'sweeping']);
  });

  it('goes in loud: each camera shot from the dark, sparks and a bang, then down the corridor', () => {
    const bot = inCorridor().walk([6, 50.3]);
    expect(bot.shootAt(west.lens).camera).toBe(0);
    bot.idle(1).walk([west.lens.x + 2.5, 50.3]);
    expect(bot.shootAt(east.lens).camera).toBe(1);
    bot.walk(theDoor, atTheDoor);
    reached(bot);
    expect(bot.escape.cameras.map(({ state }) => state)).toEqual(['dead', 'dead']);
  });
});

describe('the bridge checkpoint and the bridge (#189, #213)', () => {
  const { bridge } = PLAN;
  const antechamber = PLAN.checkpoints.findIndex(({ id }) => id === 'antechamber');
  const terminal = PLAN.hack.terminals.find(({ id }) => id === 'antechamber')!;
  const [DESK_GUARD, RUNNER, PILOT, NAVIGATOR] = bridge.crew;
  /** The pilot seat, at the height of its back: what you aim at to tip someone out of it, or sit. */
  const seat = { x: bridge.seat.x, y: 1, z: bridge.seat.z };
  /** Right behind the pilot seat. */
  const behindTheSeat = [62.1, 49.5] as const;
  /** At the damage-control panel, by the bulkhead door, in the dark. */
  const atTerminal = [36.7, 46.4] as const;
  const crewOf = (escape: Escape) => bridge.crew.map((i) => escape.guards[i]);
  const chestOf = (escape: Escape, i: number) => ({ ...escape.guards[i].patrol, y: 1.2 });
  /** Aliens `who` (in `guards` order) laid out stunned where they stand. */
  const stunned = (escape: Escape, ...who: number[]): Escape => ({
    ...escape,
    guards: escape.guards.map((guard, i) => {
      if (!who.includes(i)) return guard;
      let down = guard;
      while (down.state !== 'stunned') down = hit(PLAN.guards[i].kind, down);
      return down;
    })
  });
  /** At the checkpoint's checkpoint: just in through the bulkhead door, in the dark corner. */
  const inAntechamber = (escape: Escape = startEscape(PLAN)) =>
    sneak({ escape: { ...escape, checkpoint: antechamber }, at: PLAN.checkpoints[antechamber].spawn });
  /** The runner has just come back to the coffee machine: its back to the room. */
  const runnerAtCoffee = ({ guards }: Escape) =>
    guards[RUNNER].patrol.target === 0 && guards[RUNNER].patrol.waited > 0 && guards[RUNNER].patrol.waited < 0.5;
  /**
   * Sneaked to the terminal while the runner makes coffee, and stepped up to its screen. With the desk guard
   * awake and watching the lit way in, `seam` goes round: along the dark between the doorway's light and
   * the desk's, then behind the runner's back.
   */
  const atTheScreen = (escape?: Escape, seam = false) => {
    const bot = inAntechamber(escape).waitUntil(runnerAtCoffee);
    if (seam) bot.walk([40.4, 53], [40.4, 48], [38, 46.3]);
    bot.walk(atTerminal);
    expect(bot.aimAt(terminal.face)).toBe(`terminal:${terminal.id}`);
    return bot.use(`terminal:${terminal.id}`, 1);
  };

  it('opens off the camera corridor through a sliding door: a checkpoint on entering, in the dark', () => {
    const corridor = PLAN.checkpoints.findIndex(({ id }) => id === 'corridor');
    const bot = sneak({ escape: { ...startEscape(PLAN), checkpoint: corridor }, at: { x: 31, z: 49.5 } }).walk(
      [ANTECHAMBER_DOOR.x, ANTECHAMBER_DOOR.z],
      JUST_INSIDE
    );
    expect(bot.caughtEver).toBe(false);
    expect(bot.escape.checkpoint).toBe(antechamber);
    const { spawn } = retry(PLAN, { ...bot.escape, caught: true });
    expect(spawn).toEqual(PLAN.checkpoints[antechamber].spawn);
    expect(lightAt(PLAN.room, spawn.x, spawn.z)).toBeLessThan(0.3);
  });

  it('has two guards at the checkpoint, the desk guard dozing, and the pilot in the pilot seat', () => {
    const escape = startEscape(PLAN);
    expect([DESK_GUARD, RUNNER].map((i) => PLAN.guards[i].kind)).toEqual(['officer', 'officer']);
    expect(escape.guards[DESK_GUARD].state).toBe('dozing');
    const { x, z } = escape.guards[PILOT].patrol;
    expect(Math.hypot(x - seat.x, z - seat.z)).toBeLessThan(0.1);
    expect(terminal.choices).toContain('breach');
  });

  it('dozing, the desk guard misses him under the doorway’s light; woken by a noise, it watches the way in and sees him there', () => {
    /** Out of the dark corner, into the light inside the bulkhead door, and stood there. */
    const intoTheLight = (bot: ReturnType<typeof inAntechamber>) => bot.walk([37.5, 49.5]).idle(4);
    expect(lightAt(PLAN.room, 37.5, 49.5)).toBeGreaterThan(0.8);
    const asleep = intoTheLight(inAntechamber().waitUntil(runnerAtCoffee));
    expect(asleep.caughtEver).toBe(false);
    expect(asleep.escape.guards[DESK_GUARD].state).toBe('dozing');
    // A can clatters by the desk: it wakes, and from then on it's awake.
    const woken = inAntechamber().waitUntil(runnerAtCoffee).clatter(43, 50.5);
    expect(woken.escape.guards[DESK_GUARD].state).not.toBe('dozing');
    woken.idle(6);
    expect(intoTheLight(woken.waitUntil(runnerAtCoffee)).caughtEver).toBe(true);
  });

  it('runs the coffee: the runner carries it through the ops room to the pilot’s shoulder in the cockpit, and comes back', () => {
    const { posts } = PLAN.guards[RUNNER].route;
    const shoulder = posts[posts.length - 1];
    const bot = sneak({ escape: startEscape(PLAN), at: { x: 4.5, z: 49.5 } });
    bot.waitUntil(({ guards }) => {
      const { x, z } = guards[RUNNER].patrol;
      return Math.hypot(x - shoulder.x, z - shoulder.z) < 0.1;
    });
    expect(cellAt(PLAN.room.walls, 58.5, 49.5)).toBe('P');
    bot.waitUntil(runnerAtCoffee);
    const { x, z } = bot.escape.guards[RUNNER].patrol;
    expect(Math.hypot(x - posts[0].x, z - posts[0].z)).toBeLessThan(0.1);
  });

  it('the hack way: sneak to the terminal, fake a hull breach; the crew file into the escape pods, and the bridge is left empty', () => {
    const bot = atTheScreen();
    expect(choiceStatus(bot.escape, 'breach')).toBe('off');
    bot.hack('breach');
    expect(choiceStatus(bot.escape, 'breach')).toBe('on');
    expect(canPick(PLAN, bot.escape, 'breach')).toBe(false);
    // In their panic they pay him no mind: he can stand in the light as they file past.
    bot.walk([42, 49.5]);
    expect(crewOf(bot.escape).map(({ state }) => state)).toEqual(['fleeing', 'fleeing', 'fleeing', 'fleeing']);
    bot.waitUntil((escape) => crewOf(escape).every(({ state }) => state === 'gone'), 60);
    expect(bot.caughtEver).toBe(false);
    // Only the crew up here: the researcher and the security officer stay on their rounds.
    expect(bot.escape.guards.slice(0, 2).map(({ state }) => state)).toEqual(['patrol', 'patrol']);
    bot.walk([47, 49.5], [52, 49.5], [57.5, 49.5], behindTheSeat);
    expect(bot.aimAt(seat)).toBe('seat');
    bot.use('seat');
    expect(bot.escape.storyStop).toBe('pilotSeat');
    expect(bot.caughtEver).toBe(false);
  });

  it('raises the same hull breach from the bridge’s abandon-ship panel, behind the navigator’s back (#271)', () => {
    const panel = PLAN.hack.terminals.find(({ id }) => id === 'bridge')!;
    expect(panel.choices).toEqual(['breach']);
    const bot = sneak({ escape: { ...startEscape(PLAN), checkpoint: antechamber }, at: { x: 53.5, z: 52.7 } });
    expect(bot.aimAt(panel.face)).toBe('terminal:bridge');
    bot.use('terminal:bridge', 1).hack('breach');
    expect(choiceStatus(bot.escape, 'breach')).toBe('on');
    expect(crewOf(bot.escape).map(({ state }) => state)).toEqual(['fleeing', 'fleeing', 'fleeing', 'fleeing']);
    bot.waitUntil((escape) => crewOf(escape).every(({ state }) => state === 'gone'), 60);
    expect(bot.caughtEver).toBe(false);
  });

  it('launches the pods one by one, as each of the crew gets in', () => {
    const bot = atTheScreen().hack('breach');
    bot.waitUntil((escape) => crewOf(escape).some(({ state }) => state === 'gone'), 60);
    expect(crewOf(bot.escape).filter(({ state }) => state === 'gone').length).toBeLessThan(4);
  });

  it('works on high alert, too: the desk guard awake, round the dark seam between the lights', () => {
    const bot = atTheScreen({ ...startEscape(PLAN), shipAlert: HELD_ALARM }, true);
    expect(bot.escape.guards[DESK_GUARD].state).not.toBe('dozing');
    expect(canPick(PLAN, bot.escape, 'breach')).toBe(true);
    bot.hack('breach').waitUntil((escape) => crewOf(escape).every(({ state }) => state === 'gone'), 60);
    expect(bot.caughtEver).toBe(false);
  });

  it('leaves a stunned one where it fell: down before the breach, or shot down on the way', () => {
    const bot = atTheScreen(stunned(startArmed(PLAN), DESK_GUARD));
    bot.hack('breach');
    // Shot once on the way, an officer keeps running for its pod: it doesn't turn on him.
    bot.shootAt(chestOf(bot.escape, RUNNER));
    expect(bot.escape.guards[RUNNER].state).toBe('fleeing');
    bot.idle(0.5).shootAt(chestOf(bot.escape, RUNNER));
    expect(bot.escape.guards[RUNNER].state).toBe('stunned');
    bot.waitUntil((escape) => escape.guards[PILOT].state === 'gone' && escape.guards[NAVIGATOR].state === 'gone', 60);
    expect(bot.escape.guards[DESK_GUARD].state).toBe('stunned');
    expect(bot.escape.guards[RUNNER].state).toBe('stunned');
  });

  it('keeps the crew that got away gone across a Try again, and the rest still on their way', () => {
    const bot = atTheScreen().hack('breach');
    bot.waitUntil((escape) => crewOf(escape).some(({ state }) => state === 'gone'), 60);
    const { escape } = retry(PLAN, { ...bot.escape, caught: true });
    expect(crewOf(escape).map(({ state }) => state)).toEqual(crewOf(bot.escape).map(({ state }) => state));
    expect(choiceStatus(escape, 'breach')).toBe('on');
  });

  it('won’t tip out an awake pilot, or let him sit on one', () => {
    const escape = stunned(startArmed(PLAN), DESK_GUARD, RUNNER, NAVIGATOR);
    const bot = sneak({ escape, at: { x: behindTheSeat[0], z: behindTheSeat[1] } });
    expect(bot.aimAt(seat)).toBeNull();
    expect(operate(PLAN, bot.escape, 'seat').storyStop).toBeNull();
    expect(operate(PLAN, bot.escape, 'tip')).toBe(bot.escape);
  });

  it('tips a stunned pilot off the seat; then he can sit, and the stretch ends: everything holds still', () => {
    const escape = stunned(startArmed(PLAN), DESK_GUARD, RUNNER, NAVIGATOR);
    const bot = sneak({ escape, at: { x: 60, z: 49.5 } });
    bot.shootAt(chestOf(bot.escape, PILOT));
    bot.shootAt(chestOf(bot.escape, PILOT));
    expect(bot.escape.guards[PILOT].state).toBe('stunned');
    bot.walk(behindTheSeat);
    expect(bot.aimAt(seat)).toBe('tip');
    expect(operate(PLAN, bot.escape, 'seat').storyStop).toBeNull();
    bot.use('tip', 1);
    const { x, z } = bot.escape.guards[PILOT].patrol;
    expect(Math.hypot(x - bridge.tipped.x, z - bridge.tipped.z)).toBeLessThan(0.1);
    expect(bot.escape.guards[PILOT].state).toBe('stunned');
    expect(bot.aimAt(seat)).toBe('seat');
    bot.use('seat');
    expect(bot.escape.storyStop).toBe('pilotSeat');
    expect(stepEscape(PLAN, bot.escape, bot.walker, 1)).toBe(bot.escape);
  });

  it('the stun way: both guards from the dark corner, then the navigator in the ops room and the pilot from the cockpit door; tip the pilot out and sit', () => {
    const bot = inAntechamber(startArmed(PLAN));
    for (const officer of [DESK_GUARD, DESK_GUARD, RUNNER, RUNNER])
      expect(bot.shootAt(chestOf(bot.escape, officer)).hit).toBe(officer);
    expect([DESK_GUARD, RUNNER].map((i) => bot.escape.guards[i].state)).toEqual(['stunned', 'stunned']);
    bot.idle(3).walk([40, 49.5], [47, 49.5], [50, 49.5]);
    expect(bot.shootAt(chestOf(bot.escape, NAVIGATOR)).hit).toBe(NAVIGATOR);
    bot.walk([57.5, 49.5], [59.5, 49.5]);
    expect(bot.shootAt(chestOf(bot.escape, PILOT)).hit).toBe(PILOT);
    expect(bot.shootAt(chestOf(bot.escape, PILOT)).hit).toBe(PILOT);
    expect([NAVIGATOR, PILOT].map((i) => bot.escape.guards[i].state)).toEqual(['stunned', 'stunned']);
    bot.walk(behindTheSeat).use('tip', 1).use('seat');
    expect(bot.caughtEver).toBe(false);
    expect(bot.escape.storyStop).toBe('pilotSeat');
    expect(bot.escape.stuns).toBe(4);
  });
});
