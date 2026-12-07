import { describe, expect, it } from 'vitest';
import { startEscape, stepEscape, type Escape } from './escape';
import { audible, machineRunning } from './loudMachines';
import { DECK_ESCAPE } from './shipDeck';
import type { Noise } from './throwables';

/**
 * The bridge's coffee machine is loud while it runs (#224): while the runner
 * stands at it making the coffee, any noise near it is lost under the
 * machine's, so a can dropped by the checkpoint doesn't wake the desk guard.
 */

const DT = 1 / 60;
const [COFFEE] = DECK_ESCAPE.machines ?? [];
const DESK_GUARD = 2;
/** A can clattering down between the coffee station and the sign-in desk: in the desk guard's earshot. */
const CAN: Noise = { x: 42.5, z: 48.5, reach: 8 };
/** The same can, down by the bulkhead door: far from the machine, still in the desk guard's earshot. */
const BY_THE_DOOR: Noise = { x: 37.5, z: 50.5, reach: 8 };

/** The runner gone from the machine: walking through the bridge door with the coffee. */
function runnerAway(escape: Escape): Escape {
  return {
    ...escape,
    guards: escape.guards.map((guard, i) =>
      i === COFFEE?.runner ? { ...guard, patrol: { ...guard.patrol, x: 46.5, z: 49.5, target: 1, waited: 0 } } : guard
    )
  };
}

/** One frame with `noise` landing, then a few seconds on: is the desk guard still asleep? */
function stillDozing(escape: Escape, noise: Noise) {
  let next = stepEscape(DECK_ESCAPE, escape, null, DT, [noise]);
  for (let t = 0; t < 1; t += DT) next = stepEscape(DECK_ESCAPE, next, null, DT);
  return next.guards[DESK_GUARD]!.state === 'dozing';
}

describe('the coffee machine, loud while it runs (#224)', () => {
  it('is on the deck: the runner works it', () => {
    expect(COFFEE).toBeDefined();
  });

  it('runs while the runner stands at it, not while it carries the coffee', () => {
    const escape = startEscape(DECK_ESCAPE);
    expect(machineRunning(DECK_ESCAPE, escape, 0)).toBe(true);
    expect(machineRunning(DECK_ESCAPE, runnerAway(escape), 0)).toBe(false);
  });

  it("doesn't run while the runner is off looking at something", () => {
    const escape = startEscape(DECK_ESCAPE);
    const looking: Escape = {
      ...escape,
      guards: escape.guards.map((guard, i) => (i === COFFEE?.runner ? { ...guard, state: 'suspicious' } : guard))
    };
    expect(machineRunning(DECK_ESCAPE, looking, 0)).toBe(false);
  });

  it('drowns a noise near it while it runs', () => {
    const escape = startEscape(DECK_ESCAPE);
    expect(audible(DECK_ESCAPE, escape, [CAN])).toEqual([]);
    expect(audible(DECK_ESCAPE, escape, [BY_THE_DOOR])).toEqual([BY_THE_DOOR]);
    expect(audible(DECK_ESCAPE, runnerAway(escape), [CAN])).toEqual([CAN]);
  });

  it('a can dropped near the machine while it runs leaves the desk guard dozing', () => {
    expect(stillDozing(startEscape(DECK_ESCAPE), CAN)).toBe(true);
  });

  it('the same can once the runner has gone with the coffee wakes it', () => {
    expect(stillDozing(runnerAway(startEscape(DECK_ESCAPE)), CAN)).toBe(false);
  });

  it('a can by the door, out from under the machine, wakes it even while it runs', () => {
    expect(stillDozing(startEscape(DECK_ESCAPE), BY_THE_DOOR)).toBe(false);
  });
});
