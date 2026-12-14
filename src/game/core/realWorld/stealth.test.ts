import { describe, expect, it } from 'vitest';
import { camerasOn, deckRoom, floorRoom, startEscape, type Escape } from './escape';
import {
  ARMOURY_DOOR,
  autoDoorsOf,
  findCells,
  isSolidAt,
  LAB_ROOM,
  unlocked,
  type RealWorldRoom,
  type Strip
} from './labRoom';
import { CALM, type AlertLevel } from './shipAlert';
import { DECK_ESCAPE, SHIP_DECK } from './shipDeck';
import {
  beaconsOf,
  clarity,
  underAlarm,
  visibility,
  hasLineOfSight,
  lightAt,
  noticeRate,
  SIGHT,
  sightFan,
  sightRange,
  STEALTH,
  STRIP,
  stripLight,
  visibilityAt,
  visibilityOf
} from './stealth';

const NORTH = 0;
const SOUTH = Math.PI;
const [serviceDoor] = findCells(SHIP_DECK.walls, 'S');

describe('light and shadow on the deck', () => {
  it('is fully lit under a strip and dark between the corridor’s pools', () => {
    // The armoury's light is on only with its door open (#212).
    const open = unlocked(SHIP_DECK, ARMOURY_DOOR);
    for (const strip of SHIP_DECK.strips!) expect(lightAt(open, strip.x, strip.z)).toBeCloseTo(1);
    expect(lightAt(SHIP_DECK, 13.5, 17.5)).toBeLessThan(0.3);
    expect(lightAt(SHIP_DECK, 13.5, 29.5)).toBeLessThan(0.3);
    expect(lightAt(SHIP_DECK, 40, 40)).toBeCloseTo(STEALTH.ambient);
  });

  it('throws a pool the strip’s own shape: further along it than across it', () => {
    const along = stripLight(STRIP.length / 2 + 1, 0);
    const across = stripLight(0, STRIP.length / 2 + 1);
    expect(along).toBeGreaterThan(across);
    expect(stripLight(STRIP.length / 2, 0)).toBe(1);
  });

  it('fades off gradually, not lit-or-not: each step out you’re a little harder to see', () => {
    const steps = [0.5, 1, 1.5, 2, 2.5].map((out) => stripLight(0, STRIP.width / 2 + out));
    for (let i = 1; i < steps.length; i++) expect(steps[i]).toBeLessThan(steps[i - 1]);
    expect(steps.filter((light) => light > 0.1 && light < 0.9).length).toBeGreaterThanOrEqual(3);
  });

  it('an emergency floor light throws a small pool: full right by it, dark a step and a half off, where a strip still lights (#214)', () => {
    const BARE: RealWorldRoom = {
      walls: ['#######', '#.....#', '#.....#', '#.....#', '#.....#', '#.....#', '#######'],
      furniture: [],
      wake: { x: 10.5, z: 10.5, yaw: 0 }
    };
    const lit = (strip: Strip) => (dz: number) => lightAt({ ...BARE, strips: [strip] }, 10.5, 10.5 + dz);
    const floor = lit({ x: 10.5, z: 10.5, emergency: true });
    const ceiling = lit({ x: 10.5, z: 10.5 });
    expect(floor(0)).toBe(1);
    expect(floor(0.3)).toBe(1);
    expect(floor(1.6)).toBeCloseTo(STEALTH.ambient);
    expect(ceiling(1.6)).toBeGreaterThan(0.5);
    for (const dz of [0.5, 0.8, 1.1]) expect(floor(dz)).toBeLessThan(ceiling(dz));
  });

  it('keeps the storeroom’s doorway and the corridor’s nook in the dark: places to hide', () => {
    expect(visibilityAt(SHIP_DECK, serviceDoor.x, serviceDoor.z)).toBeLessThan(STEALTH.dim);
    expect(visibilityAt(SHIP_DECK, 16.6, 31.5)).toBeLessThan(STEALTH.dim);
  });
});

