import { describe, expect, it } from 'vitest';
import { endingAt, storyStopOf } from './ending';
import { SHIP_SKIPPED, startFlight, stepFlight, type Flight, type FlightEvent } from './flight';
import { FLIGHT_HOME } from './flightPlan';
import { holdFire } from './patterns';
import { runOf } from './stages';
import { DT, STILL } from './testPilot';

const PLAN = holdFire(FLIGHT_HOME);
const { ending } = PLAN;

/** The last wave, the mothership (#243), every emitter dark and turned away: the next frame clears it. */
function lastFrame(): Flight {
  const fight = startFlight(SHIP_SKIPPED, PLAN, runOf(PLAN).length - 1);
  const gone = { t: -PLAN.mothership.leaves, at: { x: 0, y: 18 } };
  return { ...fight, mothership: { ...fight.mothership!, out: gone } };
}

/** Step `flight` on `seconds` with `input` held, collecting the events. */
function fly(flight: Flight, seconds: number, input = STILL) {
  const events: FlightEvent[] = [];
  let now = flight;
  for (let t = 0; t < seconds - 1e-9; t += DT) {
    const step = stepFlight(PLAN, now, input, DT);
    now = step.flight;
    events.push(...step.events);
  }
  return { flight: now, events };
}

describe('the dive home (#317)', () => {
  it('Earth comes on, then the dive, then warm white, each eased and seconds long, all done before the story stop', () => {
    expect(endingAt(PLAN, 0)).toEqual({ approach: 0, dive: 0, white: 0 });
    // Slow enough to read: each takes seconds, not a snap.
    expect(ending.approach.to - ending.approach.from).toBeGreaterThanOrEqual(4);
    expect(ending.dive.to - ending.dive.from).toBeGreaterThanOrEqual(3);
    expect(ending.white.to - ending.white.from).toBeGreaterThanOrEqual(2);
    // In order, each overlapping the next: Earth fills the view as the dive starts, the white comes up in the clouds.
    expect(ending.approach.from).toBeLessThan(ending.dive.from);
    expect(ending.dive.from).toBeLessThan(ending.approach.to);
    expect(ending.white.from).toBeGreaterThan(ending.dive.from);
    expect(ending.white.from).toBeLessThan(ending.dive.to);
    const mid = endingAt(PLAN, (ending.approach.from + ending.approach.to) / 2);
    expect(mid.approach).toBeCloseTo(0.5);
    expect(mid.white).toBe(0);
    // Eased: it eases in, not off at full speed.
    expect(endingAt(PLAN, ending.approach.from + 0.3).approach).toBeLessThan(0.3 / 6);
    expect(endingAt(PLAN, ending.storyStop)).toEqual({ approach: 1, dive: 1, white: 1 });
    expect(Math.max(ending.approach.to, ending.dive.to, ending.white.to)).toBeLessThan(ending.storyStop);
  });

  it('past the last wave the ending plays itself: no controls, then the story stop once, and everything holds still', () => {
    const cleared = stepFlight(PLAN, lastFrame(), STILL, DT).flight;
    expect(cleared.phase).toBe('cleared');
    expect(storyStopOf(PLAN, cleared)).toBeNull();

    // Steering does nothing: the ship stays put while the ending's clock runs.
    const steer = { ...STILL, keys: { x: 1, y: 1 }, fire: true, auto: false };
    const { flight: halfway, events: early } = fly(cleared, ending.storyStop / 2, steer);
    expect(halfway.ship).toEqual(cleared.ship);
    expect(halfway.shots).toHaveLength(0);
    expect(halfway.homeT).toBeCloseTo(ending.storyStop / 2, 1);
    expect(early).toEqual([]);

    const { flight: home, events } = fly(halfway, ending.storyStop / 2 + 0.1);
    expect(storyStopOf(PLAN, home)).toBe('earthInView');
    expect(events).toEqual([{ type: 'storyStop', stop: 'earthInView' }]);
    expect(stepFlight(PLAN, home, steer, DT).flight).toBe(home);
  });

  it('the mothership climbs on off and the bubbles drift on through the ending (the wave’s clock runs)', () => {
    const cleared = stepFlight(PLAN, lastFrame(), STILL, DT).flight;
    const later = fly(cleared, 2).flight;
    expect(later.t).toBeCloseTo(cleared.t + 2, 1);
    expect(later.stageT).toBeCloseTo(cleared.stageT + 2, 1);
  });

  it('no story stop while still flying, however long', () => {
    expect(storyStopOf(PLAN, { ...startFlight(), homeT: 99 })).toBeNull();
  });
});
