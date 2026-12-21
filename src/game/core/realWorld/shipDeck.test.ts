import { describe, expect, it } from 'vitest';
import { deckRoom, startEscape } from './escape';
import { aimedFixture } from './interactions';
import { GLIMPSE } from './glimpse';
import {
  ARMOURY_DOOR,
  cellAt,
  distanceTo,
  findCells,
  finishSpan,
  footprintsOf,
  isSolidAt,
  LAB_ROOM,
  PANE_HALF,
  unlocked,
  NEIGHBOURS,
  REAL_WORLD_CELL,
  REAL_WORLD_EYE_HEIGHT,
  REAL_WORLD_PLAYER_RADIUS,
  REAL_WORLD_WALL_HEIGHT,
  VENT_CELL,
  type RealWorldRoom
} from './labRoom';
import { ARMOURY_FRONT, DECK_ESCAPE, SHIP_DECK, SHIP_DECK_DROP } from './shipDeck';
import { hears } from './hearing';
import { hasLineOfSight } from './stealth';
import { floorGrateCentre } from './vent';
import { stepWalker, type Walker } from './walker';

const vent = LAB_ROOM.vent!;
const offset = SHIP_DECK.offset!;
const hatch = SHIP_DECK.hatch!;
const DT = 1 / 60;
const SHUT = { vent: false, doors: false };
const OPEN = { vent: false, doors: true };

function walkTo(from: Walker, x: number, z: number, ways = SHUT, seconds = 12): Walker {
  let walker = from;
  for (let t = 0; t < seconds; t += DT) {
    const dx = x - walker.x;
    const dz = z - walker.z;
    if (Math.hypot(dx, dz) < 0.1) break;
    walker = stepWalker(SHIP_DECK, walker, { forward: 1, strafe: 0, yaw: Math.atan2(-dx, -dz) }, DT, ways);
  }
  return walker;
}

function walkRoute(route: ReadonlyArray<readonly [number, number]>, ways = OPEN, from = landing()): Walker {
  let walker = from;
  for (const [x, z] of route) {
    walker = walkTo(walker, x, z, ways);
    expect(Math.hypot(walker.x - x, walker.z - z), `stuck before ${x}, ${z}`).toBeLessThan(0.15);
  }
  return walker;
}

/** Every cell, as "x,z", walkable from `start` through `WALKS_THROUGH`. */
function walkableFrom(walls: readonly string[], start: { x: number; z: number }): Set<string> {
  const seen = new Set([`${start.x},${start.z}`]);
  const queue = [start];
  while (queue.length) {
    const { x, z } = queue.shift()!;
    for (const [dx, dz] of NEIGHBOURS) {
      const next = { x: x + dx, z: z + dz };
      const key = `${next.x},${next.z}`;
      if (!WALKS_THROUGH.has(walls[next.z]?.[next.x]) || seen.has(key)) continue;
      seen.add(key);
      queue.push(next);
    }
  }
  return seen;
}

const floorCells = (walls: readonly string[]) =>
  walls.flatMap((row, z) => [...row].flatMap((char, x) => (char === '.' ? [{ x, z }] : [])));

/** Floor, the service door, the sliding doors that open for anyone, the armoury's once released, the lift's (#232). */
const WALKS_THROUGH = new Set(['.', 'S', 'P', ARMOURY_DOOR, 'F']);

const landing = (): Walker => ({ x: SHIP_DECK.wake.x, z: SHIP_DECK.wake.z, vx: 0, vz: 0 });
const [serviceDoor] = findCells(SHIP_DECK.walls, 'S');
const toWorld = (x: number, z: number) => ({ x: offset.x + x, z: offset.z + z });