describe('the alarm’s emergency light (#268)', () => {
  const ALARM = underAlarm(SHIP_DECK);
  /** The washroom's doorway off the corridor, a step in from its sliding door. */
  const WASHROOM_DOOR = { x: 19.5, z: 31.5 };
  const BY_THE_DOOR = { x: WASHROOM_DOOR.x - 1.2, z: WASHROOM_DOOR.z };

  it('puts a beacon over every sliding door, on both floors', () => {
    expect(beaconsOf(SHIP_DECK)).toEqual(autoDoorsOf(SHIP_DECK.walls));
    expect(beaconsOf(SHIP_DECK)).toContainEqual(expect.objectContaining(WASHROOM_DOOR));
    expect(beaconsOf(LAB_ROOM).length).toBeGreaterThan(0);
  });

  it('lights a doorway that is dark when calm: the beacons light it for whoever looks, not only as drawn', () => {
    const darkDoorways = beaconsOf(SHIP_DECK).filter(({ x, z }) => lightAt(SHIP_DECK, x, z) <= STEALTH.darkLight);
    expect(darkDoorways.length).toBeGreaterThan(3);
    for (const { x, z } of darkDoorways) expect(lightAt(ALARM, x, z)).toBe(1);
    expect(lightAt(SHIP_DECK, BY_THE_DOOR.x, BY_THE_DOOR.z)).toBeLessThan(STEALTH.darkLight);
    expect(lightAt(ALARM, BY_THE_DOOR.x, BY_THE_DOOR.z)).toBe(1);
  });

  it('leaves fewer shadows, not none: the corridor between the doors stays dark', () => {
    for (const [x, z] of [
      [13.5, 17.5],
      [13.5, 29.5]
    ])
      expect(lightAt(ALARM, x, z)).toBeCloseTo(lightAt(SHIP_DECK, x, z));
    expect(visibilityAt(ALARM, 13.5, 29.5)).toBeLessThan(STEALTH.dim);
  });

  it('is what an alien sees by: past its dark sight, a doorway hides you when calm and gives you away on alarm', () => {
    const eye = { x: 13.5, z: WASHROOM_DOOR.z, yaw: -Math.PI / 2 };
    expect(BY_THE_DOOR.x - eye.x).toBeGreaterThan(SIGHT.researcher.darkSight);
    expect(noticeRate(SHIP_DECK, false, 'researcher', eye, BY_THE_DOOR)).toBe(0);
    expect(noticeRate(ALARM, false, 'researcher', eye, BY_THE_DOOR)).toBeGreaterThan(0);
  });

  it('is one room each time, its doors as they stand', () => {
    expect(underAlarm(SHIP_DECK)).toBe(ALARM);
    expect(underAlarm(ALARM)).toBe(ALARM);
    expect(unlocked(ALARM, ARMOURY_DOOR).alarmLit).toBe(true);
  });
});

describe('the ship as it stands, by its alert (#268)', () => {
  const at = (level: AlertLevel): Escape => ({ ...startEscape(DECK_ESCAPE), shipAlert: { ...CALM, level } });

  it('has the beacons on, on both floors, only on alarm', () => {
    for (const level of ['calm', 'alert'] as const) {
      expect(deckRoom(DECK_ESCAPE, at(level)).alarmLit).toBeFalsy();
      expect(floorRoom(DECK_ESCAPE, at(level), 'upper').alarmLit).toBeFalsy();
    }
    expect(deckRoom(DECK_ESCAPE, at('alarm')).alarmLit).toBe(true);
    expect(floorRoom(DECK_ESCAPE, at('alarm'), 'upper').alarmLit).toBe(true);
    expect(camerasOn(DECK_ESCAPE, at('alarm'), 'upper').room.alarmLit).toBe(true);
  });
});

