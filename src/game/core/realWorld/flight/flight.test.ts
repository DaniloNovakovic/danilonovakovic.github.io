import { describe, expect, it } from 'vitest';
import { DECK_ESCAPE } from '../shipDeck';
import { startEscape, type Escape } from '../escape';
import {
  droneSeenAt,
  shipOutcome,
  SHIP_SKIPPED,
  startFlight,
  stepFlight,
  tryAgain,
  type Flight,
  type FlightEvent,
  type FlightInput
} from './flight';
import { droneAt, FLIGHT_HOME, slotAt, sweepPath, type FlightPlan } from './flightPlan';
import { holdFire } from './patterns';
import { launch } from './projectiles';
import { runOf } from './stages';

const DT = 1 / 60;
/** A touch screen's: the blaster fires by itself. */
const STILL: FlightInput = { keys: { x: 0, y: 0 }, drag: { x: 0, y: 0 }, fire: false, auto: true };
const held = (x: number, y: number): FlightInput => ({ ...STILL, keys: { x, y } });
const dragged = (x: number, y: number): FlightInput => ({ ...STILL, drag: { x, y } });

/** Every gun off: nothing shoots back. */
const QUIET: FlightPlan = holdFire(FLIGHT_HOME);

/** Fly `seconds` with `input` held (or until `until`), collecting every event. */
function fly(
  flight: Flight,
  seconds: number,
  input: FlightInput = STILL,
  { plan = FLIGHT_HOME, until }: { plan?: FlightPlan; until?: (flight: Flight) => boolean } = {}
) {
  let now = flight;
  const events: FlightEvent[] = [];
  for (let t = 0; t < seconds - 1e-9 && !until?.(now); t += DT) {
    const step = stepFlight(plan, now, input, DT);
    now = step.flight;
    events.push(...step.events);
  }
  return { flight: now, events };
}

describe('the ship', () => {
  const { band } = FLIGHT_HOME.ship;

  it('starts at the bottom of the field, in the middle', () => {
    const { ship } = startFlight();
    expect(ship.x).toBe(0);
    expect(ship.y).toBeGreaterThanOrEqual(band.y0);
    expect(ship.y).toBeLessThanOrEqual(band.y1);
  });

  it('moves with the keys and stays in its band at the bottom of the field', () => {
    const right = fly(startFlight(), 4, held(1, 1), { plan: QUIET }).flight;
    expect(right.ship).toEqual({ x: band.x1, y: band.y1 });
    const left = fly(right, 4, held(-1, -1), { plan: QUIET }).flight;
    expect(left.ship).toEqual({ x: band.x0, y: band.y0 });
  });

  it('follows a drag by as far as the thumb moved, clamped to the band', () => {
    const nudged = stepFlight(QUIET, startFlight(), dragged(1.5, 0.5), DT).flight;
    expect(nudged.ship.x).toBeCloseTo(1.5);
    expect(nudged.ship.y).toBeCloseTo(startFlight().ship.y + 0.5);
    const flung = stepFlight(QUIET, nudged, dragged(-100, 100), DT).flight;
    expect(flung.ship).toEqual({ x: band.x0, y: band.y1 });
  });

  it('moves no faster on the diagonal', () => {
    const start = startFlight();
    const straight = fly(start, 0.2, held(1, 0), { plan: QUIET }).flight;
    const diagonal = fly(start, 0.2, held(1, 1), { plan: QUIET }).flight;
    const dist = (f: Flight) => Math.hypot(f.ship.x - start.ship.x, f.ship.y - start.ship.y);
    expect(dist(diagonal)).toBeCloseTo(dist(straight), 5);
  });
});