describe('the ship deck under the vent', () => {
  it('has its ceiling hatch right under the drop grate, and a skylight under the bolted one', () => {
    const drop = floorGrateCentre(vent, 'o')!;
    expect(toWorld(hatch.x, hatch.z).x).toBeCloseTo(drop.x);
    expect(toWorld(hatch.x, hatch.z).z).toBeCloseTo(drop.z);
    const peek = floorGrateCentre(vent, 'g')!;
    const [skylight] = SHIP_DECK.skylights!;
    expect(toWorld(skylight.x, skylight.z).x).toBeCloseTo(peek.x);
    expect(toWorld(skylight.x, skylight.z).z).toBeCloseTo(peek.z);
    expect(offset.y).toBeCloseTo(vent.floor - SHIP_DECK_DROP);
    // Its walls stop below the duct floor, and its ceiling clear of the lab's floor: nothing flickers between them.
    expect(offset.y + REAL_WORLD_WALL_HEIGHT).toBeLessThan(vent.floor - 0.05);
    expect(offset.y + REAL_WORLD_WALL_HEIGHT).toBeLessThan(-0.1);
  });

  it('puts the corridor right under the bolted grate, lit there, with the researcher’s glimpse along it', () => {
    const [skylight] = SHIP_DECK.skylights!;
    expect(cellAt(SHIP_DECK.walls, skylight.x, skylight.z)).toBe('.');
    // The corridor runs north–south: walls either side of the grate, floor along it.
    expect(isSolidAt(SHIP_DECK.walls, skylight.x - REAL_WORLD_CELL, skylight.z)).toBe(true);
    expect(isSolidAt(SHIP_DECK.walls, skylight.x + REAL_WORLD_CELL, skylight.z)).toBe(true);
    for (let along = GLIMPSE.start; along <= GLIMPSE.end; along += 0.5) {
      expect(isSolidAt(SHIP_DECK.walls, skylight.x + 0.5, skylight.z + along)).toBe(false);
    }
    const lit = SHIP_DECK.strips!.some(
      (strip) => Math.hypot(strip.x - skylight.x, strip.z - (skylight.z + GLIMPSE.stop)) < 1.2
    );
    expect(lit).toBe(true);
    // No strip hangs in the skylight.
    for (const strip of SHIP_DECK.strips!) {
      const clear =
        Math.abs(strip.x - skylight.x) > VENT_CELL / 2 + 0.8 || Math.abs(strip.z - skylight.z) > VENT_CELL / 2 + 0.2;
      expect(clear).toBe(true);
    }
  });

  it('lands Danilo under the hatch, on clear floor', () => {
    const { x, z } = SHIP_DECK.wake;
    expect({ x, z }).toEqual({ x: hatch.x, z: hatch.z });
    expect(isSolidAt(SHIP_DECK.walls, x, z)).toBe(false);
    for (const footprint of footprintsOf(SHIP_DECK)) {
      expect(distanceTo(footprint, x, z)).toBeGreaterThan(REAL_WORLD_PLAYER_RADIUS + VENT_CELL / 2);
    }
  });

  it('keeps the walker in the storeroom while the service door is shut', () => {
    const atDoor = walkTo(landing(), serviceDoor.x - 5, serviceDoor.z);
    expect(atDoor.x).toBeGreaterThan(serviceDoor.x + REAL_WORLD_CELL / 2);
    const aim = { x: atDoor.x + 1, y: REAL_WORLD_EYE_HEIGHT, z: atDoor.z, yaw: Math.PI / 2, pitch: -0.1 };
    expect(aimedFixture(SHIP_DECK, aim, { grate: true, dropGrate: true, serviceDoor: false })).toBe('serviceDoor');
    expect(aimedFixture(SHIP_DECK, aim, { grate: true, dropGrate: true, serviceDoor: true })).toBeNull();
  });

  it('walks out through the open door into the corridor', () => {
    const out = walkTo(landing(), serviceDoor.x - 3, serviceDoor.z, OPEN);
    expect(out.x).toBeCloseTo(serviceDoor.x - 3, 1);
  });

  it('is laid out with every floor cell reachable and nothing drawn next to the gaps between rooms', () => {
    const { walls } = SHIP_DECK;
    const start = { x: Math.floor(hatch.x / REAL_WORLD_CELL), z: Math.floor(hatch.z / REAL_WORLD_CELL) };
    const reached = walkableFrom(walls, start);
    for (const cell of floorCells(walls)) {
      expect(reached.has(`${cell.x},${cell.z}`), `cell ${cell.x},${cell.z} cut off`).toBe(true);
      const opensOntoNothing = NEIGHBOURS.some(([dx, dz]) => walls[cell.z + dz]?.[cell.x + dx] === ' ');
      expect(opensOntoNothing, `floor ${cell.x},${cell.z} opens onto nothing`).toBe(false);
    }
  });

  it('keeps furniture out of the walls', () => {
    for (const footprint of footprintsOf(SHIP_DECK)) {
      expect(isSolidAt(SHIP_DECK.walls, footprint.x, footprint.z)).toBe(false);
    }
  });

  it('is stocked like the rooms it is: a cleaners’ closet, a break room, a laundry, a security post', () => {
    const kinds = new Set(SHIP_DECK.furniture.map((piece) => piece.kind));
    for (const kind of [
      'lampShelf',
      'supplyShelf',
      'mopBucket',
      'drums',
      'cleanerBot',
      'messTable',
      'vending',
      'washer',
      'dryerStack',
      'foldingTable',
      'linenLine',
      'coatRack',
      'lockers',
      'securityDesk'
    ] as const) {
      expect(kinds.has(kind)).toBe(true);
    }
    expect(findCells(SHIP_DECK.walls, 'A')).toHaveLength(1);
  });

  it('hangs the laundry’s sheets so nobody sees down its length', () => {
    expect(hasLineOfSight(SHIP_DECK, false, { x: 6, z: 15 }, { x: 6, z: 30 })).toBe(false);
    expect(hasLineOfSight(SHIP_DECK, false, { x: 7.5, z: 15 }, { x: 4.5, z: 30 })).toBe(false);
  });

  it('has more than one way from the storeroom to the armoury: down the corridor, or round through the laundry', () => {
    const armoury = ARMOURY_FRONT;
    const corridor = [
      [17, 22.5],
      [13.5, 22.5],
      [13.5, 37],
      [armoury.x, armoury.z]
    ] as const;
    const laundry = [
      [17, 22.5],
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
      [4.5, 41],
      [armoury.x, armoury.z]
    ] as const;
    walkRoute(corridor);
    walkRoute(laundry);
  });
});

