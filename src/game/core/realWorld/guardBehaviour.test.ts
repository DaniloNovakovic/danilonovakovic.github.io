import { describe, expect, it } from 'vitest';
import { spotBodies } from './alarm';
import { retry, startEscape, stepEscape } from './escape';
import {
  answerAlarm,
  callFor,
  hidingSpots,
  INVESTIGATE,
  SEARCH,
  startGuard,
  startSearch,
  stepGuard,
  SUSPICIOUS,
  WARY,
  type Guard,
  type GuardPlan,
  type GuardState
} from './guardBehaviour';
import { wayTo } from './hearing';
import { distanceTo, footprintsOf, isSolidAt, type CellCenter, type RealWorldRoom } from './labRoom';
import { angleBetween, yawTowards } from './patrol';
import { DECK_ESCAPE, SHIP_DECK } from './shipDeck';
import { CALM } from './shipAlert';
import { hasLineOfSight, STEALTH, visibilityAt } from './stealth';
import type { Noise } from './throwables';

/**
 * The guard's state machine (#267): patrol / dozing → suspicious →
 * investigating → searching → returning, hunting on the alarm, the combat
 * stub, and caught. Every transition the issue lists has a test here.
 */

const DT = 1 / 60;
const SOUTH = Math.PI;
const EAST = -Math.PI / 2;
const [researcher, officer] = DECK_ESCAPE.guards;

interface RunOptions {
  noises?: Noise[];
  room?: RealWorldRoom;
  until?: (guard: Guard) => boolean;
}

/** Step `guard` on the deck for `seconds`, `noises` heard on the first frame only; every state it passed through. */
function run(
  plan: GuardPlan,
  guard: Guard,
  player: CellCenter | null,
  seconds: number,
  { noises = [], room = SHIP_DECK, until }: RunOptions = {}
) {
  const states = new Set<GuardState>();
  let next = stepGuard(room, plan, guard, player, false, DT, noises);
  states.add(next.state);
  for (let t = DT; t < seconds && !until?.(next); t += DT) {
    next = stepGuard(room, plan, next, player, false, DT);
    states.add(next.state);
  }
  return { guard: next, states };
}

/** The researcher stood in the corridor at (13.5, 20.6), facing south down it. */
const watching = (): Guard => ({
  ...startGuard(researcher),
  patrol: { ...startGuard(researcher).patrol, x: 13.5, z: 20.6, yaw: SOUTH }
});
/** Danilo lit, down the corridor in front of it. */
const LIT = { x: 13.5, z: 25.7 };

const away = (a: CellCenter, b: CellCenter) => Math.hypot(a.x - b.x, a.z - b.z);

describe('suspicious: a sighting', () => {
  it('makes up its mind in stages: a beat, then a stare, then sure enough to go and look, then caught', () => {
    expect(run(researcher, watching(), LIT, 0.2).guard.state).toBe('patrol');
    const looking = run(researcher, watching(), LIT, 0.35).guard;
    expect(looking.state).toBe('suspicious');
    expect(looking.lead).toBe('sight');
    expect(looking.patrol.moving).toBe(false);
    // Past the sure mark it still stands and stares while it can see you.
    const sure = run(researcher, watching(), LIT, 0.6).guard;
    expect(sure.alert).toBeGreaterThanOrEqual(SUSPICIOUS.sure);
    expect(sure.state).toBe('suspicious');
    expect(sure.patrol.moving).toBe(false);
    expect(run(researcher, watching(), LIT, 3).guard.state).toBe('caught');
  });

  it('calms down and goes back to its round once you’re out of sight', () => {
    const looking = run(researcher, watching(), LIT, 0.35).guard;
    const { guard: calm, states } = run(researcher, looking, null, 3);
    expect(calm.alert).toBe(0);
    expect(states.has('returning')).toBe(true);
    expect(calm.state).toBe('patrol');
  });

  it('turns towards where it saw you', () => {
    // Standing at the end of the corridor, looking south into the security post.
    const start = startGuard(researcher);
    const end = researcher.route.posts.length - 1;
    const atEnd: Guard = { ...start, patrol: { ...start.patrol, x: 13.5, z: 31, yaw: SOUTH, target: end } };
    const looking = run(researcher, atEnd, { x: 12.6, z: 36.8 }, 0.45).guard;
    expect(looking.state).toBe('suspicious');
    expect(looking.patrol.yaw).not.toBeCloseTo(SOUTH);
  });

  it('only stares, without going to look, when it’s seen too little', () => {
    const glimpsed = run(researcher, watching(), LIT, 0.35).guard;
    const { guard } = run(researcher, glimpsed, null, 0.5);
    expect(guard.state).toBe('suspicious');
    expect(guard.way).toEqual([]);
  });
});