describe('being seen', () => {
  const eye = { x: 13.5, z: 20.6, yaw: SOUTH };

  it('sees you far off in the light, only a few steps in the dark', () => {
    expect(noticeRate(SHIP_DECK, false, 'researcher', eye, { x: 13.5, z: 26.7 })).toBeGreaterThan(0);
    expect(
      noticeRate(SHIP_DECK, false, 'researcher', eye, { x: 13.5, z: 20.6 + SIGHT.researcher.darkSight + 0.5 })
    ).toBe(0);
    expect(
      noticeRate(
        SHIP_DECK,
        false,
        'researcher',
        { ...eye, z: 29.5 - SIGHT.researcher.darkSight + 0.3 },
        { x: 13.5, z: 29.5 }
      )
    ).toBeGreaterThan(0);
  });

  it('makes you out in the dark if you stand right in front of it, but slowly', () => {
    const dark = { x: 13.5, z: 29.5 };
    expect(lightAt(SHIP_DECK, dark.x, dark.z)).toBeLessThan(0.3);
    expect(sightRange('officer', 0)).toBe(SIGHT.officer.darkSight);
    const inDark = noticeRate(SHIP_DECK, false, 'researcher', { ...eye, z: dark.z - 2 }, dark);
    const inLight = noticeRate(SHIP_DECK, false, 'researcher', { ...eye, z: 26.7 - 2 }, { x: 13.5, z: 26.7 });
    expect(inDark).toBeGreaterThan(0);
    expect(inDark).toBeLessThan(inLight / 2);
  });

  it('fills faster the closer you are', () => {
    const near = noticeRate(SHIP_DECK, false, 'researcher', { ...eye, z: 24.7 }, { x: 13.5, z: 26.7 });
    const far = noticeRate(SHIP_DECK, false, 'researcher', eye, { x: 13.5, z: 26.7 });
    expect(near).toBeGreaterThan(far);
  });

  it('only sees ahead, unless you’re right in its way', () => {
    expect(noticeRate(SHIP_DECK, false, 'researcher', { ...eye, yaw: NORTH }, { x: 13.5, z: 26.7 })).toBe(0);
    expect(noticeRate(SHIP_DECK, false, 'researcher', { ...eye, yaw: NORTH }, { x: 13.5, z: 21.2 })).toBeGreaterThan(0);
  });

  it('can’t see through walls, a shut door, or tall furniture', () => {
    const inStore = { x: serviceDoor.x + 2.5, z: serviceDoor.z };
    const outside = { x: 13.5, z: serviceDoor.z };
    expect(hasLineOfSight(SHIP_DECK, false, outside, inStore)).toBe(false);
    expect(hasLineOfSight(SHIP_DECK, true, outside, inStore)).toBe(true);
    // Through the corridor wall into the laundry.
    expect(hasLineOfSight(SHIP_DECK, true, outside, { x: 6, z: serviceDoor.z })).toBe(false);
    // The coat rack in the laundry.
    expect(hasLineOfSight(SHIP_DECK, true, { x: 6, z: 20 }, { x: 10.5, z: 20 })).toBe(false);
  });
});