describe('the camera corridor past the security post (#188)', () => {
  const [locked] = findCells(SHIP_DECK.walls, 'L');
  const bulkheadDoor = findCells(SHIP_DECK.walls, 'P').find(({ x, z }) => x === 34.5 && z === 49.5)!;

  it('runs from a sliding door in the post’s corner, past the cameras, through the checkpoint and the ops room to the pilot seat (#213)', () => {
    const walker = walkRoute([
      [17, 22.5],
      [13.5, 22.5],
      [13.5, 37],
      [4.8, 40.8],
      [4.5, 46.5],
      [4.5, 49.5],
      [bulkheadDoor.x - 2, bulkheadDoor.z],
      // Through the bulkhead door, the checkpoint, the bridge door, the ops room, the cockpit door.
      [bulkheadDoor.x + 4, bulkheadDoor.z],
      [52.5, 49.5],
      [61.5, 49.5]
    ]);
    // Up against the pilot seat, before the window.
    const stopped = walkTo(walker, 70, 49.5, OPEN);
    expect(stopped.x).toBeLessThan(63);
    expect(cellAt(SHIP_DECK.walls, 67.5, 49.5)).toBe('W');
  });

  it('goes the side way round: from the checkpoint’s corner along the pod corridor into the cockpit (#213)', () => {
    // From just inside the bulkhead door.
    const inside: Walker = { x: 37.4, z: 49.5, vx: 0, vz: 0 };
    walkRoute(
      [
        [43.5, 47],
        [43.5, 40.5],
        [64.5, 40.5],
        [64.5, 46.3],
        [61.5, 46.5]
      ],
      OPEN,
      inside
    );
  });

  it('puts the escape pods’ hatches along the pod corridor’s north wall, one in front of each pod (#213)', () => {
    const hatches = findCells(SHIP_DECK.walls, 'E');
    expect(hatches.map(({ x }) => x)).toEqual(DECK_ESCAPE.bridge.pods.map(({ x }) => x));
    for (const [i, hatch] of hatches.entries()) {
      const pod = DECK_ESCAPE.bridge.pods[i];
      expect(pod.z - hatch.z).toBeLessThan(REAL_WORLD_CELL);
      expect(isSolidAt(SHIP_DECK.walls, pod.x, pod.z)).toBe(false);
    }
  });

  it('has a side room behind a locked door that only opens from the terminal: it stops sight, hearing and walking', () => {
    expect(locked).toBeDefined();
    const corridor = { x: locked.x, z: locked.z - REAL_WORLD_CELL };
    const sideRoom = { x: locked.x, z: locked.z + REAL_WORLD_CELL };
    expect(hasLineOfSight(SHIP_DECK, true, corridor, sideRoom)).toBe(false);
    expect(hasLineOfSight(unlocked(SHIP_DECK), true, corridor, sideRoom)).toBe(true);
    const noise = { ...sideRoom, reach: 8 };
    expect(hears(SHIP_DECK.walls, corridor, noise, true)).toBe(false);
    expect(hears(unlocked(SHIP_DECK).walls, corridor, noise, true)).toBe(true);
    const start: Walker = { ...corridor, vx: 0, vz: 0 };
    const step = (room: typeof SHIP_DECK) => {
      let walker = start;
      for (let t = 0; t < 2; t += DT)
        walker = stepWalker(room, walker, { forward: 1, strafe: 0, yaw: Math.PI }, DT, OPEN);
      return walker;
    };
    expect(step(SHIP_DECK).z).toBeLessThan(locked.z - REAL_WORLD_CELL / 2);
    expect(step(unlocked(SHIP_DECK)).z).toBeGreaterThan(locked.z + 1);
    // The same room every time: what's worked out per room is worked out once.
    expect(unlocked(SHIP_DECK)).toBe(unlocked(SHIP_DECK));
  });
});