describe('a lost sighting: investigate, search the room, return', () => {
  const lost = () => {
    const sure = run(researcher, watching(), LIT, 0.6).guard;
    return run(researcher, sure, null, DT).guard;
  };

  it('walks to where it last saw you once it was sure', () => {
    const guard = lost();
    expect(guard.state).toBe('investigating');
    expect(guard.lookAt).toEqual(LIT);
    expect(guard.way.length).toBeGreaterThan(0);
  });

  it('looks round the spot, then checks the hiding spots near it, then goes back to its round, wary', () => {
    let guard = lost();
    const left = guard.left!;
    const spots = hidingSpots(SHIP_DECK, LIT, false);
    expect(spots.length).toBeGreaterThan(0);
    const order: GuardState[] = [];
    let closest = Infinity;
    let checkedASpot = false;
    for (let t = 0; t < 90 && guard.state !== 'patrol'; t += DT) {
      guard = stepGuard(SHIP_DECK, researcher, guard, null, false, DT);
      if (order[order.length - 1] !== guard.state) order.push(guard.state);
      closest = Math.min(closest, away(guard.patrol, LIT));
      checkedASpot ||= spots.some((spot) => away(guard.patrol, spot) < INVESTIGATE.stopShort + 0.3);
      // Never through a wall.
      expect(isSolidAt(SHIP_DECK.walls, guard.patrol.x, guard.patrol.z)).toBe(false);
    }
    expect(order).toEqual(['investigating', 'searching', 'returning', 'patrol']);
    expect(closest).toBeLessThan(1.3);
    expect(checkedASpot).toBe(true);
    expect(guard.wary).toBeGreaterThan(WARY.seconds - 30);
    expect(away(guard.patrol, left)).toBeLessThan(0.1);
    expect(guard.lookAt).toBeNull();
  });

  it('stays wary for a while after: it makes you out quicker, then that wears off', () => {
    const fresh = run(researcher, watching(), LIT, 0.25).guard;
    const wary = run(researcher, { ...watching(), wary: WARY.seconds }, LIT, 0.25).guard;
    expect(wary.alert).toBeCloseTo(fresh.alert * WARY.fill, 5);
    const worn = run(researcher, { ...watching(), wary: 1 }, null, 1.1).guard;
    expect(worn.wary).toBe(0);
  });
});

describe('hiding spots', () => {
  const spots = hidingSpots(SHIP_DECK, LIT, false);

  it('are dark, or out of sight of the spot: where someone could hide', () => {
    for (const spot of spots)
      expect(
        visibilityAt(SHIP_DECK, spot.x, spot.z) < STEALTH.dim || !hasLineOfSight(SHIP_DECK, false, LIT, spot)
      ).toBe(true);
  });

  it('are spread out, a walk away from the spot, and somewhere to stand', () => {
    expect(spots.length).toBeLessThanOrEqual(SEARCH.spots);
    for (const spot of spots) {
      expect(away(spot, LIT)).toBeGreaterThanOrEqual(SEARCH.nearest);
      expect(wayTo(SHIP_DECK, LIT, spot, false)).not.toBeNull();
      expect(footprintsOf(SHIP_DECK).every((f) => distanceTo(f, spot.x, spot.z) > 0)).toBe(true);
      for (const other of spots) if (other !== spot) expect(away(spot, other)).toBeGreaterThanOrEqual(SEARCH.spread);
    }
  });
});

