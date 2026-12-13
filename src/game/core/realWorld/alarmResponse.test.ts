import { describe, expect, it } from 'vitest';
import { alarmOrders } from './alarmResponse';
import { floorRoom, hack, operate, retry, startEscape, stepEscape, type Escape } from './escape';
import { holdPost, isPosted, startGuard, takeShelter, type GuardState } from './guardBehaviour';
import { liftTripOf } from './guardLift';
import type { CellCenter } from './labRoom';
import { CALM, raiseShipAlert, type ShipAlert } from './shipAlert';
import { DECK_ESCAPE as PLAN } from './shipDeck';

/**
 * The guards answer the alarm (#269): who comes (every guard on the alarm's
 * floor, plus the nearest officer from the other by the lift), what each does
 * (hunt, hold its post, run for safety), shooting on sight after the warning
 * beat, standing down as the ship calms, and a Try again setting it all back.
 */

const DT = 1 / 30;
/** Upstairs, under the night light at the gowning room's door: in its camera's eye. */
const BY_THE_GOWNING = { x: 16, z: 22 };
/** Danilo out of everyone's sight (off both floors, say: nobody sees him). */
const HIDDEN = null;
/** Inside the security post's corridor door, in the desk officer's eye. */
const IN_ITS_EYE = { x: 13.5, z: 36.5 };
const RESEARCHER = 0;
const DESK_OFFICER = 1;
const RUNNER = 3;
const level = (escape: Escape) => escape.shipAlert.level;

const onAlarm = (spot: { floor: 'deck' | 'upper'; at: CellCenter }): ShipAlert =>
  raiseShipAlert(CALM, 'alarm', { cause: 'camera', id: 'test', spot }, spot);

interface Where {
  deck?: CellCenter | null;
  upstairs?: CellCenter | null;
}

/** Step the escape `seconds` on with Danilo where `where` has him, or until `until`. */
function run(escape: Escape, where: Where, seconds: number, until?: (escape: Escape) => boolean) {
  let now = escape;
  for (let t = 0; t < seconds - 1e-9 && !now.caught && !until?.(now); t += DT)
    now = stepEscape(PLAN, now, where.deck ?? null, DT, [], where.upstairs ?? null);
  return now;
}

/** The deck as the hack way leaves it (the service door open), the ship calm, Danilo upstairs. */
const doorOpen = (): Escape => ({ ...startEscape(PLAN), doorOpen: true });

describe('who answers (alarmOrders)', () => {
  const floors = (escape: Escape) => ({
    deck: { room: floorRoom(PLAN, escape, 'deck'), doorsOpen: escape.doorOpen },
    upper: { room: floorRoom(PLAN, escape, 'upper'), doorsOpen: escape.labDoorOpen }
  });

  it('on the deck: the free officers hunt, the posted hold their posts, the researchers shelter', () => {
    const escape = doorOpen();
    const orders = alarmOrders(
      { plans: PLAN.guards, guards: escape.guards, lift: PLAN.lift, floors: floors(escape) },
      { floor: 'deck', at: IN_ITS_EYE }
    );
    PLAN.guards.forEach(({ kind, route }, i) => {
      const expected = kind === 'researcher' ? 'shelter' : isPosted(route) ? 'hold' : 'hunt';
      expect(orders[i]?.kind).toBe(expected);
    });
  });

  it('upstairs, with nobody up there: only the nearest free officer comes, by the lift', () => {
    const escape = doorOpen();
    const orders = alarmOrders(
      { plans: PLAN.guards, guards: escape.guards, lift: PLAN.lift, floors: floors(escape) },
      { floor: 'upper', at: BY_THE_GOWNING }
    );
    const coming = orders.flatMap((order, i) => (order ? [[i, order.kind]] : []));
    expect(coming).toEqual([[RUNNER, 'lift']]);
  });

  it('sends one from the other floor at a time', () => {
    const escape = doorOpen();
    const room = floors(escape);
    const visiting = escape.guards.map((guard, i) => (i === RUNNER ? { ...guard, floor: 'upper' as const } : guard));
    const orders = alarmOrders(
      { plans: PLAN.guards, guards: visiting, lift: PLAN.lift, floors: room },
      { floor: 'upper', at: BY_THE_GOWNING }
    );
    expect(orders.filter((order) => order?.kind === 'lift')).toEqual([]);
  });
});

