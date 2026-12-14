import { describe, expect, it } from 'vitest';
import { SHIP_DECK, visibilityAt } from '@/game/core/realWorld';
import { createNightVision, darkAround, NIGHT_VISION } from './nightVision';

const NORTH = 0;
const SOUTH = Math.PI;
/** Under a strip in the corridor; the dark of the rooms west of it; and the dark a step south of a pool. */
const POOL = { x: 13.5, z: 26.7 };
const DARK = { x: 6.5, z: 25.5 };
const BY_A_POOL = { x: 12.5, z: 41.5 };

describe('night vision (#305)', () => {
  it('is on in full dark round him, off in a pool of light', () => {
    expect(visibilityAt(SHIP_DECK, DARK.x, DARK.z)).toBe(0);
    expect(darkAround(SHIP_DECK, DARK.x, DARK.z, SOUTH)).toBe(1);
    expect(darkAround(SHIP_DECK, POOL.x, POOL.z, SOUTH)).toBe(0);
  });

  it('fades out looking into the light just ahead: the pool he walks up to reads as lit', () => {
    expect(visibilityAt(SHIP_DECK, BY_A_POOL.x, BY_A_POOL.z)).toBe(0);
    expect(darkAround(SHIP_DECK, BY_A_POOL.x, BY_A_POOL.z, SOUTH)).toBe(1);
    expect(darkAround(SHIP_DECK, BY_A_POOL.x, BY_A_POOL.z, NORTH)).toBeLessThan(0.5);
  });

  it('fades in and out over about half a second, never in a snap', () => {
    const view = createNightVision(false);
    const first = view.step(1, 1 / 60);
    expect(first).toBeGreaterThan(0);
    expect(first).toBeLessThan(0.1);
    let amount = first;
    for (let t = 0; t < NIGHT_VISION.fadeSeconds * 4; t += 1 / 60) amount = view.step(1, 1 / 60);
    expect(amount).toBeGreaterThan(0.95);
    expect(view.step(0, 1 / 60)).toBeGreaterThan(0.9);
  });

  it('holds the grain still under reduced motion', () => {
    const still = createNightVision(true);
    const moving = createNightVision(false);
    const seeds = new Set<number>();
    for (let i = 0; i < 30; i++) {
      still.step(1, 1 / 30);
      moving.step(1, 1 / 30);
      expect(still.seed).toBe(0);
      seeds.add(moving.seed);
    }
    expect(seeds.size).toBeGreaterThan(5);
  });
});