describe('one visibility rule, both ways (#266)', () => {
  /** A long, bare hall, east–west: an officer at its west end, facing east down it. */
  const HALL: RealWorldRoom = {
    walls: ['############', '#..........#', '#..........#', '#..........#', '############'],
    furniture: [],
    wake: { x: 4.5, z: 7.5, yaw: 0 }
  };
  const EAST = -Math.PI / 2;
  const officer = { x: 6, z: 7.5, yaw: EAST };
  const lightOver = (...at: Array<{ x: number; z: number }>): RealWorldRoom => ({ ...HALL, strips: at });
  /** Each side's look at the other: the officer's at Danilo, Danilo's at the officer (how clearly he's drawn). */
  function looks(room: RealWorldRoom, danilo: { x: number; z: number }) {
    const apart = Math.hypot(danilo.x - officer.x, danilo.z - officer.z);
    return {
      officerSees: noticeRate(room, false, 'officer', officer, danilo) > 0,
      daniloSees: clarity('danilo', visibilityAt(room, officer.x, officer.z), apart) > 0
    };
  }

  it('a lit alien, Danilo in the dark: he sees it, it doesn’t see him (the stealth game)', () => {
    const danilo = { x: 11, z: 7.5 };
    const room = lightOver(officer);
    expect(lightAt(room, danilo.x, danilo.z)).toBeCloseTo(STEALTH.ambient);
    expect(looks(room, danilo)).toEqual({ officerSees: false, daniloSees: true });
    expect(clarity('danilo', visibilityAt(room, officer.x, officer.z), 5)).toBe(1);
  });

  it('both lit: each sees the other', () => {
    const danilo = { x: 11, z: 7.5 };
    expect(looks(lightOver(officer, danilo), danilo)).toEqual({ officerSees: true, daniloSees: true });
  });

  it('both dark: each makes the other out close up, and neither from across the room', () => {
    expect(looks(HALL, { x: 8, z: 7.5 })).toEqual({ officerSees: true, daniloSees: true });
    expect(looks(HALL, { x: 11, z: 7.5 })).toEqual({ officerSees: false, daniloSees: false });
  });

  it('is mostly even: about as far in the light, the aliens a little worse in the dark', () => {
    for (const kind of ['researcher', 'officer', 'camera'] as const) {
      expect(SIGHT[kind].darkSight).toBeLessThan(SIGHT.danilo.darkSight);
      expect(SIGHT.danilo.darkSight - SIGHT[kind].darkSight).toBeLessThanOrEqual(1.5);
      expect(SIGHT.danilo.range / SIGHT[kind].range).toBeLessThanOrEqual(1.5);
    }
  });

  it('fades someone in at the edge of sight: nothing past it, clear well inside it', () => {
    const range = sightRange('danilo', 0);
    expect(clarity('danilo', 0, range + 0.1)).toBe(0);
    expect(clarity('danilo', 0, range - STEALTH.edgeFade / 2)).toBeCloseTo(0.5);
    expect(clarity('danilo', 0, 0.5)).toBe(1);
    // The closer, the clearer.
    const steps = [3.5, 3, 2.5].map((d) => clarity('danilo', 0, d));
    for (let i = 1; i < steps.length; i++) expect(steps[i]).toBeGreaterThan(steps[i - 1]);
  });

  it('the eye agrees: shut exactly where everyone sees you only within their dark sight, open in full light', () => {
    const viewers = ['researcher', 'officer', 'camera', 'danilo'] as const;
    for (let light = STEALTH.ambient; light <= 1; light += 0.01) {
      const onlyDarkSight = viewers.every(
        (viewer) => sightRange(viewer, visibility(light)) === SIGHT[viewer].darkSight
      );
      const watchersOnlyDark = (['researcher', 'officer', 'camera'] as const).every(
        (kind) => sightRange(kind, visibility(light)) === SIGHT[kind].darkSight
      );
      if (visibility(light) < 1e-9) expect(onlyDarkSight).toBe(true);
      else expect(watchersOnlyDark).toBe(false);
    }
    expect(visibility(1)).toBe(1);
  });
});

describe('the shape of its sight', () => {
  it('stops at walls: looking along the corridor it reaches far, into a wall hardly at all', () => {
    const along = sightFan(SHIP_DECK, false, 'researcher', { x: 13.5, z: 20.6, yaw: SOUTH }, [], 8);
    expect(along[4]).toBeCloseTo(SIGHT.researcher.range);
    const atWall = sightFan(SHIP_DECK, false, 'researcher', { x: 13.5, z: 20.6, yaw: Math.PI / 2 }, [], 8);
    expect(Math.max(...atWall)).toBeLessThan(3);
  });

  it('stops at the sheets on the laundry’s drying lines', () => {
    const fan = sightFan(SHIP_DECK, false, 'researcher', { x: 4, z: 17.5, yaw: SOUTH }, [], 2);
    expect(fan[1]).toBeLessThan(3.5);
  });
});

describe('the laundry’s sliding door', () => {
  const [door] = findCells(SHIP_DECK.walls, 'P');
  const breakRoom = { x: door.x, z: door.z - 4 };
  const laundry = { x: door.x, z: door.z + 4 };

  it('hides one room from the other while it’s shut, and not once someone’s up at it', () => {
    expect(hasLineOfSight(SHIP_DECK, false, breakRoom, laundry)).toBe(false);
    expect(hasLineOfSight(SHIP_DECK, false, breakRoom, { x: door.x, z: door.z + 1.5 })).toBe(true);
  });

  it('lets anyone walk through', () => {
    expect(isSolidAt(SHIP_DECK.walls, door.x, door.z)).toBe(false);
  });
});