describe('the bridge checkpoint’s furniture (#213)', () => {
  /** In the checkpoint, past the spine. */
  const inCheckpoint = (piece: { x: number; z: number }) => piece.x > 36 && piece.x < 45 && piece.z > 45;
  const at = (kind: string) => SHIP_DECK.furniture.find((piece) => piece.kind === kind && inCheckpoint(piece))!;
  const without = (kind: string): RealWorldRoom => ({
    ...SHIP_DECK,
    furniture: SHIP_DECK.furniture.filter((piece) => piece.kind !== kind || !inCheckpoint(piece))
  });
  /** How close Danilo gets to a piece's middle, walking straight at it from the walkway. */
  const closest = (room: RealWorldRoom, to: { x: number; z: number }) => {
    const from = { x: to.x, z: 49.5 };
    const yaw = Math.atan2(-(to.x - from.x), -(to.z - from.z));
    let walker: Walker = { ...from, vx: 0, vz: 0 };
    for (let t = 0; t < 3; t += DT) walker = stepWalker(room, walker, { forward: 1, strafe: 0, yaw }, DT, OPEN);
    return Math.hypot(walker.x - to.x, walker.z - to.z);
  };

  it.each(['weaponRack', 'coffeeStation', 'visitorBench', 'securityDesk'])('%s stops feet', (kind) => {
    const piece = at(kind);
    expect(closest(SHIP_DECK, piece)).toBeGreaterThan(closest(without(kind), piece) + 0.2);
  });

  it('the weapon rack stands taller than eye height: it stops sight; the coffee station is seen over', () => {
    const eye = { x: 38, z: 49.5 };
    // Inside the rack's own footprint, against the wall behind it.
    const behindRack = { x: 38, z: 45.15 };
    expect(hasLineOfSight(SHIP_DECK, true, eye, behindRack)).toBe(false);
    expect(hasLineOfSight(without('weaponRack'), true, eye, behindRack)).toBe(true);
    expect(hasLineOfSight(SHIP_DECK, true, { x: 41.2, z: 49.5 }, { x: 41.2, z: 45.15 })).toBe(true);
  });
});

