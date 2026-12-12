import type { Escape } from './escape';
import { floorOf, type Explorer } from './explorer';
import type { Floor } from './freightLift';
import type { CellCenter } from './labRoom';

/**
 * Who opens `floor`'s sliding doors (`P`, `autoDoorOpen`) by walking up to
 * them, in that floor's own coordinates (#259): Danilo while he's on it; on
 * the deck the aliens and the drone out on its round; the drone on its errand
 * on whichever floor it's on. Every floor's doors open by this one rule, so
 * none stays shut in front of whoever walks through it.
 */
export function doorOpenersOn(floor: Floor, escape: Escape, explorer: Explorer): CellCenter[] {
  const openers: CellCenter[] = [];
  if (floorOf(explorer.room) === floor) openers.push(explorer.walker);
  if (floor === 'deck') {
    openers.push(...escape.guards.map((guard) => guard.patrol));
    if (escape.drone) openers.push(escape.drone.patrol);
  }
  if (escape.errand?.floor === floor) openers.push(escape.errand.patrol);
  return openers;
}
