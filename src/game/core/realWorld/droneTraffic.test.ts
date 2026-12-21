import { describe, expect, it } from 'vitest';
import { DRONE_RADIUS, giveWay, inStretch, SETTLE, type Roller, type SharedStretch } from './droneTraffic';
import { startEscape, stepEscape, wakeDrone, type Escape } from './escape';
import { startExplorer } from './explorer';
import {
  autoDoorOpen,
  autoDoorsOf,
  cellAt,
  distanceTo,
  footprintOf,
  isInside,
  isSolidAt,
  LAB_ROOM,
  type Area,
  type CellCenter
} from './labRoom';
import { startPatrol, type Post } from './patrol';
import { DECK_ESCAPE, SHIP_DECK } from './shipDeck';
import { doorOpenersOn } from './slidingDoors';

/**
 * The cleaning drones' separate ways round the deck, and giving way where
 * they share it (#255): the first drone's round (laundry, break room, home),
 * the second's errand up to the lift, and the one rule that keeps them from
 * ever driving into each other.
 */

/** The deck with nobody about: the drones and the lift on their own. */
const QUIET = { ...DECK_ESCAPE, guards: [], machines: [], bridge: { ...DECK_ESCAPE.bridge, crew: [] } };
const { drones } = QUIET;
const LAUNDRY: Area = { x0: 3, z0: 12, x1: 9, z1: 33 };
const BREAK_ROOM: Area = { x0: 3, z0: 3, x1: 21, z1: 9 };
/** Danilo up on the research floor, out of the way: he opens no door on the deck. */
const UPSTAIRS = startExplorer(LAB_ROOM);

const LANE: SharedStretch = { id: 'lane', areas: [{ x0: 0, z0: 0, x1: 3, z1: 10 }] };
const roller = (x: number, z: number, givingWay: number | null = null): Roller => ({
  patrol: { ...startPatrol({ posts: [{ x, z }], speed: 1, turnSpeed: 1, mode: 'once' }), moving: true },
  givingWay
});

describe('giving way (the rule)', () => {
  it('stops a drone rolling into a stretch the other is in, and holds it still', () => {
    const before = roller(1.5, 11);
    const after = roller(1.5, 10.5);
    const next = giveWay([LANE], before, after, [{ x: 1.5, z: 5 }], 0.1);
    expect(next.patrol).toMatchObject({ x: 1.5, z: 11, moving: false });
    expect(next.givingWay).toBe(0);
  });

  it('lets the one already in the stretch carry on: right of way to whoever is in', () => {
    const before = roller(1.5, 5);
    const after = roller(1.5, 5.1);
    expect(giveWay([LANE], before, after, [{ x: 1.5, z: 11 }], 0.1)).toBe(after);
  });

  it('lets a drone in when the stretch is clear, and anywhere outside it', () => {
    const after = roller(1.5, 10.5);
    expect(giveWay([LANE], roller(1.5, 11), after, [{ x: 20, z: 20 }], 0.1)).toBe(after);
    const away = roller(20, 20.1);
    expect(giveWay([LANE], roller(20, 20), away, [{ x: 1.5, z: 5 }], 0.1)).toBe(away);
  });

  it('once the way is clear, holds a beat more before rolling on', () => {
    let at = giveWay([LANE], roller(1.5, 11), roller(1.5, 10.5), [{ x: 1.5, z: 5 }], 0.1);
    const clearFor: number[] = [];
    for (let i = 0; i < 20 && at.givingWay !== null; i++) {
      at = giveWay([LANE], at, roller(1.5, 10.5, at.givingWay), [], 0.1);
      clearFor.push(at.givingWay ?? SETTLE);
    }
    expect(at.patrol.z).toBe(10.5);
    expect(at.givingWay).toBeNull();
    expect(clearFor.length).toBeGreaterThanOrEqual(Math.floor(SETTLE / 0.1));
  });

  it('counts a body as in the stretch once any of it is', () => {
    expect(inStretch(LANE, { x: 3 + DRONE_RADIUS * 0.9, z: 5 })).toBe(true);
    expect(inStretch(LANE, { x: 3 + DRONE_RADIUS * 1.1, z: 5 })).toBe(false);
  });
});

/** Every post's way on to the next, in steps about 10 cm long. */
function* alongPosts(posts: readonly CellCenter[]) {
  for (let i = 1; i < posts.length; i++) {
    const [a, b] = [posts[i - 1], posts[i]];
    const steps = Math.max(1, Math.ceil(Math.hypot(b.x - a.x, b.z - a.z) / 0.1));
    for (let s = 0; s <= steps; s++) yield { x: a.x + ((b.x - a.x) * s) / steps, z: a.z + ((b.z - a.z) * s) / steps };
  }
}

