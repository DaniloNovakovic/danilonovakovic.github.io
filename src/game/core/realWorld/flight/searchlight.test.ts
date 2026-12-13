import { describe, expect, it } from 'vitest';
import {
  SHIP_SKIPPED,
  startFlight,
  stepFlight,
  tryAgain,
  type Flight,
  type FlightEvent,
  type FlightInput
} from './flight';
import { FLIGHT_HOME, hoverAt, type FlightPlan } from './flightPlan';
import { beamSeenAt, coneSeenAt, searchlightSeenAt } from './searchlight';
import { firstWave, stageOf } from './stages';

const DT = 1 / 60;
const STILL: FlightInput = { keys: { x: 0, y: 0 }, drag: { x: 0, y: 0 }, fire: false, auto: true };
const SEARCHLIGHT = firstWave(FLIGHT_HOME, 'searchlight');
/** The run cut short after the searchlights, so they're its last wave: knocked out, it's cleared. */
const ENDS_ON_THEM = FLIGHT_HOME.stages
  .slice(0, 2)
  .map((stage, i) => (i === 1 ? { ...stage, waves: stage.waves.slice(0, SEARCHLIGHT - 1) } : stage));

/**
 * One searchlight saucer, in the middle, its cone starting straight down the
 * field and sweeping narrowly enough to miss the band's far corner; Danilo's
 * blaster off: nothing gets hit.
 */
const ONE: FlightPlan = {
  ...FLIGHT_HOME,
  stages: ENDS_ON_THEM,
  blaster: { ...FLIGHT_HOME.blaster, every: Infinity },
  searchlight: {
    ...FLIGHT_HOME.searchlight,
    count: 1,
    drift: { ...FLIGHT_HOME.searchlight.drift, reach: 0 },
    cone: { ...FLIGHT_HOME.searchlight.cone, sweep: 0.3 }
  }
};
const { searchlight: LIGHT, ship: SHIP } = ONE;
/** Right under it, at the bottom of the field: in its cone. The band’s far corner: never in it. */
const UNDER = { x: 0, y: 2 };
const ASIDE = { x: SHIP.band.x1, y: SHIP.band.y1 };

/** The searchlight wave, the saucers in, Danilo at `ship`. */
const lit = (ship = UNDER, plan = ONE): Flight => ({
  ...startFlight(SHIP_SKIPPED, plan, SEARCHLIGHT),
  t: LIGHT.arrive,
  ship
});

function fly(flight: Flight, seconds: number, plan = ONE, until?: (f: Flight) => boolean) {
  let now = flight;
  const events: FlightEvent[] = [];
  for (let t = 0; t < seconds - 1e-9 && !until?.(now); t += DT) {
    const step = stepFlight(plan, now, STILL, DT);
    now = step.flight;
    events.push(...step.events);
  }
  return { flight: now, events };
}

describe('the waves', () => {
  it('the searchlight saucers come on in stage 2, the wreck field', () => {
    expect(FLIGHT_HOME.stages[stageOf(FLIGHT_HOME, SEARCHLIGHT)].name).toBe('wreckField');
    const start = startFlight(SHIP_SKIPPED, FLIGHT_HOME, SEARCHLIGHT);
    expect(start.searchlights).toHaveLength(FLIGHT_HOME.searchlight.count);
    expect(start.saucers).toHaveLength(0);
    expect(startFlight().searchlights).toHaveLength(0);
  });

  it('knocking every one out clears the flight', () => {
    const quiet: FlightPlan = {
      ...FLIGHT_HOME,
      stages: ENDS_ON_THEM,
      searchlight: { ...FLIGHT_HOME.searchlight, cone: { ...LIGHT.cone, range: 0 } }
    };
    let now = startFlight(SHIP_SKIPPED, quiet, SEARCHLIGHT);
    const events: FlightEvent[] = [];
    for (let t = 0; t < 120 && now.phase === 'flying'; t += DT) {
      // Steer under the nearest one still flying.
      const flying = now.searchlights.map((light, i) => ({ light, i })).filter(({ light }) => !light.out);
      const target = flying.length ? searchlightSeenAt(quiet, now, flying[0].i).x : now.ship.x;
      const step = stepFlight(quiet, now, { ...STILL, keys: { x: Math.sign(target - now.ship.x), y: 0 } }, DT);
      now = step.flight;
      events.push(...step.events);
    }
    expect(now.phase).toBe('cleared');
    expect(events.filter(({ type }) => type === 'searchlightOut')).toHaveLength(FLIGHT_HOME.searchlight.count);
  });

  it('downed under the searchlights, Try again starts them over', () => {
    const downed: Flight = { ...lit(), t: 9, phase: 'downed' };
    expect(tryAgain(downed, ONE)).toEqual(startFlight(SHIP_SKIPPED, ONE, SEARCHLIGHT));
  });
});

