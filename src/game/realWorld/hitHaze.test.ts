// @vitest-environment happy-dom
import { describe, expect, it } from 'vitest';
import { createHitHaze } from './hitHaze';

const justHit = { hits: 1, sinceHit: 0.05 };

describe('the blue, fuzzy edges of being hit', () => {
  it('jolt the view on a fresh hit, and settle', () => {
    const haze = createHitHaze(document.createElement('div'), false);
    haze.show(justHit, 0.03);
    expect(Math.abs(haze.jolt)).toBeGreaterThan(0);
    haze.show({ hits: 1, sinceHit: 1 }, 1);
    expect(haze.jolt).toBe(0);
  });

  it('under reduced motion, only fade: no jolt', () => {
    const overlay = document.createElement('div');
    const haze = createHitHaze(overlay, true);
    for (const seconds of [0.01, 0.03, 0.07, 0.11]) {
      haze.show(justHit, seconds);
      expect(haze.jolt).toBe(0);
    }
    const edges = overlay.firstElementChild as HTMLElement;
    expect(Number(edges.style.opacity)).toBeGreaterThan(0);
  });

  it('grow with each hit and clear as the meter refills', () => {
    const overlay = document.createElement('div');
    const haze = createHitHaze(overlay, true);
    const edges = overlay.firstElementChild as HTMLElement;
    haze.show({ hits: 1, sinceHit: 2 }, 0);
    const once = Number(edges.style.opacity);
    haze.show({ hits: 2, sinceHit: 2 }, 0);
    expect(Number(edges.style.opacity)).toBeGreaterThan(once);
    haze.show({ hits: 0, sinceHit: 5 }, 0);
    expect(Number(edges.style.opacity)).toBe(0);
  });
});