/** Furniture a drone rolls over or sleeps on, not round: its docks and the lift lobby's pad. */
const ROLLED_OVER = new Set(['cleanerBot', 'dronePad']);

describe('each drone’s way round the deck', () => {
  const footprints = SHIP_DECK.furniture.filter(({ kind }) => !ROLLED_OVER.has(kind)).map(footprintOf);
  const ways: ReadonlyArray<readonly [string, readonly Post[]]> = [
    ['the round', [drones.corridor, ...drones.round, drones.corridor]],
    ['the way to the lift', [drones.corridor, ...drones.errand.toLift]]
  ];

  it.each(ways)('%s keeps a drone’s body clear of the walls and the furniture', (_, posts) => {
    for (const at of alongPosts(posts)) {
      for (const [dx, dz] of [
        [0, 0],
        [-1, 0],
        [1, 0],
        [0, -1],
        [0, 1]
      ])
        expect(
          isSolidAt(SHIP_DECK.walls, at.x + dx * DRONE_RADIUS, at.z + dz * DRONE_RADIUS, true),
          `${at.x}, ${at.z}`
        ).toBe(false);
      for (const footprint of footprints)
        expect(distanceTo(footprint, at.x, at.z), `${at.x}, ${at.z}`).toBeGreaterThanOrEqual(DRONE_RADIUS);
    }
  });

  it('the first goes left out of the door, the second right, and outside the shared stretches they never meet', () => {
    const [first] = drones.round;
    expect(first.z).toBeGreaterThan(drones.corridor.z);
    const [toLift] = drones.errand.toLift;
    expect(toLift.z).toBeLessThan(drones.corridor.z);
    const outside = (posts: readonly Post[]) =>
      [...alongPosts(posts)].filter((at) => !drones.shared.some((stretch) => inStretch(stretch, at)));
    const round = outside([drones.corridor, ...drones.round, drones.corridor]);
    const errand = outside([drones.corridor, ...drones.errand.toLift]);
    for (const a of round)
      for (const b of errand) expect(Math.hypot(a.x - b.x, a.z - b.z)).toBeGreaterThan(2 * DRONE_RADIUS);
  });
});

/** Where a drone's body is on the deck: the first, the second on its errand, or either asleep on its dock. */
function bodiesOnDeck(escape: Escape): CellCenter[] {
  const bodies: CellCenter[] = [];
  drones.docks.forEach((dock, i) => {
    if (escape.drone?.dock === i) bodies.push(escape.drone.patrol);
    else if (escape.errand?.dock === i) {
      if (escape.errand.floor === 'deck') bodies.push(escape.errand.patrol);
    } else bodies.push(dock);
  });
  return bodies;
}

/** The place on the first drone's round it's in now, if one of those it calls at. */
function placeOf(escape: Escape): 'laundry' | 'breakRoom' | 'dock' | null {
  const drone = escape.drone!;
  if (drone.leg === 'docked') return 'dock';
  const { x, z } = drone.patrol;
  if (isInside(LAUNDRY, x, z)) return 'laundry';
  return isInside(BREAK_ROOM, x, z) ? 'breakRoom' : null;
}

interface Run {
  /** Closest the two drones' bodies came, middle to middle. */
  closest: number;
  /** The places the first drone called at, in order, each once per visit. */
  places: string[];
  /** The longest the first drone stood still in the break room. */
  restInBreakRoom: number;
  /** Errands the second drone finished, home on its dock. */
  errands: number;
  /** Times each gave way. */
  gaveWay: { first: number; second: number };
  /** A sliding door shut on a drone, or the service door shut in front of one. */
  doorShutOn: string | null;
}

/**
 * The deck for `seconds`: the first drone woken from `firstDock`, the second
 * sent off `delays[0]` seconds after the door opens, and each time it's home
 * again, woken after the next delay (round the list).
 */
function simulate(firstDock: number, delays: readonly number[], seconds: number, dt: number): Run {
  let escape = wakeDrone(QUIET, startEscape(QUIET), firstDock);
  const run: Run = {
    closest: Infinity,
    places: [],
    restInBreakRoom: 0,
    errands: 0,
    gaveWay: { first: 0, second: 0 },
    doorShutOn: null
  };
  let sleepingFor = 0;
  let sent = 0;
  let still = 0;
  for (let t = 0; t < seconds; t += dt) {
    const before = escape;
    escape = stepEscape(QUIET, escape, null, dt);
    countHandOffs(run, before, escape);
    // Home and asleep (or not yet sent): woken again after the next delay.
    sleepingFor = escape.errand || !escape.doorOpen ? 0 : sleepingFor + dt;
    if (!escape.errand && escape.doorOpen && sleepingFor >= delays[sent % delays.length]) {
      escape = wakeDrone(QUIET, escape, 1 - firstDock);
      sent++;
    }
    still = notePlaces(run, escape, still, dt);
    noteShutDoors(run, escape);
  }
  return run;
}