describe('a noise: turn, then investigate', () => {
  const clang = { x: 13.5, z: 31, reach: 11 };

  /** The officer, step by step, until it's back on its round. */
  function trailBack(start: Guard): Guard[] {
    const trail: Guard[] = [];
    for (let t = 0, guard = start; t < 40 && guard.state !== 'patrol'; t += DT) {
      guard = stepGuard(SHIP_DECK, officer, guard, null, false, DT);
      trail.push(guard);
    }
    return trail;
  }

  it('turns the officer to it first, then draws it off the desk to look, then back to the desk', () => {
    let guard = startGuard(officer);
    const desk = { x: guard.patrol.x, z: guard.patrol.z, yaw: guard.patrol.yaw };
    guard = stepGuard(SHIP_DECK, officer, guard, null, false, DT, [clang]);
    expect(guard.state).toBe('suspicious');
    expect(guard.lead).toBe('noise');
    // The head turn: it stays put, turning towards the noise, until it faces it.
    const turned = run(officer, guard, null, 5, { until: (g) => g.state !== 'suspicious' }).guard;
    expect(turned.state).toBe('investigating');
    const towards = yawTowards(desk.x, desk.z, clang.x, clang.z);
    expect(Math.abs(angleBetween(turned.patrol.yaw, towards))).toBeLessThan(SUSPICIOUS.facing + 0.1);
    expect(away(turned.patrol, desk)).toBeLessThan(0.2);
    expect(turned.since).toBeLessThan(DT * 2);
    // Then over to it, a look round, and back.
    const trail = trailBack(turned);
    guard = trail[trail.length - 1]!;
    const order = trail.map((g) => g.state).filter((state, i, states) => state !== states[i - 1]);
    const closest = Math.min(...trail.map((g) => away(g.patrol, clang)));
    for (const g of trail) expect(isSolidAt(SHIP_DECK.walls, g.patrol.x, g.patrol.z)).toBe(false);
    const walkedThroughFurniture = trail.some(
      (g) =>
        g.state !== 'patrol' &&
        away(g.patrol, desk) > 1 &&
        footprintsOf(SHIP_DECK).some((f) => distanceTo(f, g.patrol.x, g.patrol.z) === 0)
    );
    // A noise is looked round, not searched: nobody was seen, so no hiding spots.
    for (const g of trail) if (g.state === 'searching' && g.search?.spots) expect(g.search.spots).toEqual([]);
    expect(order).toEqual(['investigating', 'searching', 'returning', 'patrol']);
    expect(closest).toBeLessThan(1.3);
    expect(walkedThroughFurniture).toBe(false);
    expect(guard.patrol.x).toBeCloseTo(desk.x);
    expect(guard.patrol.z).toBeCloseTo(desk.z);
  });

  it('takes a can still rattling where it went to look as the same noise, not a fresh start', () => {
    let guard = run(officer, startGuard(officer), null, 40, {
      noises: [clang],
      until: (g) => g.state === 'searching'
    }).guard;
    guard = run(officer, guard, null, 1).guard;
    const looked = guard.search!.looked;
    guard = stepGuard(SHIP_DECK, officer, guard, null, false, DT, [{ ...clang, x: clang.x + 0.6 }]);
    expect(guard.state).toBe('searching');
    expect(guard.search!.looked).toBeGreaterThan(looked);
  });

  it('turns to a fresh noise elsewhere, even mid-search', () => {
    let guard = run(officer, startGuard(officer), null, 40, {
      noises: [clang],
      until: (g) => g.state === 'searching'
    }).guard;
    guard = stepGuard(SHIP_DECK, officer, guard, null, false, DT, [{ x: 13.5, z: 24, reach: 11 }]);
    expect(guard.state).toBe('suspicious');
    expect(guard.lookAt).toEqual({ x: 13.5, z: 24 });
  });

  it('isn’t heard from too far off', () => {
    const { guard } = run(officer, startGuard(officer), null, DT, { noises: [{ x: 6, z: 14, reach: 9 }] });
    expect(guard.state).toBe('patrol');
  });

  it('still lets it see you on the way: it can catch you while it goes to look', () => {
    const heard = run(officer, startGuard(officer), null, DT, { noises: [clang] }).guard;
    // Standing lit at the corridor door, in its way.
    const { guard } = run(officer, heard, { x: 13.5, z: 37.6 }, 6, { until: (g) => g.state === 'caught' });
    expect(guard.state).toBe('caught');
  });
});

