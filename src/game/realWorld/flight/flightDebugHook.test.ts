import { describe, expect, it } from 'vitest';
import { FLIGHT_HOME, SHIP_SKIPPED, startFlight, stepFlight, type Flight } from '@/game/core/realWorld/flight';
import {
  createFlightDebugHook,
  FLIGHT_DEBUG_GLOBAL,
  installFlightDebugHook,
  type FlightDebugTarget
} from './flightDebugHook';
import { firstWave } from '@/game/core/realWorld/flight';

const STILL = { keys: { x: 0, y: 0 }, drag: { x: 0, y: 0 }, fire: false, auto: true };

/** A stand-in for the booted flight: the wave from its start, nothing held. */
function fakeFlight(flight: Flight = startFlight()) {
  const world = { flight, frozen: false, frames: [] as number[] };
  const target: FlightDebugTarget = {
    plan: FLIGHT_HOME,
    flight: () => world.flight,
    paused: () => false,
    roll: () => 0,
    side: () => 0,
    back: () => 0,
    setFrozen(frozen) {
      world.frozen = frozen;
    },
    advance(dt) {
      world.frames.push(dt);
      world.flight = stepFlight(FLIGHT_HOME, world.flight, STILL, dt).flight;
    },
    stage(flight) {
      world.flight = flight;
    }
  };
  return { world, target };
}

