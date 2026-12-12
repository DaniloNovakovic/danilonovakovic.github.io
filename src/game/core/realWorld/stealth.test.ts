import { describe, expect, it } from 'vitest';
import {
  ARMOURY_DOOR,
  distanceTo,
  findCells,
  footprintsOf,
  isSolidAt,
  unlocked,
  type RealWorldRoom,
  type Strip
} from './labRoom';
import { DECK_ESCAPE, SHIP_DECK } from './shipDeck';
import {
  clarity,
  exposure,
  hasLineOfSight,
  lightAt,
  noticeRate,
  SIGHT,
  sightFan,
  sightRange,
  STEALTH,
  STRIP,
  startGuard,
  stripLight,
  stepGuard,
  type Guard
} from './stealth';

const DT = 1 / 60;
const NORTH = 0;
const SOUTH = Math.PI;
const [researcher] = DECK_ESCAPE.guards;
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
    expect(lightAt(SHIP_DECK, serviceDoor.x, serviceDoor.z)).toBeLessThan(0.2);
    expect(lightAt(SHIP_DECK, 16.6, 31.5)).toBeLessThan(0.2);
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
    expect(sightRange('officer', STEALTH.ambient)).toBe(SIGHT.officer.darkSight);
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
      daniloSees: clarity('danilo', lightAt(room, officer.x, officer.z), apart) > 0
    };
  }

  it('a lit alien, Danilo in the dark: he sees it, it doesn’t see him (the stealth game)', () => {
    const danilo = { x: 11, z: 7.5 };
    const room = lightOver(officer);
    expect(lightAt(room, danilo.x, danilo.z)).toBeCloseTo(STEALTH.ambient);
    expect(looks(room, danilo)).toEqual({ officerSees: false, daniloSees: true });
    expect(clarity('danilo', lightAt(room, officer.x, officer.z), 5)).toBe(1);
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
    const range = sightRange('danilo', STEALTH.ambient);
    expect(clarity('danilo', STEALTH.ambient, range + 0.1)).toBe(0);
    expect(clarity('danilo', STEALTH.ambient, range - STEALTH.edgeFade / 2)).toBeCloseTo(0.5);
    expect(clarity('danilo', STEALTH.ambient, 0.5)).toBe(1);
    // The closer, the clearer.
    const steps = [3.5, 3, 2.5].map((d) => clarity('danilo', STEALTH.ambient, d));
    for (let i = 1; i < steps.length; i++) expect(steps[i]).toBeGreaterThan(steps[i - 1]);
  });

  it('the eye agrees: shut exactly where everyone sees you only within their dark sight, open in full light', () => {
    const viewers = ['researcher', 'officer', 'camera', 'danilo'] as const;
    for (let light = STEALTH.ambient; light <= 1; light += 0.01) {
      const onlyDarkSight = viewers.every((viewer) => sightRange(viewer, light) === SIGHT[viewer].darkSight);
      const watchersOnlyDark = (['researcher', 'officer', 'camera'] as const).every(
        (kind) => sightRange(kind, light) === SIGHT[kind].darkSight
      );
      if (exposure(light) === 0) expect(onlyDarkSight).toBe(true);
      else expect(watchersOnlyDark).toBe(false);
    }
    expect(exposure(1)).toBe(1);
  });
});

describe('an alien on its round', () => {
  const run = (guard: Guard, player: { x: number; z: number } | null, seconds: number) => {
    for (let t = 0; t < seconds; t += DT) guard = stepGuard(SHIP_DECK, researcher, guard, player, false, DT);
    return guard;
  };
  const watching = (): Guard => ({
    ...startGuard(researcher),
    patrol: { ...startGuard(researcher).patrol, x: 13.5, z: 20.6, yaw: SOUTH }
  });

  it('makes up its mind in stages: a beat, then a stare, then sure enough to go and look, then caught', () => {
    const lit = { x: 13.5, z: 25.7 };
    expect(run(watching(), lit, 0.2).state).toBe('patrol');
    const looking = run(watching(), lit, 0.35);
    expect(looking.state).toBe('suspicious');
    expect(looking.patrol.moving).toBe(false);
    // Past the searching mark it still stands and stares while it can see you.
    const sure = run(watching(), lit, 0.6);
    expect(sure.alert).toBeGreaterThanOrEqual(STEALTH.searching);
    expect(sure.state).toBe('searching');
    expect(sure.patrol.moving).toBe(false);
    expect(run(watching(), lit, 3).state).toBe('caught');
  });

  it('calms down and goes back to its round once you’re out of sight', () => {
    const lit = { x: 13.5, z: 25.7 };
    const looking = run(watching(), lit, 0.35);
    const calm = run(looking, null, 3);
    expect(calm.alert).toBe(0);
    expect(calm.state).toBe('patrol');
  });

  it('turns towards where it saw you while it’s suspicious', () => {
    // Standing at the end of the corridor, looking south into the security post.
    const start = startGuard(researcher);
    const end = researcher.route.posts.length - 1;
    const atEnd: Guard = { ...start, patrol: { ...start.patrol, x: 13.5, z: 31, yaw: SOUTH, target: end } };
    const offside = { x: 12.6, z: 36.8 };
    const looking = run(atEnd, offside, 0.45);
    expect(looking.state).toBe('suspicious');
    expect(looking.patrol.yaw).not.toBeCloseTo(SOUTH);
  });
});