describe('a clue: searching straight away', () => {
  it('goes to the spot (the open armoury, where it lost him in a fight), looks round, checks the hiding spots, returns', () => {
    const guard = startSearch(SHIP_DECK, watching(), LIT, false);
    expect(guard.state).toBe('searching');
    expect(guard.lead).toBe('clue');
    expect(guard.alert).toBeGreaterThanOrEqual(SUSPICIOUS.sure);
    const { guard: after, states } = run(researcher, guard, null, 90, { until: (g) => g.state === 'patrol' });
    expect([...states]).toEqual(['searching', 'returning', 'patrol']);
    expect(after.wary).toBeGreaterThan(0);
  });
});

describe('hunting on the alarm, and combat', () => {
  /** Where the alarm says Danilo was: in the post, down the corridor from the researcher. */
  const ALARM_AT = { x: 13.5, z: 31 };

  it('sends a free guard running to the alarm’s spot, then searching round it', () => {
    const hunting = answerAlarm(SHIP_DECK, watching(), ALARM_AT, false);
    expect(hunting.state).toBe('hunting');
    expect(hunting.lead).toBe('alarm');
    const { guard, states } = run(researcher, hunting, null, 30, { until: (g) => g.state === 'searching' });
    expect(states.has('hunting')).toBe(true);
    expect(guard.state).toBe('searching');
    expect(away(guard.patrol, ALARM_AT)).toBeLessThan(1.3);
  });

  it('leaves alone one staring at Danilo, one dozing, one already after the same spot, and one with no way there', () => {
    const staring = run(researcher, watching(), LIT, 0.35).guard;
    expect(answerAlarm(SHIP_DECK, staring, ALARM_AT, false)).toBe(staring);
    const dozing = { ...watching(), state: 'dozing' as const };
    expect(answerAlarm(SHIP_DECK, dozing, ALARM_AT, false)).toBe(dozing);
    const hunting = answerAlarm(SHIP_DECK, watching(), ALARM_AT, false);
    expect(answerAlarm(SHIP_DECK, hunting, { x: ALARM_AT.x + 1, z: ALARM_AT.z }, false)).toBe(hunting);
    const walledOff = answerAlarm(SHIP_DECK, watching(), { x: 0.5, z: 0.5 }, false);
    expect(walledOff.state).toBe('patrol');
  });

  it('a hunter that finds him engages (combat), turns on him, and catches him if he stays', () => {
    const hunting = answerAlarm(SHIP_DECK, watching(), ALARM_AT, false);
    const found = run(researcher, hunting, LIT, 2, { until: (g) => g.state !== 'hunting' }).guard;
    expect(found.state).toBe('combat');
    expect(run(researcher, found, LIT, 3, { until: (g) => g.state === 'caught' }).guard.state).toBe('caught');
  });

  it('in combat, losing him sends it searching where it last saw him', () => {
    const hunting = answerAlarm(SHIP_DECK, watching(), ALARM_AT, false);
    const found = run(researcher, hunting, LIT, 2, { until: (g) => g.state !== 'hunting' }).guard;
    const lost = stepGuard(SHIP_DECK, researcher, found, null, false, DT);
    expect(lost.state).toBe('searching');
    expect(lost.lookAt).toEqual(LIT);
  });
});