describe('the blaster', () => {
  it('on a touch screen, fires by itself, a shot every so often, straight up the field', () => {
    const { flight, events } = fly(startFlight(), 1, STILL, { plan: QUIET });
    const fired = events.filter(({ type }) => type === 'fired').length;
    // One right away, then one every `every` seconds.
    expect(fired).toBe(Math.ceil(1 / FLIGHT_HOME.blaster.every - 1e-9));
    expect(flight.shots.length).toBeGreaterThan(0);
    for (const shot of flight.shots) {
      expect(shot.x).toBe(0);
      expect(shot.y).toBeGreaterThan(flight.ship.y);
    }
  });

  it('shots leave the top of the field', () => {
    const { flight } = fly(startFlight(), 3, STILL, { plan: QUIET });
    const reach = FLIGHT_HOME.field.depth / FLIGHT_HOME.blaster.speed;
    expect(flight.shots.length).toBeLessThanOrEqual(Math.ceil(reach / FLIGHT_HOME.blaster.every) + 1);
    expect(flight.shots.every(({ y }) => y <= FLIGHT_HOME.field.depth)).toBe(true);
  });

  it('hits a drone crossing above, and the drone pops into scrap', () => {
    const { flight, events } = fly(startFlight(), 20, STILL, {
      plan: QUIET,
      until: (now) => now.drones.some((popped) => popped !== null)
    });
    const popped = events.find((event) => event.type === 'popped');
    expect(popped).toBeDefined();
    if (popped?.type !== 'popped') return;
    expect(flight.drones[popped.drone]).toBeCloseTo(flight.t, 5);
    expect(Math.abs(popped.at.x)).toBeLessThan(FLIGHT_HOME.sweep.radius + FLIGHT_HOME.projectiles.stroke.radius + 0.5);
  });

  it('a popped drone takes no more shots and fires no more', () => {
    const plan = FLIGHT_HOME;
    // Drone 0 popped before it ever entered: it never fires, and is never hit.
    const flight: Flight = { ...startFlight(), drones: startFlight().drones.map((_, i) => (i === 0 ? 0 : null)) };
    const { events } = fly(flight, 2, STILL, { plan });
    expect(events.some((event) => event.type === 'popped' && event.drone === 0)).toBe(false);
  });
});

describe('the fire button and its heat (#276)', () => {
  const { blaster } = FLIGHT_HOME;
  const { perShot, cools, lockout } = blaster.heat;
  /** A desktop's: nothing fires unless the fire button's held. */
  const LET_GO: FlightInput = { ...STILL, auto: false };
  const FIRING: FlightInput = { ...LET_GO, fire: true };
  const count = (events: FlightEvent[], type: FlightEvent['type']) => events.filter((e) => e.type === type).length;
  /** Shots that overheat it from cold: its heat full. */
  const toFull = Math.ceil(1 / perShot - 1e-9);

  it('on a desktop, nothing fires while the fire button is let go', () => {
    const { flight, events } = fly(startFlight(), 3, LET_GO, { plan: QUIET });
    expect(count(events, 'fired')).toBe(0);
    expect(flight.shots).toHaveLength(0);
    expect(flight.heat).toBe(0);
  });

  it('held, it fires at once and then every `every` seconds, each shot heating it', () => {
    const first = stepFlight(QUIET, startFlight(), FIRING, DT);
    expect(first.events).toContainEqual({ type: 'fired', weapon: 'stun' });
    expect(first.flight.heat).toBeCloseTo(perShot);
    const { flight, events } = fly(first.flight, 1, FIRING, { plan: QUIET });
    const fired = count(events, 'fired');
    expect(fired).toBe(Math.floor(1 / blaster.every + 1e-9));
    expect(flight.heat).toBeCloseTo((fired + 1) * perShot);
  });

  it('full, it locks out: no shots until it has cooled a while, then it fires again', () => {
    const { flight, events } = fly(startFlight(), 30, FIRING, { plan: QUIET, until: (now) => now.locked > 0 });
    expect(count(events, 'fired')).toBe(toFull);
    expect(events.at(-1)).toEqual({ type: 'overheated' });
    expect(flight.heat).toBe(1);
    expect(flight.locked).toBe(lockout);
    // Still held, through the lockout: not a shot, and it cools.
    const locked = fly(flight, lockout - 0.05, FIRING, { plan: QUIET });
    expect(count(locked.events, 'fired')).toBe(0);
    expect(locked.flight.heat).toBeLessThan(1 - cools * (lockout - 0.1));
    const after = fly(locked.flight, 0.2, FIRING, { plan: QUIET });
    expect(count(after.events, 'cooled')).toBe(1);
    expect(count(after.events, 'fired')).toBeGreaterThan(0);
  });

  it('let go, it cools back down to nothing', () => {
    const warm = fly(startFlight(), 2, FIRING, { plan: QUIET }).flight;
    expect(warm.heat).toBeGreaterThan(0.3);
    const cooling = fly(warm, 0.5, LET_GO, { plan: QUIET }).flight;
    expect(cooling.heat).toBeCloseTo(warm.heat - cools * 0.5, 1);
    expect(fly(warm, 1 / cools + 0.1, LET_GO, { plan: QUIET }).flight.heat).toBe(0);
  });

  it('coffee’s rapid fire runs hotter: it overheats in fewer shots', () => {
    const coffee = (flight: Flight): Flight => ({
      ...flight,
      powerUps: { ...flight.powerUps, left: { ...flight.powerUps.left, coffee: 30 } }
    });
    const { events } = fly(coffee(startFlight()), 30, FIRING, { plan: QUIET, until: (now) => now.locked > 0 });
    expect(FLIGHT_HOME.powerUps.coffee.heat).toBeGreaterThan(1);
    expect(count(events, 'fired')).toBe(Math.ceil(1 / (FLIGHT_HOME.powerUps.coffee.heat * perShot) - 1e-9));
    expect(count(events, 'fired')).toBeLessThan(toFull);
  });

  it('on a touch screen it fires by itself, and never heats', () => {
    const { flight, events } = fly(startFlight(), 10, STILL, { plan: QUIET });
    expect(count(events, 'fired')).toBeGreaterThan(toFull);
    expect(count(events, 'overheated')).toBe(0);
    expect(flight.heat).toBe(0);
  });
});