describe('the ops room’s glass and furniture (#214)', () => {
  /** The ops room's north wall, its glass (or `as` in its place). */
  const glazed = (as: string): RealWorldRoom => ({
    ...SHIP_DECK,
    walls: SHIP_DECK.walls.map((row, i) => (i === 14 ? row.replace('GGG', as.repeat(3)) : row))
  });
  const opsRoom = { x: 52.5, z: 47.5 };
  const corridor = { x: 52.5, z: 40.5 };
  // Inside the glass's own cell, its corridor half.
  const inGlass = { x: 52.5, z: 42.6 };

  it('glazes the ops room’s north wall onto the pod corridor', () => {
    expect([49.5, 52.5, 55.5].map((x) => cellAt(SHIP_DECK.walls, x, 43.5))).toEqual(['G', 'G', 'G']);
  });

  it('lets sight through, where a wall wouldn’t', () => {
    expect(hasLineOfSight(SHIP_DECK, true, opsRoom, inGlass)).toBe(true);
    expect(hasLineOfSight(SHIP_DECK, true, opsRoom, corridor)).toBe(true);
    expect(hasLineOfSight(glazed('#'), true, opsRoom, inGlass)).toBe(false);
  });

  it('stops hearing and feet, where open floor wouldn’t', () => {
    const noise = { ...opsRoom, reach: 8 };
    expect(hears(SHIP_DECK.walls, inGlass, noise, true)).toBe(false);
    expect(hears(glazed('.').walls, inGlass, noise, true)).toBe(true);
    const walk = (room: RealWorldRoom) => {
      let walker: Walker = { ...corridor, vx: 0, vz: 0 };
      for (let t = 0; t < 3; t += DT)
        walker = stepWalker(room, walker, { forward: 1, strafe: 0, yaw: Math.PI }, DT, OPEN);
      return walker.z;
    };
    // Up to the pane, down the middle of the glass cells (z 42–45), and no further.
    expect(walk(SHIP_DECK)).toBeLessThan(43.5 - PANE_HALF);
    expect(walk(SHIP_DECK)).toBeGreaterThan(42);
    expect(walk(glazed('.'))).toBeGreaterThan(44);
  });

  const at = (kind: string) => SHIP_DECK.furniture.find((piece) => piece.kind === kind)!;
  const without = (kind: string): RealWorldRoom => ({
    ...SHIP_DECK,
    furniture: SHIP_DECK.furniture.filter((piece) => piece.kind !== kind)
  });
  /** How close Danilo gets to a piece's middle, walking straight at it from `from`. */
  const closest = (room: RealWorldRoom, to: { x: number; z: number }, from: { x: number; z: number }) => {
    const yaw = Math.atan2(-(to.x - from.x), -(to.z - from.z));
    let walker: Walker = { ...from, vx: 0, vz: 0 };
    for (let t = 0; t < 3; t += DT) walker = stepWalker(room, walker, { forward: 1, strafe: 0, yaw }, DT, OPEN);
    return Math.hypot(walker.x - to.x, walker.z - to.z);
  };

  it.each([
    ['commsConsole', { x: 50.5, z: 50 }],
    ['captainsChair', { x: 52.5, z: 52.3 }],
    ['emergencySuits', { x: 44.5, z: 41.5 }]
  ] as const)('%s stops feet', (kind, from) => {
    const piece = at(kind);
    expect(closest(SHIP_DECK, piece, from)).toBeGreaterThan(closest(without(kind), piece, from) + 0.2);
  });

  it('the emergency suits stand taller than eye height: they stop sight; the captain’s chair and comms are seen over', () => {
    const behindSuits = { x: 44.5, z: 39.15 };
    const eye = { x: 44.5, z: 41.5 };
    expect(hasLineOfSight(SHIP_DECK, true, eye, behindSuits)).toBe(false);
    expect(hasLineOfSight(without('emergencySuits'), true, eye, behindSuits)).toBe(true);
    expect(hasLineOfSight(SHIP_DECK, true, { x: 53, z: 52.3 }, { x: 56.6, z: 52.3 })).toBe(true);
    expect(hasLineOfSight(SHIP_DECK, true, { x: 50.5, z: 50 }, { x: 50.5, z: 53.85 })).toBe(true);
  });
});