describe('the cone and its "?" meter', () => {
  it('sweeps from side to side while nobody is in it', () => {
    const looks = new Set<number>();
    let now = lit(ASIDE);
    for (let t = 0; t < LIGHT.cone.every; t += 0.5) {
      now = fly(now, 0.5).flight;
      looks.add(Math.round(coneSeenAt(ONE, now, 0)!.look * 10));
      expect(now.searchlights[0].alert).toBe(0);
    }
    expect(Math.max(...looks) / 10).toBeCloseTo(LIGHT.cone.sweep, 1);
    expect(Math.min(...looks) / 10).toBeCloseTo(-LIGHT.cone.sweep, 1);
  });

  it('fills only while Danilo is in the cone, and the cone stops and stares', () => {
    const start = lit();
    const cone = coneSeenAt(ONE, start, 0)!;
    expect(cone.look).toBe(0);
    const { flight } = fly(start, LIGHT.meter.fills / 2);
    expect(flight.searchlights[0].alert).toBeCloseTo(0.5, 1);
    expect(coneSeenAt(ONE, flight, 0)!.look).toBe(0);
    expect(fly(lit(ASIDE), LIGHT.meter.fills / 2).flight.searchlights[0].alert).toBe(0);
  });

  it('drains outside it, and once empty sweeps on', () => {
    const half = fly(lit(), LIGHT.meter.fills / 2).flight;
    const away = fly({ ...half, ship: ASIDE }, LIGHT.meter.empties / 4).flight;
    expect(away.searchlights[0].alert).toBeLessThan(half.searchlights[0].alert);
    expect(away.searchlights[0].alert).toBeGreaterThan(0);
    expect(coneSeenAt(ONE, away, 0)!.look).toBe(0);
    const empty = fly(away, LIGHT.meter.empties).flight;
    expect(empty.searchlights[0].alert).toBe(0);
    expect(coneSeenAt(ONE, empty, 0)!.look).not.toBe(0);
  });

  it('sees nothing while the saucers are still coming in, and its cone shows it is not looking', () => {
    const coming: Flight = { ...lit(), t: 0 };
    expect(coneSeenAt(ONE, coming, 0)!.looking).toBe(false);
    expect(fly(coming, LIGHT.arrive * 0.9).flight.searchlights[0].alert).toBe(0);
    expect(coneSeenAt(ONE, lit(), 0)!.looking).toBe(true);
  });

  it('works out the cone from where the saucer is', () => {
    const cone = coneSeenAt(ONE, lit(), 0)!;
    expect(cone.from).toEqual(hoverAt(LIGHT, 0, LIGHT.arrive));
    expect(cone).toMatchObject({ range: LIGHT.cone.range, halfAngle: LIGHT.cone.halfAngle, alert: 0 });
  });
});

describe('the tractor beam', () => {
  const beamed = () => fly(lit(), LIGHT.meter.fills + 0.5, ONE, (f) => f.searchlights[0].beam !== null);

  it('fires once the meter is full, and counts as a hit', () => {
    const { flight, events } = beamed();
    expect(events.filter(({ type }) => type === 'beamed')).toEqual([{ type: 'beamed', searchlight: 0 }]);
    expect(events.filter(({ type }) => type === 'hit')).toHaveLength(1);
    expect(flight.hurt.hits).toBe(1);
    expect(flight.t - LIGHT.arrive).toBeCloseTo(LIGHT.meter.fills, 1);
    // The meter starts over.
    expect(flight.searchlights[0].alert).toBe(0);
  });

  it('pulls Danilo up the field a little while it holds, and he can still steer', () => {
    const { flight } = beamed();
    expect(beamSeenAt(ONE, flight, 0)).toEqual({ from: searchlightSeenAt(ONE, flight, 0), to: flight.ship });
    const after = fly(flight, LIGHT.beam.seconds + DT).flight;
    expect(after.ship.y - flight.ship.y).toBeCloseTo(LIGHT.beam.pull, 1);
    expect(beamSeenAt(ONE, after, 0)).toBeNull();
    // Never out of his band.
    const high = fly({ ...flight, ship: { x: 0, y: SHIP.band.y1 - 0.5 } }, LIGHT.beam.seconds).flight;
    expect(high.ship.y).toBe(SHIP.band.y1);
    const steered = stepFlight(ONE, flight, { ...STILL, keys: { x: 1, y: 0 } }, DT).flight;
    expect(steered.ship.x).toBeGreaterThan(flight.ship.x);
  });

  it('holds the cone still while it fires: no second hit from the same beam', () => {
    const { flight } = beamed();
    const during = fly(flight, LIGHT.beam.seconds * 0.9);
    expect(during.events.some(({ type }) => type === 'hit' || type === 'beamed')).toBe(false);
    expect(during.flight.searchlights[0].alert).toBe(0);
  });
});

