import { describe, expect, it } from 'vitest';
import { nextStage, SHIP_SKIPPED, startFlight, stepFlight, tryAgain, type Flight } from './flight';
import { FLIGHT_HOME, type FlightPlan } from './flightPlan';
import { earthAppearsAt, earthSizeAt, towardHome } from './home';
import { holdFire } from './patterns';
import { runOf, stageStart } from './stages';
import { DT, flyRun, STILL } from './testPilot';

const PLAN = FLIGHT_HOME;
const WAVES = runOf(PLAN).length;
const RELAY = stageStart(PLAN, 2);
/** Nobody shoots, Danilo's blaster off: the flight just flies on. */
const QUIET: FlightPlan = { ...holdFire(PLAN), blaster: { ...PLAN.blaster, every: Infinity } };

/** Step `flight` on `seconds`, still. */
function fly(flight: Flight, seconds: number, plan = QUIET) {
  let now = flight;
  for (let t = 0; t < seconds - 1e-9; t += DT) now = stepFlight(plan, now, STILL, DT).flight;
  return now;
}

describe('Earth on the way home (#317)', () => {
  // A long simulated flight: under 2 s alone, past the 5 s default when the whole suite runs in parallel.
  it('comes into view at the relay station: not in view before, however long he flies', { timeout: 20_000 }, () => {
    expect(earthAppearsAt(PLAN)).toBe(RELAY);
    for (let wave = 0; wave < RELAY; wave++) {
      const flown = fly(startFlight(SHIP_SKIPPED, QUIET, wave), 120);
      expect(flown.wave).toBe(wave);
      expect(earthSizeAt(PLAN, flown.homeward)).toBe(0);
    }
    // From the relay station on, it's there and growing.
    const atTheStation = fly(startFlight(SHIP_SKIPPED, QUIET, RELAY), 10);
    expect(earthSizeAt(PLAN, atTheStation.homeward)).toBeGreaterThan(0);
  });

  it('grows steadily with how far home he is: never back, no jumps, full size as the last wave ends', () => {
    let last = 0;
    for (let homeward = 0; homeward <= WAVES + 1; homeward += 0.01) {
      const size = earthSizeAt(PLAN, homeward);
      expect(size).toBeGreaterThanOrEqual(last);
      expect(size - last).toBeLessThan(0.01);
      last = size;
    }
    expect(earthSizeAt(PLAN, WAVES)).toBe(1);
  });

  it('how far home runs on while he flies, never past the wave he’s on, catching up after a quick wave', () => {
    const { pace, catchUp } = PLAN.earth;
    expect(towardHome(PLAN, 3.2, 3, 1)).toBeCloseTo(3.2 + pace);
    expect(towardHome(PLAN, 3.99, 3, 1)).toBe(4);
    expect(towardHome(PLAN, 2.5, 3, 1)).toBeCloseTo(2.5 + pace * catchUp);
    // Back at an earlier checkpoint, it holds where it got.
    expect(towardHome(PLAN, 6.4, 5, 1)).toBe(6.4);
  });

  it('a long wave: it holds at the wave’s end, then grows on as the next starts', () => {
    const flown = fly(startFlight(SHIP_SKIPPED, QUIET, RELAY), 60);
    expect(flown.wave).toBe(RELAY);
    expect(flown.homeward).toBeCloseTo(RELAY + 1);
  });

  it('Try again and a results card keep it where it got (no jump back to the checkpoint)', () => {
    const flown = fly(startFlight(SHIP_SKIPPED, QUIET, RELAY), 12);
    const downed = tryAgain({ ...flown, phase: 'downed' }, QUIET);
    expect(downed.wave).toBe(RELAY);
    expect(downed.homeward).toBe(flown.homeward);
    const flownOn = nextStage({ ...flown, wave: RELAY + 1, phase: 'results' }, QUIET);
    expect(flownOn.wave).toBe(RELAY + 2);
    expect(flownOn.homeward).toBe(flown.homeward);
    // Behind a card it holds still.
    const card = { ...flown, phase: 'results' as const };
    expect(stepFlight(QUIET, card, STILL, 1).flight.homeward).toBe(flown.homeward);
  });

  it('a scripted run of the whole flight, Try agains and all: Earth only ever grows, a little a frame', () => {
    const { pace, catchUp } = PLAN.earth;
    const most = (pace * catchUp) / (WAVES - RELAY);
    let last = 0;
    let shrank = 0;
    let jumped = 0;
    let seen = false;
    const run = flyRun(PLAN, {
      watch(flight) {
        const size = earthSizeAt(PLAN, flight.homeward);
        if (size < last) shrank++;
        // A frame of the run is at most a 1/60 s step (a hit-stop holds; never more).
        if (size - last > most * DT + 1e-9) jumped++;
        seen ||= size > 0 && flight.wave >= RELAY;
        if (flight.wave < RELAY) expect(size).toBe(0);
        last = size;
      }
    });
    expect(run.flight.phase).toBe('cleared');
    expect(seen).toBe(true);
    expect(shrank).toBe(0);
    expect(jumped).toBe(0);
  });
});
