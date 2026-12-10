import { describe, expect, it } from 'vitest';
import { FLIGHT_HOME, startFlight, stepFlight, type Flight } from '@/game/core/realWorld/flight';
import {
  createFlightDebugHook,
  FLIGHT_DEBUG_GLOBAL,
  installFlightDebugHook,
  type FlightDebugTarget
} from './flightDebugHook';

const STILL = { keys: { x: 0, y: 0 }, drag: { x: 0, y: 0 } };

/** A stand-in for the booted flight: the wave from its start, nothing held. */
function fakeFlight(flight: Flight = startFlight()) {
  const world = { flight, frozen: false, frames: [] as number[] };
  const target: FlightDebugTarget = {
    plan: FLIGHT_HOME,
    flight: () => world.flight,
    paused: () => false,
    roll: () => 0,
    setFrozen(frozen) {
      world.frozen = frozen;
    },
    advance(dt) {
      world.frames.push(dt);
      world.flight = stepFlight(FLIGHT_HOME, world.flight, STILL, dt).flight;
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
    // Only the first drone has come on.
    expect(state.drones[0]).not.toBeNull();
    expect(state.drones.slice(1).every((drone) => drone === null)).toBe(true);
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