describe('natural light and graded visibility (#291)', () => {
  /** Two rooms side by side, a wall between them: a strip in the west one, by the wall. */
  const TWO_ROOMS: RealWorldRoom = {
    walls: ['#########', '#...#...#', '#...#...#', '#...#...#', '#########'],
    furniture: [],
    wake: { x: 4.5, z: 7.5, yaw: 0 },
    strips: [{ x: 10.5, z: 7.5 }]
  };
  /** The same, with a pane of interior glass for the wall. */
  const GLASS_WALL: RealWorldRoom = {
    ...TWO_ROOMS,
    walls: ['#########', '#...#...#', '#...G...#', '#...#...#', '#########']
  };
  /** The same, no wall at all. */
  const OPEN_ROOM: RealWorldRoom = {
    ...TWO_ROOMS,
    walls: ['#########', '#.......#', '#.......#', '#.......#', '#########']
  };
  /** Just past the wall, as far from the strip as the same spot in the open room. */
  const PAST_THE_WALL = { x: 13.6, z: 7.5 };

  it('falls off with distance: bright close by, a long dim tail, then nothing', () => {
    const out = [0.25, 0.75, 1.25, 1.75, 2.25, 2.75, 3.25].map((d) => stripLight(STRIP.length / 2 + d, 0));
    for (let i = 1; i < out.length; i++) expect(out[i]).toBeLessThan(out[i - 1]);
    expect(out[0]).toBe(1);
    // Past its core it falls quickly at first, then slowly: each step out loses less than the one before.
    const drops = out.slice(1).map((light, i) => out[i] - light);
    for (let i = 2; i < drops.length; i++) expect(drops[i]).toBeLessThan(drops[i - 1]);
    expect(stripLight(STRIP.length / 2 + STRIP.reach, 0)).toBe(0);
  });

  it('stops at a wall, not at glass: the room next door stays dark', () => {
    expect(lightAt(OPEN_ROOM, PAST_THE_WALL.x, PAST_THE_WALL.z)).toBeGreaterThan(STEALTH.darkLight);
    expect(lightAt(TWO_ROOMS, PAST_THE_WALL.x, PAST_THE_WALL.z)).toBeCloseTo(STEALTH.ambient);
    expect(lightAt(GLASS_WALL, PAST_THE_WALL.x, PAST_THE_WALL.z)).toBeCloseTo(
      lightAt(OPEN_ROOM, PAST_THE_WALL.x, PAST_THE_WALL.z)
    );
  });

  it('shades visibility smoothly walking out of a pool, not lit-or-not', () => {
    const walk = Array.from({ length: 12 }, (_, i) => visibilityAt(SHIP_DECK, 13.5, 26.7 + i * 0.25));
    for (let i = 1; i < walk.length; i++) expect(walk[i]).toBeLessThanOrEqual(walk[i - 1]);
    expect(walk[0]).toBe(1);
    expect(walk.filter((v) => v > 0.05 && v < 0.95).length).toBeGreaterThanOrEqual(4);
    // And no step jumps far: it's a shading, not a switch.
    for (let i = 1; i < walk.length; i++) expect(walk[i - 1] - walk[i]).toBeLessThan(0.3);
  });

  it('is one value for every watcher: detection range follows it from dark sight to full range', () => {
    for (const kind of ['researcher', 'officer', 'camera'] as const) {
      expect(sightRange(kind, 0)).toBe(SIGHT[kind].darkSight);
      expect(sightRange(kind, 1)).toBe(SIGHT[kind].range);
      let last = 0;
      for (let v = 0; v <= 1; v += 0.1) {
        expect(sightRange(kind, v)).toBeGreaterThanOrEqual(last);
        last = sightRange(kind, v);
      }
    }
    // A guard and a camera, the same distance off and facing him, both judge Danilo by the same spot's visibility.
    const danilo = { x: 13.5, z: 28.5 };
    const eye = { x: 13.5, z: danilo.z - 4, yaw: SOUTH };
    const visible = visibilityAt(SHIP_DECK, danilo.x, danilo.z);
    for (const kind of ['officer', 'camera'] as const)
      expect(noticeRate(SHIP_DECK, false, kind, eye, danilo) > 0).toBe(clarity(kind, visible, 4) > 0);
  });

  it('leaves the deck mostly in the dark it was drawn with, but with more shades in between', () => {
    let shaded = 0;
    let lit = 0;
    for (let z = 0.25; z < SHIP_DECK.walls.length * 3; z += 0.5)
      for (let x = 0.25; x < SHIP_DECK.walls[0].length * 3; x += 0.5) {
        if (isSolidAt(SHIP_DECK.walls, x, z)) continue;
        const v = visibilityAt(SHIP_DECK, x, z);
        if (v > 0) lit++;
        if (v > 0 && v < 0.8) shaded++;
      }
    // Of the floor any light reaches, a good share is in between: neither hidden nor in full view.
    expect(shaded / lit).toBeGreaterThan(0.4);
  });
});