describe('cues: every change of state can be read', () => {
  const base = startGuard(researcher);
  const as = (state: GuardState, lead: Guard['lead'] = null): Guard => ({ ...base, state, lead });

  it.each([
    ['patrol', as('suspicious', 'noise'), 'Hm?'],
    ['patrol', as('suspicious', 'sight'), 'Who’s there?'],
    ['dozing', as('suspicious', 'noise'), 'Wha—?'],
    ['suspicious', as('investigating'), 'I’ll take a look.'],
    ['investigating', as('searching'), 'Where are you…'],
    ['searching', as('returning'), 'Must’ve been nothing.'],
    ['patrol', as('hunting'), 'On my way!'],
    ['hunting', as('combat'), 'There!'],
    ['suspicious', as('caught'), 'Got you!'],
    ['patrol', as('reviving'), 'Man down!'],
    ['patrol', as('raising'), 'Intruder!']
  ] as const)('%s → %s calls out', (from, guard, call) => {
    expect(callFor(from, guard)).toBe(call);
  });

  it('says nothing staying put, or going back to its round', () => {
    expect(callFor('searching', as('searching'))).toBeNull();
    expect(callFor('returning', as('patrol'))).toBeNull();
    expect(callFor('patrol', as('dozing'))).toBeNull();
  });
});

describe('a dozing post (#209)', () => {
  /** An empty, lit room: five cells square, a strip over every floor cell. */
  const ROOM: RealWorldRoom = {
    walls: ['#######', '#.....#', '#.....#', '#.....#', '#.....#', '#.....#', '#######'],
    furniture: [],
    strips: [4.5, 7.5, 10.5, 13.5, 16.5].flatMap((x) => [4.5, 7.5, 10.5, 13.5, 16.5].map((z) => ({ x, z }))),
    wake: { x: 10.5, z: 16.5, yaw: 0 }
  };
  /** Sat at the desk, facing south down the room, dozing. */
  const DESK = { x: 10.5, z: 4.5, look: SOUTH, wait: Infinity, doze: true };
  const OFFICER: GuardPlan = {
    kind: 'officer',
    route: { posts: [DESK], speed: 1.4, turnSpeed: 2, mode: 'pingPong' }
  };
  /** Right in front of it, in full light. */
  const IN_FRONT = { x: 10.5, z: 9 };
  const doze = (guard: Guard, seconds: number, player = IN_FRONT, noises: Noise[] = []) =>
    run(OFFICER, guard, player, seconds, { noises, room: ROOM }).guard;

  it('starts the guard dozing at it', () => {
    expect(startGuard(OFFICER).state).toBe('dozing');
    expect(startGuard({ ...OFFICER, route: { ...OFFICER.route, posts: [{ ...DESK, doze: false }] } }).state).toBe(
      'patrol'
    );
  });

  it('never fills its meter, even with Danilo standing in full light right in front of it', () => {
    const guard = doze(startGuard(OFFICER), 10);
    expect(guard.alert).toBe(0);
    expect(guard.state).toBe('dozing');
    // Right up against it, too.
    expect(doze(startGuard(OFFICER), 3, { x: 10.5, z: 5.2 }).alert).toBe(0);
  });

  it('wakes at a can it hears: turns to it, goes to look, then sees as usual', () => {
    const can = { x: 13.5, z: 13.5, reach: 10 };
    const heard = doze(startGuard(OFFICER), DT, { x: 3.5, z: 16.5 }, [can]);
    expect(heard.state).toBe('suspicious');
    expect(heard.woken).toBe(true);
    // Awake now: back at its desk, Danilo in front of it fills its meter.
    const back = doze(heard, 40, { x: 3.5, z: 16.5 });
    expect(back.state).toBe('patrol');
    expect(doze(back, 1).alert).toBeGreaterThan(0);
  });

  it('wakes at a noise it hears but can’t walk to, and stays at its post', () => {
    // A sealed cupboard behind the desk's wall: heard through it, no way in.
    const walls = ROOM.walls.map((row, z) => row + (z === 1 ? '.#' : '##'));
    const room = { ...ROOM, walls };
    const bang = { x: 22.5, z: 4.5, reach: 40 };
    const guard = stepGuard(room, OFFICER, startGuard(OFFICER), IN_FRONT, false, DT, [bang]);
    expect(guard.woken).toBe(true);
    expect(guard.state).not.toBe('dozing');
    expect(guard.patrol).toMatchObject({ x: DESK.x, z: DESK.z });
    // Awake: Danilo in front of it fills its meter now.
    expect(stepGuard(room, OFFICER, guard, IN_FRONT, false, 1).alert).toBeGreaterThan(0);
  });

  it('sleeps through a noise out of its hearing', () => {
    const far = { x: 13.5, z: 16.5, reach: 3 };
    expect(doze(startGuard(OFFICER), DT, { x: 3.5, z: 16.5 }, [far]).state).toBe('dozing');
  });

  it('doesn’t spot a stunned guard lying in front of it', () => {
    const body = { ...startGuard({ ...OFFICER, kind: 'researcher' }), state: 'stunned' as const };
    const guards = [startGuard(OFFICER), { ...body, patrol: { ...body.patrol, x: 10.5, z: 9 } }];
    spotBodies(ROOM, [OFFICER, OFFICER], guards, false, 1);
    expect(guards[0].state).toBe('dozing');
    expect(guards[0].task).toBeNull();
  });
});