describe('the spine’s shut doors (#211)', () => {
  // Each door with the floor in front of it and which way it faces from there (dx, dz: a cell's step).
  const doors = [
    { name: 'the west cabin', door: { x: 25.5, z: 43.5 }, dx: 0, dz: -1 },
    { name: 'the east cabin', door: { x: 28.5, z: 43.5 }, dx: 0, dz: -1 },
    { name: 'the captain’s', door: { x: 31.5, z: 46.5 }, dx: 1, dz: 0 }
  ];

  it.each(doors)('shuts $name: it stops walking, sight and hearing, doors open or not', ({ door, dx, dz }) => {
    const front = { x: door.x - dx * REAL_WORLD_CELL, z: door.z - dz * REAL_WORLD_CELL };
    // Just behind it, in its own cell: what's past it is void or wall, which would stop everything anyway.
    const beyond = { x: door.x + dx * 1.2, z: door.z + dz * 1.2 };
    expect(cellAt(SHIP_DECK.walls, door.x, door.z)).toBe('D');
    expect(isSolidAt(SHIP_DECK.walls, front.x, front.z)).toBe(false);
    for (const doorsOpen of [false, true]) {
      expect(hasLineOfSight(SHIP_DECK, doorsOpen, front, beyond)).toBe(false);
      expect(hears(SHIP_DECK.walls, front, { ...beyond, reach: 8 }, doorsOpen)).toBe(false);
    }
    // Walked straight at it, Danilo stops at its face (the deck bare, so it's the door that stops him: the
    // drone pad and the hamper stand in front of some).
    const bare = { ...SHIP_DECK, furniture: [] };
    let walker: Walker = { ...front, vx: 0, vz: 0 };
    for (let t = 0; t < 3; t += DT)
      walker = stepWalker(bare, walker, { forward: 1, strafe: 0, yaw: Math.atan2(-dx, -dz) }, DT, OPEN);
    const along = (walker.x - door.x) * dx + (walker.z - door.z) * dz;
    expect(along).toBeLessThanOrEqual(-REAL_WORLD_CELL / 2 - REAL_WORLD_PLAYER_RADIUS + 0.01);
    expect(along).toBeGreaterThan(-REAL_WORLD_CELL / 2 - REAL_WORLD_PLAYER_RADIUS - 0.1);
  });
});

describe('the freight lift’s doors (#232)', () => {
  const door = { x: 19.5, z: 13.5 };
  const front = { x: door.x - REAL_WORLD_CELL, z: door.z };
  const inside = { x: 24, z: 13.5 };

  it('shut, stop walking, sight and hearing into the car', () => {
    expect(cellAt(SHIP_DECK.walls, door.x, door.z)).toBe('F');
    const deck = deckRoom(DECK_ESCAPE, startEscape(DECK_ESCAPE));
    expect(isSolidAt(deck.walls, door.x, door.z, true)).toBe(true);
    expect(hasLineOfSight(deck, true, front, inside)).toBe(false);
    expect(hears(deck.walls, front, { ...inside, reach: 8 }, true)).toBe(false);
  });

  it('open at the deck, are a doorway into the car', () => {
    const escape = startEscape(DECK_ESCAPE);
    const open = deckRoom(DECK_ESCAPE, { ...escape, lift: { ...escape.lift, doors: 'open' } });
    expect(isSolidAt(open.walls, door.x, door.z)).toBe(false);
    expect(hasLineOfSight(open, false, front, inside)).toBe(true);
    // Open upstairs, they're shut down here.
    const upstairs = { ...escape.lift, floor: 'upper' as const, doors: 'open' as const };
    expect(isSolidAt(deckRoom(DECK_ESCAPE, { ...escape, lift: upstairs }).walls, door.x, door.z)).toBe(true);
  });

  it('lead into a car the same size as upstairs', () => {
    const [deck, upper] = [DECK_ESCAPE.lift.deck.car, DECK_ESCAPE.lift.upper.car];
    expect(deck.x1 - deck.x0).toBe(upper.x1 - upper.x0);
    expect(deck.z1 - deck.z0).toBe(upper.z1 - upper.z0);
    expect(SHIP_DECK.liftCar).toEqual(deck);
    expect(LAB_ROOM.liftCar).toEqual(upper);
  });
});

