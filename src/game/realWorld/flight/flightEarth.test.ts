import { describe, expect, it } from 'vitest';
import { cloudAt } from './flightDive';
import { earthOnScreen, earthRadius } from './flightEarth';

describe('Earth as each camera sees it (#317)', () => {
  it('ahead: up-screen tilted top-down, right of the field side-on (behind the mothership), the middle at the end', () => {
    const [tx, ty] = earthOnScreen(0.5, 0, 0);
    expect(ty).toBeGreaterThan(0.5);
    expect(Math.abs(tx)).toBeLessThan(0.4);
    const [sx] = earthOnScreen(0.5, 1, 0);
    expect(sx).toBeGreaterThan(0.5);
    expect(earthOnScreen(0.5, 1, 1)).toEqual([0, 0]);
  });

  it('barely slides as it grows: a small share of the screen over the whole way', () => {
    for (const side of [0, 1]) {
      const [x0, y0] = earthOnScreen(0, side, 0);
      const [x1, y1] = earthOnScreen(1, side, 0);
      expect(Math.hypot(x1 - x0, y1 - y0)).toBeLessThan(0.2);
    }
  });

  it('grows steadily on the way, then fast to fill the view in the approach (less far under reduced motion)', () => {
    expect(earthRadius(1, 0, 0.8)).toBeGreaterThan(earthRadius(0.5, 0, 0.8));
    expect(earthRadius(1, 1, 0.8)).toBeCloseTo(0.8);
    // Exponential: most of the growth comes late.
    const half = earthRadius(1, 0.5, 0.8);
    expect(half - earthRadius(1, 0, 0.8)).toBeLessThan(earthRadius(1, 1, 0.8) - half);
    expect(earthRadius(1, 1, 0.32)).toBeLessThan(earthRadius(1, 1, 0.8));
  });
});

describe('the dive’s clouds (#317)', () => {
  it('none before the dive; then they rush out from the middle, swelling', () => {
    expect(cloudAt(0, 0, false).opacity).toBe(0);
    const early = cloudAt(0, 0.05, false);
    const later = cloudAt(0, 0.15, false);
    expect(later.scale).toBeGreaterThan(early.scale);
    expect(later.opacity).toBeGreaterThan(0);
  });

  it('under reduced motion they don’t move: a crossfade, stronger as the dive goes', () => {
    const a = cloudAt(2, 0.2, true);
    const b = cloudAt(2, 0.8, true);
    expect(b.scale).toBe(a.scale);
    expect(b.opacity).toBeGreaterThan(a.opacity);
  });
});