describe('a dozing post on the deck', () => {
  /** The deck with its first alien dozing at its first post. */
  const [first, ...rest] = DECK_ESCAPE.guards;
  const [post, ...posts] = first.route.posts;
  const PLAN = {
    ...DECK_ESCAPE,
    guards: [
      { ...first, route: { ...first.route, posts: [{ ...post, wait: Infinity, doze: true }, ...posts] } },
      ...rest
    ]
  };

  it('wakes every dozing guard on high alert', () => {
    const calm = stepEscape(PLAN, startEscape(PLAN), null, DT);
    expect(calm.guards[0].state).toBe('dozing');
    const alerted = stepEscape(PLAN, { ...calm, shipAlert: { ...CALM, level: 'alarm' } }, null, DT);
    expect(alerted.guards[0].state).not.toBe('dozing');
    expect(alerted.guards[0].woken).toBe(true);
  });

  it('doesn’t see the armoury standing open', () => {
    // Stood in the dark a step from the armoury's door (#212), facing it: awake, it would see it open.
    const { front } = PLAN.cage;
    const facingDoor = (dozes: boolean) => {
      const guards = [...PLAN.guards];
      const at = [{ x: front.x - 2, z: front.z, look: EAST, wait: Infinity, doze: dozes }];
      guards[0] = { ...first, route: { ...first.route, posts: at } };
      const plan = { ...PLAN, guards };
      return stepEscape(plan, { ...startEscape(plan), cageOpen: true }, null, DT);
    };
    expect(facingDoor(false).cageSeen[0]).toBe(true);
    const dozing = facingDoor(true);
    expect(dozing.cageSeen[0]).toBe(false);
    expect(dozing.guards[0].state).toBe('dozing');
  });

  it('dozes off again after a Try again', () => {
    const woken = stepEscape(PLAN, { ...startEscape(PLAN), shipAlert: { ...CALM, level: 'alarm' } }, null, DT);
    expect(retry(PLAN, { ...woken, shipAlert: CALM }).escape.guards[0].state).toBe('dozing');
  });
});