describe('crouching (#304)', () => {
  const POOL = { x: 13.5, z: 26.7 };

  it('is one factor on the same visibility: less visible crouched, the light where he stands as ever', () => {
    for (const z of [26.7, 27.7, 28.2, 28.7, 29.5]) {
      const standing = visibilityAt(SHIP_DECK, 13.5, z);
      expect(visibilityOf(SHIP_DECK, { x: 13.5, z })).toBe(standing);
      expect(visibilityOf(SHIP_DECK, { x: 13.5, z, crouched: true })).toBeCloseTo(standing * STEALTH.crouched);
    }
  });

  it('hides him in a dim spot where standing there would give him away, to aliens and cameras alike', () => {
    // A dim spot just out of the corridor's pool: neither dark nor lit.
    let z = POOL.z;
    while (visibilityAt(SHIP_DECK, POOL.x, z) > 0.5) z += 0.05;
    const dim = { x: POOL.x, z };
    expect(visibilityAt(SHIP_DECK, dim.x, dim.z)).toBeGreaterThan(0.3);
    let looked = 0;
    for (const kind of ['researcher', 'officer', 'camera'] as const) {
      const standing = sightRange(kind, visibilityOf(SHIP_DECK, dim));
      const crouched = sightRange(kind, visibilityOf(SHIP_DECK, { ...dim, crouched: true }));
      // Looking from between the two ranges, back up the corridor, facing him.
      const eye = { x: dim.x, z: dim.z - (standing + crouched) / 2, yaw: SOUTH };
      if (isSolidAt(SHIP_DECK.walls, eye.x, eye.z)) continue;
      expect(noticeRate(SHIP_DECK, false, kind, eye, dim)).toBeGreaterThan(0);
      expect(noticeRate(SHIP_DECK, false, kind, eye, { ...dim, crouched: true })).toBe(0);
      looked++;
    }
    expect(looked).toBe(3);
  });

  it('still gives him away in full light: an alien a few steps off sees him crouched', () => {
    const eye = { x: POOL.x, z: POOL.z - 4, yaw: SOUTH };
    const crouched = { ...POOL, crouched: true };
    expect(visibilityOf(SHIP_DECK, crouched)).toBe(STEALTH.crouched);
    expect(noticeRate(SHIP_DECK, false, 'researcher', eye, crouched)).toBeGreaterThan(0);
  });

  it('is no cloak in the dark: right in front of one, they still make him out', () => {
    const dark = { x: 13.5, z: 29.5, crouched: true };
    expect(visibilityAt(SHIP_DECK, dark.x, dark.z)).toBeLessThan(0.05);
    const eye = { x: dark.x, z: dark.z - 2, yaw: SOUTH };
    expect(noticeRate(SHIP_DECK, false, 'researcher', eye, dark)).toBeGreaterThan(0);
  });
});