describe('an alarm upstairs', () => {
  it('sends an officer to the lift, up in it, and on to the spot', () => {
    const seen = run(doorOpen(), { upstairs: BY_THE_GOWNING }, 20, (now) => level(now) === 'alarm');
    expect(level(seen)).toBe('alarm');
    expect(seen.shipAlert.lastSeen?.floor).toBe('upper');
    const trip = liftTripOf(seen.guards[RUNNER]);
    expect(trip).toMatchObject({ to: 'upper', leg: 'toLift' });
    // Nobody else leaves the deck.
    seen.guards.forEach((guard, i) => i !== RUNNER && expect(liftTripOf(guard)).toBeNull());

    // Danilo hides in the lab: the officer walks to the lift, rides it up, and hunts the spot.
    const legs = new Set<string>();
    const up = run(seen, { upstairs: HIDDEN }, 90, (now) => {
      const leg = liftTripOf(now.guards[RUNNER])?.leg;
      if (leg) legs.add(leg);
      return now.guards[RUNNER].floor === 'upper' && !now.guards[RUNNER].task;
    });
    expect([...legs]).toEqual(['toLift', 'wait', 'board', 'aboard', 'riding', 'out']);
    const officer = up.guards[RUNNER];
    expect(officer.floor).toBe('upper');
    expect(officer.state).toBe('hunting');
    expect(officer.lookAt).toEqual(BY_THE_GOWNING);
  });

  it('once the ship is calm again, the officer goes home by the lift to its round', () => {
    const seen = run(doorOpen(), { upstairs: BY_THE_GOWNING }, 20, (now) => level(now) === 'alarm');
    const up = run(
      seen,
      { upstairs: HIDDEN },
      90,
      (now) => now.guards[RUNNER].floor === 'upper' && !now.guards[RUNNER].task
    );
    expect(up.guards[RUNNER].floor).toBe('upper');
    // Come down to `alert` and quiet long enough: the next frame it's calm.
    const quiet: Escape = { ...up, shipAlert: { ...up.shipAlert, level: 'alert', quiet: 1e3 } };
    const off = run(quiet, { upstairs: HIDDEN }, DT);
    expect(level(off)).toBe('calm');
    expect(liftTripOf(off.guards[RUNNER])).toMatchObject({ to: 'deck', then: null });
    const home = run(off, { upstairs: HIDDEN }, 120, (now) => now.guards[RUNNER].state === 'patrol');
    expect(home.guards[RUNNER].floor).toBe('deck');
    expect(home.guards[RUNNER].state).toBe('patrol');
  });
});