describe('knock-outs, felt (#277)', () => {
  const { knockOut } = FLIGHT_HOME;
  const firstPop = () =>
    fly(startFlight(), 20, STILL, { plan: QUIET, until: (now) => now.drones.some((p) => p !== null) });

  it('a popped drone bursts into debris, holds the action still a moment, and scores where it went', () => {
    const { flight, events } = firstPop();
    const popped = events.find((event) => event.type === 'popped');
    if (popped?.type !== 'popped') throw new Error('no drone popped');
    expect(events).toContainEqual({ type: 'debris', enemy: 'drone', at: popped.at, impact: 'burst' });
    expect(events).toContainEqual({ type: 'hitStop', seconds: knockOut.hitStop.drone });
    expect(events).toContainEqual({
      type: 'scored',
      at: popped.at,
      points: knockOut.points.drone,
      score: flight.score
    });
    expect(flight.score).toBe(knockOut.points.drone);
  });

  it('one hit-stop a frame, however many went, the biggest of them', () => {
    const { flight } = firstPop();
    const shotAt = (at: { x: number; y: number }) =>
      launch('stroke', { x: at.x, y: at.y - 0.05 }, { x: 0, y: FLIGHT_HOME.blaster.speed });
    // Two drones and a saucer's last hit in one frame (a staged field: both at once): one hit-stop, the saucer's.
    const { formation } = QUIET;
    const staged: Flight = {
      ...flight,
      drones: flight.drones.map(() => null),
      saucers: [{ hits: formation.toughness - 1, out: null }],
      nextDive: Infinity
    };
    const next = staged.t + DT;
    const drones = [0, 1].map((i) => droneSeenAt(QUIET, { ...staged, t: next }, i)!);
    const saucer = slotAt(formation, 0, next);
    const shots = [...drones, saucer].map(shotAt);
    const { events } = stepFlight(QUIET, { ...staged, shots }, { ...STILL, auto: false }, DT);
    expect(events.filter((e) => e.type === 'hitStop')).toEqual([{ type: 'hitStop', seconds: knockOut.hitStop.saucer }]);
    expect(events.filter((e) => e.type === 'debris')).toHaveLength(3);
    expect(events.filter((e) => e.type === 'scored')).toHaveLength(3);
  });

  it('Try again goes back to the score at the checkpoint', () => {
    const { flight } = firstPop();
    const downed: Flight = { ...flight, phase: 'downed' };
    expect(tryAgain(downed).score).toBe(0);
    const later: Flight = { ...downed, checkpoint: { ...downed.checkpoint, score: 700 }, score: 900 };
    expect(tryAgain(later)).toMatchObject({ score: 700, checkpoint: { score: 700 } });
  });
});

