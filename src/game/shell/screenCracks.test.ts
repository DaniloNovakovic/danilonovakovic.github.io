import { describe, expect, it } from 'vitest';
import { drawImpactCrack, drawScreenCrack, inClearCenter, type ScreenShard, shatterShards } from './screenCracks';

const VIEWPORT = { width: 1280, height: 800 };

function points(paths: readonly string[]): [number, number][] {
  return paths.flatMap((d) => [...d.matchAll(/[ML](-?[\d.]+) (-?[\d.]+)/g)].map(([, x, y]) => [Number(x), Number(y)]));
}

describe('drawScreenCrack', () => {
  it('draws the same crack every time for the same seed and viewport', () => {
    const crack = { x: 0.4, y: 0.6, seed: 1234 };
    expect(drawScreenCrack(crack, VIEWPORT)).toEqual(drawScreenCrack(crack, VIEWPORT));
  });

  it('breaks out of the corner nearest the hit', () => {
    const [startX, startY] = points(drawScreenCrack({ x: 0.8, y: 0.2, seed: 7 }, VIEWPORT).runs)[0]!;
    expect(startX).toBeGreaterThan(VIEWPORT.width * 0.85);
    expect(startY).toBeLessThan(VIEWPORT.height * 0.15);
  });

  it('runs a long way, but never into the clear middle where the game is', () => {
    for (let seed = 1; seed <= 40; seed++) {
      const crack = { x: (seed % 4) / 4 + 0.1, y: (seed % 3) / 3 + 0.1, seed };
      const { runs, impact } = drawScreenCrack(crack, VIEWPORT);
      const all = points([...runs, ...impact]);
      expect(all.some((p) => inClearCenter(p, VIEWPORT))).toBe(false);
      const [ox, oy] = points(runs)[0]!;
      expect(Math.max(...all.map(([x, y]) => Math.hypot(x - ox, y - oy)))).toBeGreaterThan(200);
    }
  });

  it('gives different seeds different shapes', () => {
    const a = drawScreenCrack({ x: 0.5, y: 0.5, seed: 1 }, VIEWPORT);
    const b = drawScreenCrack({ x: 0.5, y: 0.5, seed: 2 }, VIEWPORT);
    expect(a.runs).not.toEqual(b.runs);
  });
});

describe('drawImpactCrack', () => {
  it('bursts from right where the smash was, even in the middle, and runs far across the screen', () => {
    const crack = { x: 0.5, y: 0.5, seed: 99 };
    const { runs, impact } = drawImpactCrack(crack, VIEWPORT);
    expect(points(runs)[0]).toEqual([640, 400]);
    expect(points(impact).every(([x, y]) => Math.hypot(x - 640, y - 400) < 110)).toBe(true);
    const reach = Math.max(...points(runs).map(([x, y]) => Math.hypot(x - 640, y - 400)));
    expect(reach).toBeGreaterThan(300);
    expect(drawImpactCrack(crack, VIEWPORT)).toEqual(drawImpactCrack(crack, VIEWPORT));
  });
});

describe('shatterShards', () => {
  it('cuts the whole screen into pieces, the ones nearest the last smash falling first', () => {
    for (const impact of [
      { x: 0.1, y: 0.1, seed: 5 },
      { x: 0.5, y: 0.5, seed: 77 },
      { x: 0.9, y: 0.7, seed: 4242 }
    ]) {
      const shards = shatterShards(impact, VIEWPORT);
      expect(shards.length).toBeGreaterThan(12);
      // Nothing left uncovered, nothing doubled up.
      const covered = shards.reduce((sum, shard) => sum + area(corners(shard.points)), 0);
      expect(Math.abs(covered / (VIEWPORT.width * VIEWPORT.height) - 1)).toBeLessThan(0.001);
      const from = (s: ScreenShard) => Math.hypot(s.center.x - impact.x * 1280, s.center.y - impact.y * 800);
      const byDistance = [...shards].sort((a, b) => from(a) - from(b));
      expect(byDistance[0]!.delayMs).toBeLessThan(byDistance.at(-1)!.delayMs);
      expect(shatterShards(impact, VIEWPORT)).toEqual(shards);
    }
  });

  it('breaks along the last crack: its first run is a shard edge, point for point', () => {
    const impact = { x: 0.4, y: 0.6, seed: 31 };
    const run = points([drawImpactCrack(impact, VIEWPORT).runs[0]!]).filter(
      ([x, y]) => x > 0 && x < 1280 && y > 0 && y < 800
    );
    expect(run.length).toBeGreaterThan(5);
    const shardCorners = shatterShards(impact, VIEWPORT).flatMap((s) => corners(s.points));
    for (const [x, y] of run) {
      expect(shardCorners.some(([cx, cy]) => Math.hypot(cx - x, cy - y) < 0.2)).toBe(true);
    }
  });
});

function corners(points: string): [number, number][] {
  return points.split(' ').map((p) => p.split(',').map(Number) as [number, number]);
}

function area(polygon: readonly [number, number][]): number {
  let twice = 0;
  polygon.forEach(([x, y], i) => {
    const [nx, ny] = polygon[(i + 1) % polygon.length]!;
    twice += x * ny - nx * y;
  });
  return Math.abs(twice) / 2;
}