describe('a posted officer at alarm', () => {
  it('holds its post facing the way in, then shoots on sight: the warning beat, then shots', () => {
    const base = doorOpen();
    const room = floorRoom(PLAN, base, 'deck');
    const post = PLAN.guards[DESK_OFFICER].route.posts[0];
    const holding = holdPost(room, base.guards[DESK_OFFICER], post, { x: 30, z: 13.5 }, true);
    expect(holding.state).toBe('holding');
    const guards = base.guards.map((guard, i) => (i === DESK_OFFICER ? holding : guard));
    const onGuard: Escape = { ...base, guards, shipAlert: onAlarm({ floor: 'deck', at: { x: 30, z: 13.5 } }) };

    const states: GuardState[] = [];
    let firstShot = -1;
    let drew = -1;
    let now = onGuard;
    for (let t = 0; t < 8 && now.hurt.hits === 0 && !now.caught; t += DT) {
      now = stepEscape(PLAN, now, IN_ITS_EYE, DT);
      const { state } = now.guards[DESK_OFFICER];
      if (states[states.length - 1] !== state) states.push(state);
      if (state === 'drawing' && drew < 0) drew = t;
      if (now.hurt.hits > 0) firstShot = t;
    }
    // It never catches him: it turns on him, draws, and only then fires.
    expect(states).toEqual(['holding', 'combat', 'drawing', 'firing']);
    expect(firstShot - drew).toBeGreaterThanOrEqual(0.7 - DT);
    expect(now.caught).toBe(false);
  });

  it('is survivable: out of its sight it holds its post again, and his hits mend', () => {
    const base = doorOpen();
    const room = floorRoom(PLAN, base, 'deck');
    const post = PLAN.guards[DESK_OFFICER].route.posts[0];
    const holding = holdPost(room, base.guards[DESK_OFFICER], post, IN_ITS_EYE, true);
    const guards = base.guards.map((guard, i) => (i === DESK_OFFICER ? holding : guard));
    const onGuard: Escape = { ...base, guards, shipAlert: onAlarm({ floor: 'deck', at: IN_ITS_EYE }) };
    const shot = run(onGuard, { deck: IN_ITS_EYE }, 8, (now) => now.hurt.hits > 0);
    expect(shot.hurt.hits).toBe(1);
    // Back out of the door, up the dark corridor, out of its sight.
    const away = run(shot, { deck: { x: 13, z: 30 } }, 6);
    expect(away.caught).toBe(false);
    expect(away.guards[DESK_OFFICER].state).toBe('holding');
    expect(away.hurt.hits).toBeLessThan(1);
  });

  it('hacking the alarm off stands everyone down', () => {
    const base = doorOpen();
    const room = floorRoom(PLAN, base, 'deck');
    const post = PLAN.guards[DESK_OFFICER].route.posts[0];
    const { shelter } = PLAN.guards[RESEARCHER];
    const guards = base.guards.map((guard, i) =>
      i === DESK_OFFICER
        ? holdPost(room, guard, post, IN_ITS_EYE, true)
        : i === RESEARCHER
          ? takeShelter(room, guard, shelter!, IN_ITS_EYE, true)
          : guard
    );
    const answered: Escape = { ...base, guards, shipAlert: onAlarm({ floor: 'deck', at: IN_ITS_EYE }) };
    const off = hack(PLAN, operate(PLAN, answered, 'terminal:corridor'), 'alarm');
    expect(level(off)).toBe('calm');
    expect(off.guards[DESK_OFFICER].state).toBe('returning');
    expect(off.guards[RESEARCHER].state).toBe('returning');
  });
});

describe('a researcher at alarm', () => {
  it('runs for safety, and calling out when it sees Danilo raises the alarm on him', () => {
    const base = doorOpen();
    const room = floorRoom(PLAN, base, 'deck');
    const { shelter } = PLAN.guards[RESEARCHER];
    const fleeing = takeShelter(room, base.guards[RESEARCHER], shelter!, IN_ITS_EYE, true);
    expect(fleeing.state).toBe('sheltering');
    const guards = base.guards.map((guard, i) => (i === RESEARCHER ? fleeing : guard));
    // Down to `alert` already, nobody seeing him.
    const searching: ShipAlert = { ...onAlarm({ floor: 'deck', at: IN_ITS_EYE }), level: 'alert' };
    const there = run({ ...base, guards, shipAlert: searching }, { deck: null }, 20, (now) => {
      const { patrol } = now.guards[RESEARCHER];
      return Math.hypot(patrol.x - shelter!.x, patrol.z - shelter!.z) < 0.1;
    });
    expect(there.guards[RESEARCHER].state).toBe('sheltering');
    // In front of it, under the break room's light: it points him out, never catches him, and the ship goes to alarm.
    const inFront = { x: shelter!.x, z: shelter!.z + 2 };
    const pointed = run(there, { deck: inFront }, 6, (now) => now.guards[RESEARCHER].state === 'pointing');
    expect(pointed.guards[RESEARCHER].state).toBe('pointing');
    expect(pointed.guards[RESEARCHER].alert).toBeLessThan(1);
    expect(level(pointed)).toBe('alarm');
    expect(pointed.shipAlert.source?.cause).toBe('crew');
    expect(pointed.shipAlert.lastSeen?.at).toEqual(inFront);
  });
});

describe('a Try again', () => {
  it('puts the guards back on their rounds on their own floors, and the ship calm', () => {
    const seen = run(doorOpen(), { upstairs: BY_THE_GOWNING }, 20, (now) => level(now) === 'alarm');
    const up = run(
      seen,
      { upstairs: HIDDEN },
      90,
      (now) => now.guards[RUNNER].floor === 'upper' && !now.guards[RUNNER].task
    );
    const { escape } = retry(PLAN, { ...up, caught: true });
    expect(escape.shipAlert).toEqual(CALM);
    escape.guards.forEach((guard, i) => expect(guard).toEqual(startGuard(PLAN.guards[i])));
  });
});