describe('__flightDebug', () => {
  it('reads the field: the ship, the drones, the meter, what the ship handed over', () => {
    const { target } = fakeFlight();
    const state = createFlightDebugHook(target).state();
    expect(state).toMatchObject({
      phase: 'flying',
      wave: 'droneSweep',
      t: 0,
      ship: FLIGHT_HOME.ship.start,
      hurt: { hits: 0, level: 0, sinceHit: null },
      dronesLeft: FLIGHT_HOME.sweep.count,
      outcome: { stuns: 0, crewFled: false },
      paused: false
    });
    // Only the first drone has come on; no saucers, bubbles or pods in the sweep.
    expect(state.drones[0]).not.toBeNull();
    expect(state.drones.slice(1).every((drone) => drone === null)).toBe(true);
    expect(state).toMatchObject({ saucers: [], saucersLeft: 0, bubbles: [], spikes: [] });
    expect(state.pods).toEqual(Array.from({ length: FLIGHT_HOME.pods.count }, () => null));
  });

  it('reads the formation: the saucers, the diver, the bubbles, the fled crew’s pods', () => {
    const formation = firstWave(FLIGHT_HOME, 'formation');
    const start = startFlight({ ...SHIP_SKIPPED, crewFled: true }, FLIGHT_HOME, formation);
    const flight: Flight = {
      ...start,
      t: FLIGHT_HOME.pods.start + 1,
      dive: { saucer: 1, from: FLIGHT_HOME.pods.start, x: 0 },
      saucers: start.saucers.map((saucer, s) => (s === 0 ? { hits: 3, out: { t: 4, at: { x: -3, y: 12 } } } : saucer)),
      bubbles: [{ from: { x: -3, y: 12 }, t: 4 }]
    };
    const state = createFlightDebugHook(fakeFlight(flight).target).state();
    expect(state.wave).toBe('formation');
    expect(state.saucers[0]).toEqual({ x: -3, y: 12, hits: 3, diving: false, out: 4 });
    expect(state.saucers[1]).toMatchObject({ hits: 0, diving: true, out: null });
    expect(state.saucersLeft).toBe(state.saucers.length - 1);
    expect(state.bubbles).toHaveLength(1);
    expect(state.bubbles[0].x).toBeLessThan(-3);
    expect(state.pods[0]).not.toBeNull();
    expect(state.outcome.crewFled).toBe(true);
  });

  it('reads the searchlights: their meters, cones and beams', () => {
    const wave = firstWave(FLIGHT_HOME, 'searchlight');
    const start = startFlight(SHIP_SKIPPED, FLIGHT_HOME, wave);
    const flight: Flight = {
      ...start,
      t: 5,
      searchlights: start.searchlights.map((light, i) =>
        i === 0
          ? { ...light, hits: 5, out: { t: 4, at: { x: -5, y: 15 } } }
          : i === 1
            ? { ...light, alert: 0.4 }
            : { ...light, beam: 4.5 }
      )
    };
    const state = createFlightDebugHook(fakeFlight(flight).target).state();
    expect(state.wave).toBe('searchlight');
    expect(state.searchlights[0]).toMatchObject({ x: -5, y: 15, hits: 5, out: 4, look: null, beaming: false });
    expect(state.searchlights[1]).toMatchObject({ alert: 0.4, out: null, beaming: false });
    expect(state.searchlights[1].look).toEqual(expect.any(Number));
    expect(state.searchlights[2].beaming).toBe(true);
    expect(state.searchlightsLeft).toBe(2);
  });

  it('reads the power-ups: the drops, what’s on and the drone buddy', () => {
    const start = startFlight();
    expect(createFlightDebugHook(fakeFlight(start).target).state().powerUps).toEqual({
      drops: [],
      on: { coffee: 0, buddy: 0, wide: 0, patch: 0 },
      buddy: null
    });
    const flight: Flight = {
      ...start,
      powerUps: {
        ...start.powerUps,
        drops: [{ kind: 'wide', from: { x: 2, y: 14 }, age: 1 }],
        left: { ...start.powerUps.left, buddy: 3, coffee: 1.5 }
      }
    };
    const { powerUps } = createFlightDebugHook(fakeFlight(flight).target).state();
    expect(powerUps.drops).toEqual([{ kind: 'wide', x: 2, y: 14 - FLIGHT_HOME.powerUps.fall }]);
    expect(powerUps.on).toMatchObject({ buddy: 3, coffee: 1.5, wide: 0 });
    const { x, y } = powerUps.buddy!;
    expect(Math.hypot(x - start.ship.x, y - start.ship.y)).toBeCloseTo(FLIGHT_HOME.powerUps.buddy.orbit, 5);
  });

  it('lets go one of each power-up across the far end, to see them side by side', () => {
    const { target } = fakeFlight();
    const { powerUps } = createFlightDebugHook(target).letGo(4);
    expect(powerUps.drops.map(({ kind }) => kind)).toEqual(['coffee', 'buddy', 'wide', 'patch']);
    expect(powerUps.drops.map(({ x }) => x)).toEqual([-6, -2, 2, 6]);
    expect(new Set(powerUps.drops.map(({ y }) => y)).size).toBe(1);
    expect(createFlightDebugHook(target).letGo(4, []).powerUps.drops).toEqual([]);
  });

  it('reads the mothership (#243): its emitters, its beams’ cycle and beams, and the camera', () => {
    const fight = firstWave(FLIGHT_HOME, 'mothership');
    const { arrive, beams, emitters } = FLIGHT_HOME.mothership;
    const start = startFlight(SHIP_SKIPPED, FLIGHT_HOME, fight);
    const flight: Flight = {
      ...start,
      t: arrive + beams.warn + 0.5,
      mothership: {
        ...start.mothership!,
        emitters: emitters.map((_, i) => (i ? 0 : FLIGHT_HOME.mothership.emitter.toughness))
      }
    };
    const { target } = fakeFlight(flight);
    const state = createFlightDebugHook({ ...target, side: () => 1 }).state();
    expect(state.wave).toBe('mothership');
    expect(state.side).toBe(1);
    expect(state.mothership).toMatchObject({ lit: emitters.length - 1, phase: 'beams', out: null, podsScooped: 0 });
    expect(state.mothership!.emitters[0].dark).toBe(true);
    // Emitter 0 dark: this time round's beams (the even ones') are emitter 2's alone.
    expect(state.mothership!.beams).toHaveLength(1);
    expect(state.mothership!.beams.every(({ on }) => on)).toBe(true);
    expect(createFlightDebugHook(fakeFlight().target).state().mothership).toBeNull();
    // Skipped to, from its start.
    const skipped = createFlightDebugHook(fakeFlight().target).skipTo('mothership');
    expect(skipped).toMatchObject({ wave: 'mothership', t: 0, stage: 3 });
    expect(skipped.mothership!.lit).toBe(emitters.length);
  });

  it('steps in 1/60 s frames and hands back the state', () => {
    const { world, target } = fakeFlight();
    const state = createFlightDebugHook(target).step(0.5);
    expect(world.frames).toHaveLength(30);
    expect(state.t).toBeCloseTo(0.5);
    expect(state.shots).toBeGreaterThan(0);
  });

  it('pause freezes the clock; uninstalling lets it run and removes the hook', () => {
    const { world, target } = fakeFlight();
    const window: Record<string, unknown> = {};
    const uninstall = installFlightDebugHook(window, target);
    (window[FLIGHT_DEBUG_GLOBAL] as ReturnType<typeof createFlightDebugHook>).pause();
    expect(world.frozen).toBe(true);
    uninstall();
    expect(world.frozen).toBe(false);
    expect(window[FLIGHT_DEBUG_GLOBAL]).toBeUndefined();
  });
});
