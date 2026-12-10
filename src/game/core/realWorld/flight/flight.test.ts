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
import { droneAt, FLIGHT_HOME, sweepPath, type FlightPlan } from './flightPlan';

const DT = 1 / 60;
const STILL: FlightInput = { keys: { x: 0, y: 0 }, drag: { x: 0, y: 0 } };
const held = (x: number, y: number): FlightInput => ({ keys: { x, y }, drag: { x: 0, y: 0 } });
const dragged = (x: number, y: number): FlightInput => ({ keys: { x: 0, y: 0 }, drag: { x, y } });

/** The drone sweep with its drones' guns off: nothing shoots back. */
const QUIET: FlightPlan = { ...FLIGHT_HOME, sweep: { ...FLIGHT_HOME.sweep, fireEvery: Infinity } };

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
  it('fires by itself, a shot every so often, straight up the field', () => {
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
    expect(Math.abs(popped.at.x)).toBeLessThan(FLIGHT_HOME.sweep.radius + FLIGHT_HOME.blaster.radius + 0.5);
  });

  it('a popped drone takes no more shots and fires no more', () => {
    const plan = FLIGHT_HOME;
    // Drone 0 popped before it ever entered: it never fires, and is never hit.
    const flight: Flight = { ...startFlight(), drones: startFlight().drones.map((_, i) => (i === 0 ? 0 : null)) };
    const { events } = fly(flight, 2, STILL, { plan });
    expect(events.some((event) => event.type === 'popped' && event.drone === 0)).toBe(false);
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

  it('cleared after the last wave, it holds still', () => {
    const last: Flight = { ...startFlight(SHIP_SKIPPED, QUIET, QUIET.waves.length - 1), searchlights: [] };
    const { flight, events } = stepFlight(QUIET, last, STILL, DT);
    expect(flight.phase).toBe('cleared');
    expect(events).toContainEqual({ type: 'cleared' });
    expect(stepFlight(QUIET, flight, held(1, 0), DT).flight).toBe(flight);
  });

  it('drones fire spiky shots down the field, at where Danilo is', () => {
    const offside = { ...startFlight(), ship: { x: 5, y: 2 } };
    const { flight } = fly(offside, 8, STILL, { until: (now) => now.spikes.length > 0 });
    expect(flight.bolts).toHaveLength(0);
    const [bolt] = flight.spikes;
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
    const most = { ...FLIGHT_HOME.most, shots: 2, spikes: 3 };
    const plan: FlightPlan = { ...FLIGHT_HOME, most, sweep: { ...FLIGHT_HOME.sweep, fireEvery: 0.05 } };
    let now = startFlight(SHIP_SKIPPED, plan);
    for (let t = 0; t < 10; t += DT) {
      now = stepFlight(plan, now, held(Math.sign(Math.sin(t * 3)), 0), DT).flight;
      if (now.phase === 'downed') now = tryAgain(now, plan);
      expect(now.shots.length).toBeLessThanOrEqual(most.shots);
      expect(now.spikes.length).toBeLessThanOrEqual(most.spikes);
    }
  });
});

describe('getting hit (OB4’s rules)', () => {
  /** A bolt right on the ship. */
  const boltOn = (flight: Flight): Flight => ({
    ...flight,
    bolts: [...flight.bolts, { ...flight.ship, vx: 0, vy: -1 }]
  });

  it('a bolt that reaches the ship hurts, and is gone', () => {
    const { flight, events } = stepFlight(QUIET, boltOn(startFlight()), STILL, DT);
    expect(flight.hurt.hits).toBe(1);
    expect(flight.bolts).toHaveLength(0);
    expect(events).toContainEqual({ type: 'hit' });
  });

  it('three hits down Danilo, and everything holds still', () => {
    let flight = startFlight();
    const events: FlightEvent[] = [];
    for (let i = 0; i < 3; i++) {
      const step = stepFlight(QUIET, boltOn(flight), STILL, DT);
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
    for (let i = 0; i < 3; i++) flight = stepFlight(QUIET, boltOn(flight), STILL, DT).flight;
    expect(flight.phase).toBe('downed');

    const again = tryAgain(flight);
    expect(again).toEqual(startFlight(outcome));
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