describe('the armoury’s door (#212)', () => {
  // In the security post's north-east corner, opening east into the armoury.
  const door = { x: 19.5, z: 37.5 };
  const front = { x: door.x - REAL_WORLD_CELL, z: door.z };
  // In the door's own cell, its far half: past it is the armoury, which a wall wouldn't stop either.
  const beyond = { x: door.x + 1.2, z: door.z };
  const shut = deckRoom(DECK_ESCAPE, startEscape(DECK_ESCAPE));
  const released = deckRoom(DECK_ESCAPE, { ...startEscape(DECK_ESCAPE), cageOpen: true });

  /** Danilo walked straight east at it from the post: how far he gets. */
  const walkAt = (room: RealWorldRoom) => {
    let walker: Walker = { ...front, vx: 0, vz: 0 };
    for (let t = 0; t < 3; t += DT)
      walker = stepWalker({ ...room, furniture: [] }, walker, { forward: 1, strafe: 0, yaw: -Math.PI / 2 }, DT, OPEN);
    return walker.x;
  };

  it('is the one armoury door, in the post’s north-east corner', () => {
    expect(findCells(SHIP_DECK.walls, ARMOURY_DOOR)).toEqual([door]);
    expect(isSolidAt(SHIP_DECK.walls, front.x, front.z)).toBe(false);
  });

  it('stops walking, sight and hearing while it’s locked, doors open or not', () => {
    for (const doorsOpen of [false, true]) {
      expect(hasLineOfSight(shut, doorsOpen, front, beyond)).toBe(false);
      expect(hears(shut.walls, front, { ...beyond, reach: 8 }, doorsOpen)).toBe(false);
    }
    expect(walkAt(shut)).toBeLessThanOrEqual(door.x - REAL_WORLD_CELL / 2 - REAL_WORLD_PLAYER_RADIUS + 0.01);
  });

  it('lets all three through once the desk’s release button has opened it', () => {
    expect(hasLineOfSight(released, false, front, beyond)).toBe(true);
    expect(hears(released.walls, front, { ...beyond, reach: 8 }, false)).toBe(true);
    expect(walkAt(released)).toBeGreaterThan(door.x + REAL_WORLD_CELL / 2);
  });

  it('opens only for the release button, and the terminal’s door switch opens only the service passage', () => {
    const hacked = deckRoom(DECK_ESCAPE, { ...startEscape(DECK_ESCAPE), lockedDoorOpen: true });
    expect(cellAt(hacked.walls, door.x, door.z)).toBe(ARMOURY_DOOR);
    expect(findCells(released.walls, 'L')).toHaveLength(1);
  });
});

describe('each room’s wall finish', () => {
  const WEST = [-1, 0] as const;
  const EAST = [1, 0] as const;

  it('stops at the rib in the corridor’s mouth, where the plain corridor wall carries on', () => {
    // The mouth of the corridor out of the security post: only the half towards the post (+z).
    expect(finishSpan(SHIP_DECK, 13.5, 34.5, WEST)).toBe(1);
    expect(finishSpan(SHIP_DECK, 13.5, 34.5, EAST)).toBe(1);
  });

  it('covers the whole face along a room’s own walls, and beside a sliding door', () => {
    expect(finishSpan(SHIP_DECK, 4.5, 37.5, WEST)).toBe(0);
    // The laundry's last cell, the sliding door into the security post just south.
    expect(finishSpan(SHIP_DECK, 4.5, 31.5, WEST)).toBe(0);
  });
});
