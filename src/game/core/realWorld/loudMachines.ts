import type { EscapePlan, Escape } from './escape';
import type { Noise } from './throwables';

/**
 * A machine loud while it runs (#224): the bridge's coffee machine, running
 * while the runner stands at it making the coffee. Any noise near it then is
 * lost under the machine's: no alien hears it, wherever they are.
 */
export interface LoudMachine {
  x: number;
  z: number;
  /** A noise within this many metres of it, while it runs, is drowned out. */
  reach: number;
  /** Who works it (in `guards` order), and the post on its round where it does. */
  runner: number;
  post: number;
}

/** Machine `i` (in the plan's `machines` order) is running: its runner stood at its post, on its round. */
export function machineRunning(plan: EscapePlan, escape: Escape, i: number): boolean {
  const machine = plan.machines?.[i];
  const guard = machine && escape.guards[machine.runner];
  const post = machine && plan.guards[machine.runner]?.route.posts[machine.post];
  if (!guard || !post || guard.state !== 'patrol') return false;
  const { patrol } = guard;
  return patrol.target === machine.post && Math.hypot(post.x - patrol.x, post.z - patrol.z) <= 1e-3;
}

/** The `noises` the aliens can hear: none drowned out by a machine running near it. */
export function audible(plan: EscapePlan, escape: Escape, noises: readonly Noise[]): readonly Noise[] {
  const running = (plan.machines ?? []).filter((_, i) => machineRunning(plan, escape, i));
  if (running.length === 0 || noises.length === 0) return noises;
  return noises.filter((noise) =>
    running.every((machine) => Math.hypot(noise.x - machine.x, noise.z - machine.z) > machine.reach)
  );
}