describe('the drone sweep', () => {
  const { sweep } = FLIGHT_HOME;

  it('drones come on one after another and cross in a zig-zag line', () => {
    expect(droneAt(sweep, 0, 0)).not.toBeNull();
    expect(droneAt(sweep, 1, 0)).toBeNull();
    const first = droneAt(sweep, 0, 1)!;
    const later = droneAt(sweep, 0, 1 + (2 * sweep.reach) / sweep.speed)!;
    // Across the field and down a row.
    expect(Math.sign(first.x)).toBe(-Math.sign(later.x) || Math.sign(first.x));
    expect(later.y).toBeLessThan(first.y);
  });

  it('the line goes round and round until every drone is popped', () => {
    const once = droneAt(sweep, 0, 3)!;
    const path = sweepPath(sweep);
    const lap = path.reduce((sum, point, i) => {
      const next = path[(i + 1) % path.length];
      return sum + Math.hypot(next.x - point.x, next.y - point.y);
    }, 0);
    const again = droneAt(sweep, 0, 3 + lap / sweep.speed)!;
    expect(again.x).toBeCloseTo(once.x, 5);
    expect(again.y).toBeCloseTo(once.y, 5);
  });

  it('is done once every drone is popped: the next wave comes on', () => {
    const { flight, events } = fly(startFlight(), 240, STILL, {
      plan: QUIET,
      until: (now) => now.wave !== 0
    });
    expect(flight.phase).toBe('flying');
    expect(events.filter(({ type }) => type === 'popped')).toHaveLength(FLIGHT_HOME.sweep.count);
    expect(events).toContainEqual({ type: 'wave', wave: 1 });
  });

  it('cleared after the last wave: the ending begins (#244, ending.test.ts)', () => {
    // The last wave, the mothership (#243), every emitter dark and turned away.
    const fight = startFlight(SHIP_SKIPPED, QUIET, runOf(QUIET).length - 1);
    const gone = { t: -QUIET.mothership.leaves, at: { x: 0, y: 18 } };
    const last: Flight = { ...fight, mothership: { ...fight.mothership!, out: gone } };
    const { flight, events } = stepFlight(QUIET, last, STILL, DT);
    expect(flight.phase).toBe('cleared');
    expect(flight.homeT).toBe(0);
    expect(events).toContainEqual({ type: 'cleared' });
  });

  it('drones fire spiky shots down the field, at where Danilo is', () => {
    const sweep = { ...FLIGHT_HOME.sweep, attack: { every: 9, patterns: ['rivetBurst' as const] } };
    const plan: FlightPlan = { ...FLIGHT_HOME, sweep };
    const offside = { ...startFlight(SHIP_SKIPPED, plan), ship: { x: 5, y: 2 } };
    const { flight } = fly(offside, 12, STILL, { plan, until: (now) => now.incoming.length > 0 });
    expect(flight.incoming.map(({ kind }) => kind)).toEqual(['spiky']);
    const [bolt] = flight.incoming;
    expect(bolt.vy).toBeLessThan(0);
    // Headed for the ship: where it crosses his row is near him.
    const along = (flight.ship.y - bolt.y) / bolt.vy;
    expect(bolt.x + bolt.vx * along).toBeCloseTo(flight.ship.x, 5);
  });

  it('a popped drone is seen where it was popped; one in flight, on its line', () => {
    const flight: Flight = { ...startFlight(), t: 5, drones: startFlight().drones.map((_, i) => (i === 0 ? 2 : null)) };
    expect(droneSeenAt(FLIGHT_HOME, flight, 0)).toEqual(droneAt(FLIGHT_HOME.sweep, 0, 2));
    expect(droneSeenAt(FLIGHT_HOME, flight, 1)).toEqual(droneAt(FLIGHT_HOME.sweep, 1, 5));
  });
});

describe('the field holds only so much', () => {
  it('never more shots or spiky shots than the plan draws', () => {
    const { projectiles } = FLIGHT_HOME;
    const most = { stroke: 2, spiky: 3 };
    const plan: FlightPlan = {
      ...FLIGHT_HOME,
      projectiles: {
        ...projectiles,
        stroke: { ...projectiles.stroke, most: most.stroke },
        spiky: { ...projectiles.spiky, most: most.spiky }
      },
      sweep: { ...FLIGHT_HOME.sweep, attack: { ...FLIGHT_HOME.sweep.attack, every: 0.05 } }
    };
    let now = startFlight(SHIP_SKIPPED, plan);
    for (let t = 0; t < 10; t += DT) {
      now = stepFlight(plan, now, held(Math.sign(Math.sin(t * 3)), 0), DT).flight;
      if (now.phase === 'downed') now = tryAgain(now, plan);
      expect(now.shots.filter(({ kind }) => kind === 'stroke').length).toBeLessThanOrEqual(most.stroke);
      expect(now.incoming.filter(({ kind }) => kind === 'spiky').length).toBeLessThanOrEqual(most.spiky);
    }
  });
});

