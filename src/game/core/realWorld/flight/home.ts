import type { FlightPlan } from './flightPlan';
import { runOf, stageStart } from './stages';

/**
 * Earth on the way home (#317): the destination of the whole flight, not
 * something that turns up at the end. How far home Danilo has come is
 * `Flight.homeward`, in waves: it runs on while he flies (`towardHome`), and
 * never goes back, through results cards, Try again and checkpoints alike.
 * Earth's size is a function of it alone (`earthSizeAt`): not in view before
 * its stage (`plan.earth.appears`), then growing steadily from nothing to its
 * full size as the last wave ends. The dive (`ending.ts`) takes it from there.
 */

/**
 * How far home one frame on, `dt` seconds flown in wave `wave`: `pace` waves
 * a second (`catchUp` times as fast while behind the wave he's on), never
 * past that wave's end, and never back (a Try again goes back a wave or two;
 * Earth doesn't).
 */
export function towardHome({ earth }: Pick<FlightPlan, 'earth'>, homeward: number, wave: number, dt: number): number {
  const rate = homeward < wave ? earth.pace * earth.catchUp : earth.pace;
  return Math.max(homeward, Math.min(wave + 1, homeward + rate * dt));
}

/** Where Earth comes into view, in waves: the start of its stage. */
export const earthAppearsAt = (plan: FlightPlan) =>
  stageStart(
    plan,
    plan.stages.findIndex(({ name }) => name === plan.earth.appears)
  );

/** Earth's size `homeward` waves home, 0..1: 0 (not in view) before its stage, growing steadily to 1 at the run's end. */
export function earthSizeAt(plan: FlightPlan, homeward: number): number {
  const from = earthAppearsAt(plan);
  const to = runOf(plan).length;
  return Math.min(1, Math.max(0, (homeward - from) / (to - from)));
}