describe('searching', () => {
  it('walks to where it last saw you once it’s sure enough, looks round, and goes back to its round', () => {
    const start = startGuard(researcher);
    let guard: Guard = { ...start, patrol: { ...start.patrol, x: 13.5, z: 20.6, yaw: SOUTH } };
    const lit = { x: 13.5, z: 25.7 };
    for (let t = 0; t < 0.6; t += DT) guard = stepGuard(SHIP_DECK, researcher, guard, lit, false, DT);
    // Then you slip away out of sight.
    guard = stepGuard(SHIP_DECK, researcher, guard, null, false, DT);
    expect(guard.state).toBe('searching');
    expect(guard.investigation?.noise).toEqual(lit);
    let closest = Infinity;
    let looked = false;
    for (let t = 0; t < 40 && guard.state !== 'patrol'; t += DT) {
      guard = stepGuard(SHIP_DECK, researcher, guard, null, false, DT);
      closest = Math.min(closest, Math.hypot(guard.patrol.x - lit.x, guard.patrol.z - lit.z));
      looked ||= guard.investigation?.phase === 'looking';
    }
    expect(looked).toBe(true);
    expect(closest).toBeLessThan(1.3);
    expect(guard.state).toBe('patrol');
    expect(guard.alert).toBe(0);
  });

  it('only stares, without going to look, when it’s seen too little', () => {
    const start = startGuard(researcher);
    let guard: Guard = { ...start, patrol: { ...start.patrol, x: 13.5, z: 20.6, yaw: SOUTH } };
    for (let t = 0; t < 0.35; t += DT) guard = stepGuard(SHIP_DECK, researcher, guard, { x: 13.5, z: 25.7 }, false, DT);
    for (let t = 0; t < 0.5; t += DT) guard = stepGuard(SHIP_DECK, researcher, guard, null, false, DT);
    expect(guard.state).toBe('suspicious');
    expect(guard.investigation).toBeNull();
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

describe('a noise', () => {
  const [, officer] = DECK_ESCAPE.guards;
  const clang = { x: 13.5, z: 31, reach: 11 };

  it('draws the officer off the desk to look, then back to the desk', () => {
    let guard = startGuard(officer);
    const desk = { x: guard.patrol.x, z: guard.patrol.z };
    guard = stepGuard(SHIP_DECK, officer, guard, null, false, DT, [clang]);
    expect(guard.state).toBe('investigating');
    let closest = Infinity;
    let looked = false;
    let walkedThroughFurniture = false;
    for (let t = 0; t < 40 && guard.state !== 'patrol'; t += DT) {
      guard = stepGuard(SHIP_DECK, officer, guard, null, false, DT);
      closest = Math.min(closest, Math.hypot(guard.patrol.x - clang.x, guard.patrol.z - clang.z));
      looked ||= guard.investigation?.phase === 'looking';
      // Never walks through a wall, nor (once off its round) through the furniture.
      expect(isSolidAt(SHIP_DECK.walls, guard.patrol.x, guard.patrol.z)).toBe(false);
      const offRound = guard.investigation && Math.hypot(guard.patrol.x - desk.x, guard.patrol.z - desk.z) > 1;
      walkedThroughFurniture ||=
        !!offRound && footprintsOf(SHIP_DECK).some((f) => distanceTo(f, guard.patrol.x, guard.patrol.z) === 0);
    }
    expect(looked).toBe(true);
    expect(closest).toBeLessThan(1.3);
    expect(walkedThroughFurniture).toBe(false);
    expect(guard.state).toBe('patrol');
    expect(guard.patrol.x).toBeCloseTo(desk.x);
    expect(guard.patrol.z).toBeCloseTo(desk.z);
  });

  it('takes a can still rattling where it went to look as the same noise, not a fresh start', () => {
    let guard = stepGuard(SHIP_DECK, officer, startGuard(officer), null, false, DT, [clang]);
    for (let t = 0; t < 40 && guard.investigation?.phase !== 'looking'; t += DT)
      guard = stepGuard(SHIP_DECK, officer, guard, null, false, DT);
    for (let t = 0; t < 1; t += DT) guard = stepGuard(SHIP_DECK, officer, guard, null, false, DT);
    const looked = guard.investigation!.looked;
    guard = stepGuard(SHIP_DECK, officer, guard, null, false, DT, [{ ...clang, x: clang.x + 0.6 }]);
    expect(guard.investigation!.phase).toBe('looking');
    expect(guard.investigation!.looked).toBeGreaterThan(looked);
  });

  it('isn’t heard from too far off', () => {
    const guard = stepGuard(SHIP_DECK, officer, startGuard(officer), null, false, DT, [{ x: 6, z: 14, reach: 9 }]);
    expect(guard.state).toBe('patrol');
  });

  it('still lets it see you on the way: it can catch you while it goes to look', () => {
    let guard = stepGuard(SHIP_DECK, officer, startGuard(officer), null, false, DT, [clang]);
    // Standing lit at the corridor door, in its way.
    for (let t = 0; t < 6 && guard.state !== 'caught'; t += DT)
      guard = stepGuard(SHIP_DECK, officer, guard, { x: 13.5, z: 37.6 }, false, DT);
    expect(guard.state).toBe('caught');
  });
});