describe('getting hit (OB4’s rules)', () => {
  /** A bolt right on the ship. */
  const boltOn = (flight: Flight): Flight => ({
    ...flight,
    incoming: [...flight.incoming, launch('soft', flight.ship, { x: 0, y: -1 })]
  });

  /** Just past the last hit's grace (the meter as it was: it hasn't begun to refill). */
  const afterGrace = (flight: Flight): Flight =>
    flight.hurt.hits > 0 ? { ...flight, hurt: { ...flight.hurt, sinceHit: FLIGHT_HOME.ship.grace } } : flight;

  it('a hit’s grace (#279): however much lands at once is one hit, and for a moment after, nothing hurts', () => {
    const fan: Flight = {
      ...startFlight(),
      incoming: [0, 0.1, -0.1].map((dx) => launch('spiky', { x: dx, y: 2 }, { x: 0, y: -1 }))
    };
    const hit = stepFlight(QUIET, fan, STILL, DT);
    expect(hit.flight.hurt.hits).toBe(1);
    expect(hit.events.filter(({ type }) => type === 'hit')).toHaveLength(1);
    // In the grace, a shot on him flies on through.
    const graced = stepFlight(QUIET, boltOn(hit.flight), STILL, DT).flight;
    expect(graced.hurt.hits).toBe(1);
    expect(graced.incoming).toHaveLength(1);
    // Past it, he's hit again.
    const again = stepFlight(QUIET, boltOn(afterGrace(hit.flight)), STILL, DT).flight;
    expect(again.hurt.hits).toBe(2);
  });

  it('a bolt that reaches the ship hurts, and is gone', () => {
    const { flight, events } = stepFlight(QUIET, boltOn(startFlight()), STILL, DT);
    expect(flight.hurt.hits).toBe(1);
    expect(flight.incoming).toHaveLength(0);
    expect(events).toContainEqual({ type: 'hit' });
  });

  it('three hits down Danilo, and everything holds still', () => {
    let flight = startFlight();
    const events: FlightEvent[] = [];
    for (let i = 0; i < 3; i++) {
      const step = stepFlight(QUIET, boltOn(afterGrace(flight)), STILL, DT);
      flight = step.flight;
      events.push(...step.events);
    }
    expect(flight.phase).toBe('downed');
    expect(events.filter(({ type }) => type === 'downed')).toHaveLength(1);
    expect(stepFlight(QUIET, flight, held(1, 0), DT).flight).toBe(flight);
  });

  it('the meter refills while unhit', () => {
    const hit = stepFlight(QUIET, boltOn(startFlight()), STILL, DT).flight;
    const soon = fly(hit, 2, STILL, { plan: QUIET }).flight;
    expect(soon.hurt.hits).toBe(1);
    const later = fly(soon, 3, STILL, { plan: QUIET }).flight;
    expect(later.hurt.hits).toBe(0);
  });

  it('Try again starts the wave over, keeping what the ship handed over', () => {
    const outcome = { ...SHIP_SKIPPED, stuns: 2, crewFled: true };
    let flight = fly(startFlight(outcome), 3, held(1, 0), { plan: QUIET }).flight;
    for (let i = 0; i < 3; i++) flight = stepFlight(QUIET, boltOn(afterGrace(flight)), STILL, DT).flight;
    expect(flight.phase).toBe('downed');

    const again = tryAgain(flight);
    // Earth stays as near as it got (#317, home.test.ts).
    expect(again).toEqual({ ...startFlight(outcome), homeward: flight.homeward });
    expect(again.homeward).toBeGreaterThan(0);
    expect(again.outcome).toBe(outcome);
  });

  it('Try again does nothing unless downed', () => {
    const flying = startFlight();
    expect(tryAgain(flying)).toBe(flying);
  });
});

describe('what the ship hands the flight', () => {
  it('the stuns, whether the crew fled by pod, and the log’s record', () => {
    const escape: Escape = startEscape(DECK_ESCAPE);
    expect(shipOutcome(escape)).toEqual({ stuns: 0, crewFled: false, record: escape.record });

    const fled: Escape = {
      ...escape,
      stuns: 1,
      guards: escape.guards.map((guard, i) => (i === 4 ? { ...guard, state: 'gone' } : guard))
    };
    expect(shipOutcome(fled)).toMatchObject({ stuns: 1, crewFled: true });
  });

  it('is kept, unused, by the flight', () => {
    const outcome = { ...SHIP_SKIPPED, stuns: 3 };
    expect(startFlight(outcome).outcome).toBe(outcome);
    expect(startFlight().outcome).toBe(SHIP_SKIPPED);
  });
});