describe('one beam at a time', () => {
  it('while one saucer’s beam holds, the others’ meters don’t fill: never two hits at once', () => {
    // Two saucers on the same spot, both looking straight down at Danilo, one meter just short of the other.
    const TWO: FlightPlan = { ...ONE, searchlight: { ...LIGHT, count: 2, gap: 0, cone: { ...LIGHT.cone, sweep: 0 } } };
    const start = lit(UNDER, TWO);
    const flight: Flight = {
      ...start,
      searchlights: [start.searchlights[0], { ...start.searchlights[1], alert: 0.9 }]
    };
    const { events } = fly(flight, LIGHT.meter.fills + LIGHT.beam.seconds / 2, TWO);
    expect(events.filter(({ type }) => type === 'beamed')).toEqual([{ type: 'beamed', searchlight: 1 }]);
  });

  it('while a beam holds, every cone shows it is not looking', () => {
    const TWO: FlightPlan = { ...ONE, searchlight: { ...LIGHT, count: 2 } };
    const start = lit(UNDER, TWO);
    const flight: Flight = {
      ...start,
      searchlights: [{ ...start.searchlights[0], beam: start.t }, start.searchlights[1]]
    };
    expect([0, 1].map((i) => coneSeenAt(TWO, flight, i)!.looking)).toEqual([false, false]);
    const after: Flight = { ...flight, t: start.t + LIGHT.beam.seconds };
    expect([0, 1].map((i) => coneSeenAt(TWO, after, i)!.looking)).toEqual([true, true]);
  });
});

describe('knocked out', () => {
  /** Danilo parked under it, his blaster on, its cone looking away (off to the far side). */
  const SHOOTING: FlightPlan = {
    ...ONE,
    blaster: FLIGHT_HOME.blaster,
    searchlight: { ...LIGHT, cone: { ...LIGHT.cone, range: 0 } }
  };

  it('takes its toughness of hits, then releases its pilot in a bubble', () => {
    const { flight, events } = fly(lit(UNDER, SHOOTING), 20, SHOOTING, (f) => f.searchlights[0].out !== null);
    expect(events.filter(({ type }) => type === 'searchlightStruck')).toHaveLength(LIGHT.toughness - 1);
    const out = events.find((event) => event.type === 'searchlightOut');
    expect(out).toMatchObject({ searchlight: 0 });
    expect(flight.searchlights[0]).toMatchObject({ hits: LIGHT.toughness, out: { t: flight.t } });
    expect(flight.bubbles).toHaveLength(1);
    expect(searchlightSeenAt(SHOOTING, flight, 0)).toEqual(flight.searchlights[0].out!.at);
    // Out, it has no cone and no beam.
    expect(coneSeenAt(SHOOTING, flight, 0)).toBeNull();
    expect(beamSeenAt(SHOOTING, flight, 0)).toBeNull();
  });

  it('knocked out mid-beam, the pull stops', () => {
    const { flight } = fly(lit(), LIGHT.meter.fills + 0.5, ONE, (f) => f.searchlights[0].beam !== null);
    const out: Flight = {
      ...flight,
      searchlights: [{ ...flight.searchlights[0], hits: LIGHT.toughness, out: { t: flight.t, at: UNDER } }]
    };
    expect(fly(out, 0.5).flight.ship.y).toBe(flight.ship.y);
  });
});

describe('the field holds only so much', () => {
  it('room for every searchlight pilot’s bubble at once', () => {
    expect(FLIGHT_HOME.most.bubbles).toBeGreaterThanOrEqual(FLIGHT_HOME.searchlight.count);
  });
});
