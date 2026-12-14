import type { Flight, FlightEvent, FlightStep } from './flight';
import type { FlightPlan } from './flightPlan';
import { flyProjectiles } from './projectiles';

/**
 * The dive home (#317), the run's end. Past the last wave (the mothership
 * turned away, the flight `cleared`), the ending plays out on its own clock
 * (`Flight.homeT`), with no controls: Earth comes on to fill the view (the
 * only time it grows fast), Danilo dives through the atmosphere and clouds,
 * it fades to warm white, then the story stop, `earthInView`, holding on
 * white. The view draws it from `endingAt`; under reduced motion the dive
 * doesn't rush, it crossfades. The story stop is reached once, and from then on nothing moves.
 */

/** The flight's story stop: home, on warm white, where the homecoming (OB6) begins. */
export type FlightStoryStop = 'earthInView';

/** How far along `span` the ending is, `t` seconds in: 0 before it, 1 after, eased in and out between. */
function eased({ from, to }: { from: number; to: number }, t: number): number {
  const f = Math.min(1, Math.max(0, (t - from) / (to - from)));
  return f * f * (3 - 2 * f);
}

/** The ending `homeT` seconds in: how far Earth has come on, the dive has gone and the white has faded in, each 0..1. */
export function endingAt(
  { ending }: Pick<FlightPlan, 'ending'>,
  homeT: number
): { approach: number; dive: number; white: number } {
  return {
    approach: eased(ending.approach, homeT),
    dive: eased(ending.dive, homeT),
    white: eased(ending.white, homeT)
  };
}

/** The story stop the flight has reached: `earthInView` once the ending has played out; null before. */
export const storyStopOf = ({ ending }: Pick<FlightPlan, 'ending'>, { phase, homeT }: Flight): FlightStoryStop | null =>
  phase === 'cleared' && homeT >= ending.storyStop ? 'earthInView' : null;

/**
 * One frame of the ending: its clock (and the wave's, so the mothership
 * climbs on off and the bubbles drift) runs on, what's still in the air
 * flies off, and at its end the story stop, said once. Controls do nothing.
 */
export function stepEnding(plan: FlightPlan, flight: Flight, dt: number): FlightStep {
  if (storyStopOf(plan, flight)) return { flight, events: [] };
  const homeT = flight.homeT + dt;
  const next: Flight = {
    ...flight,
    t: flight.t + dt,
    stageT: flight.stageT + dt,
    homeT,
    shots: flyProjectiles(plan, flight.shots, flight.ship, dt),
    incoming: flyProjectiles(plan, flight.incoming, flight.ship, dt)
  };
  const events: FlightEvent[] = [];
  const stop = storyStopOf(plan, next);
  if (stop) events.push({ type: 'storyStop', stop });
  return { flight: next, events };
}