/** An errand finished, and either drone starting to give way. */
function countHandOffs(run: Run, before: Escape, escape: Escape) {
  if (before.errand && !escape.errand) run.errands++;
  if (startedGivingWay(before.drone, escape.drone)) run.gaveWay.first++;
  if (startedGivingWay(before.errand, escape.errand)) run.gaveWay.second++;
}

/** A drone that wasn't giving way, now starting to. */
const startedGivingWay = (before?: { givingWay: number | null } | null, after?: { givingWay: number | null } | null) =>
  before?.givingWay === null && after?.givingWay === 0;

/** How close the two came, where the first went, and how long it has sat still in the break room (returned). */
function notePlaces(run: Run, escape: Escape, still: number, dt: number): number {
  const [a, b] = bodiesOnDeck(escape);
  // The second upstairs, the first has the deck to itself.
  if (b) run.closest = Math.min(run.closest, Math.hypot(a.x - b.x, a.z - b.z));
  const place = placeOf(escape);
  if (place && run.places[run.places.length - 1] !== place) run.places.push(place);
  const stillFor = place === 'breakRoom' && !escape.drone!.patrol.moving ? still + dt : 0;
  run.restInBreakRoom = Math.max(run.restInBreakRoom, stillFor);
  return stillFor;
}

const DECK_DOORS = autoDoorsOf(SHIP_DECK.walls);

/** The first door (sliding, then the service door) found shut on a drone on the deck. */
function noteShutDoors(run: Run, escape: Escape) {
  const openers = doorOpenersOn('deck', escape, UPSTAIRS);
  for (const body of [escape.drone!.patrol, ...(escape.errand?.floor === 'deck' ? [escape.errand.patrol] : [])]) {
    const shut = DECK_DOORS.find(
      (door) => Math.hypot(body.x - door.x, body.z - door.z) < 1.5 + DRONE_RADIUS && !autoDoorOpen(door, openers)
    );
    if (shut) run.doorShutOn ??= `sliding door at ${shut.x}, ${shut.z}`;
    if (!escape.doorOpen && cellAt(SHIP_DECK.walls, body.x - DRONE_RADIUS, body.z) === 'S')
      run.doorShutOn ??= 'the service door';
  }
}

describe('the two drones over a long run (#255)', () => {
  const runs: ReadonlyArray<readonly [number, readonly number[], number]> = [
    [0, [0, 12, 47], 1 / 30],
    [1, [3.3, 30, 71.5], 1 / 30],
    [0, [9.1, 0.5, 55], 1 / 60],
    [1, [21, 40, 2], 1 / 45]
  ];

  it.each(runs)(
    'never drive into each other, nor wait for ever (first from dock %i, the second sent after %j s)',
    (firstDock, delays, dt) => {
      const run = simulate(firstDock, delays, 30 * 60, dt);
      expect(run.closest).toBeGreaterThanOrEqual(2 * DRONE_RADIUS);
      // No deadlock: both keep going round, again and again.
      expect(run.places.filter((place) => place === 'dock').length).toBeGreaterThanOrEqual(8);
      expect(run.errands).toBeGreaterThanOrEqual(5);
      expect(run.doorShutOn).toBeNull();
    }
  );

  it('gives way where their ways meet, the first drone and the second alike', () => {
    const gaveWay = runs.map(([firstDock, delays, dt]) => simulate(firstDock, delays, 20 * 60, dt).gaveWay);
    expect(gaveWay.some(({ first }) => first > 0)).toBe(true);
    expect(gaveWay.some(({ second }) => second > 0)).toBe(true);
  });

  it('the first calls at the laundry, then the break room (resting there), then its dock, every round', () => {
    const run = simulate(0, [15, 40], 15 * 60, 1 / 30);
    // Every round it finished (the last may be under way).
    const rounds = run.places.join(' ').split('dock').slice(0, -1);
    expect(rounds.length).toBeGreaterThanOrEqual(4);
    for (const round of rounds) expect(round.trim()).toBe('laundry breakRoom');
    expect(run.restInBreakRoom).toBeGreaterThanOrEqual(9.5);
  });
});
