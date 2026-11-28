import { describe, expect, it } from 'vitest';
import { clearLine, hears, wayTo } from './hearing';
import { distanceTo, footprintsOf, isSolidAt } from './labRoom';
import { SHIP_DECK } from './shipDeck';

const { walls } = SHIP_DECK;
const can = (x: number, z: number) => ({ x, z, reach: 10 });

describe('hearing a noise', () => {
  it('carries down the open corridor, but hardly through walls', () => {
    expect(hears(walls, { x: 13.5, z: 31 }, can(13.5, 24), false)).toBe(true);
    // The laundry is right behind the corridor's west wall: only a noise close by gets through.
    expect(hears(walls, { x: 13.5, z: 22.5 }, can(7.5, 22.5), false)).toBe(false);
    expect(hears(walls, { x: 13.5, z: 22.5 }, can(10.5, 22.5), false)).toBe(true);
    // Out of reach is out of reach.
    expect(hears(walls, { x: 13.5, z: 5 }, can(13.5, 31), false)).toBe(false);
  });

  it('hardly carries through a shut sliding door, but does once someone is up at it', () => {
    // The break room's side of the laundry door, and a can well inside the laundry.
    const far = { x: 4.5, z: 17, reach: 15 };
    expect(hears(walls, { x: 4.5, z: 5 }, far, false)).toBe(false);
    expect(hears(walls, { x: 4.5, z: 9 }, far, false)).toBe(true);
  });

  it('is heard by the officer at the desk from the bottom of the corridor', () => {
    expect(hears(walls, { x: 16, z: 39.6 }, can(13.5, 31), false)).toBe(true);
  });
});

describe('the way to a noise', () => {
  it('goes round the walls, through the doorways, never through a wall', () => {
    // From the corridor to the laundry: round by the break room or the security post, not through the wall between.
    const from = { x: 13.5, z: 22.5 };
    const way = wayTo(SHIP_DECK, from, { x: 6, z: 22 }, false)!;
    expect(way.at(-1)).toEqual({ x: 6, z: 22 });
    let at = from;
    for (const point of way) {
      expect(clearLine(walls, at, point, false), `${at.x},${at.z} → ${point.x},${point.z}`).toBe(true);
      expect(isSolidAt(walls, point.x, point.z)).toBe(false);
      at = point;
    }
    const zs = way.map((point) => point.z);
    expect(Math.min(...zs) < 9 || Math.max(...zs) > 33).toBe(true);
  });

  it('goes round the furniture too: across the laundry, never through a washer, the table or the sheets', () => {
    const from = { x: 6, z: 32 };
    const way = wayTo(SHIP_DECK, from, { x: 6, z: 13.5 }, false)!;
    let at = from;
    for (const point of way) {
      for (let s = 0; s <= 1; s += 0.02) {
        const x = at.x + (point.x - at.x) * s;
        const z = at.z + (point.z - at.z) * s;
        expect(
          footprintsOf(SHIP_DECK).every((footprint) => distanceTo(footprint, x, z) > 0),
          `${x},${z}`
        ).toBe(true);
      }
      at = point;
    }
  });

  it('is a straight line when nothing is in the way', () => {
    expect(wayTo(SHIP_DECK, { x: 13.5, z: 31 }, { x: 13.5, z: 24 }, false)).toEqual([{ x: 13.5, z: 24 }]);
  });

  it('doesn’t go through the storeroom’s shut door', () => {
    expect(wayTo(SHIP_DECK, { x: 13.5, z: 22.5 }, { x: 21, z: 22.5 }, false)).toBeNull();
    expect(wayTo(SHIP_DECK, { x: 13.5, z: 22.5 }, { x: 21, z: 22.5 }, true)).not.toBeNull();
  });
});
