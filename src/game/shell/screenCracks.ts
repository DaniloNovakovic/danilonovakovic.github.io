/**
 * Hand-drawn cracks for the Out of Bounds screen destroyer (#164). Pure
 * geometry: same crack + same size, same drawing.
 *
 * - **Card cracks** (`drawScreenCrack`) break out of the card corner nearest
 *   the smash: an impact star and broken rings in the corner, and jagged runs
 *   that branch inward and stop at a clear oval in the middle, so Danilo
 *   stays visible while the card around him gives.
 * - **Glass cracks** (`drawImpactCrack`) are the browser viewport itself
 *   breaking: they burst from right where the smash landed and run across
 *   the whole screen, middle included.
 * - **Shards** (`shatterShards`): the last smash shatters the screen into
 *   pieces that fall away into black. They break along the last crack's own
 *   runs, so the glass comes apart where the lines already are.
 */
import type { ScreenCrack } from '@/game/bridge/store';

export interface CrackDrawing {
  /** Long runs and branches: the heavy lines. */
  runs: string[];
  /** Short impact lines and ring fragments at the corner. */
  impact: string[];
}

interface Viewport {
  width: number;
  height: number;
}

type Point = [number, number];

/** Half-axes of the clear middle, as fractions of the viewport. */
const CRACK_CLEAR_CENTER = { rx: 0.3, ry: 0.32 } as const;
/** How far in from its corner a crack may start, as a fraction of the viewport. */
const CORNER_INSET = 0.12;

/** Small deterministic PRNG (mulberry32), so a crack keeps its shape across renders. */
function random(seed: number): () => number {
  let a = seed >>> 0 || 1;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const round = (n: number) => Math.round(n * 10) / 10;

function polyline(points: readonly Point[]): string {
  return points.map(([x, y], i) => `${i === 0 ? 'M' : 'L'}${round(x)} ${round(y)}`).join(' ');
}

/** Inside the clear middle oval. */
export function inClearCenter([x, y]: Point, viewport: Viewport): boolean {
  const dx = (x - viewport.width / 2) / (viewport.width * CRACK_CLEAR_CENTER.rx);
  const dy = (y - viewport.height / 2) / (viewport.height * CRACK_CLEAR_CENTER.ry);
  return dx * dx + dy * dy < 1;
}

interface RunOptions {
  /** Stop short of the clear middle of this viewport. */
  viewport?: Viewport;
  /** Keep the heading within this of the starting angle (radians), so neighbouring runs never cross. */
  maxDrift?: number;
}

/** A jagged run from `from` heading `angle`, up to `length` px, with a kink every few dozen px. */
function jaggedRun(
  rand: () => number,
  from: Point,
  angle: number,
  length: number,
  { viewport, maxDrift = Infinity }: RunOptions = {}
): Point[] {
  const points: Point[] = [from];
  let travelled = 0;
  let heading = angle;
  let [px, py] = from;
  while (travelled < length) {
    const step = 18 + rand() * 34;
    heading = Math.min(angle + maxDrift, Math.max(angle - maxDrift, heading + (rand() - 0.5) * 0.55));
    const next: Point = [px + Math.cos(heading) * step, py + Math.sin(heading) * step];
    if (viewport && inClearCenter(next, viewport)) break;
    [px, py] = next;
    travelled += step;
    points.push(next);
  }
  return points;
}

export function drawScreenCrack(crack: ScreenCrack, viewport: Viewport): CrackDrawing {
  const rand = random(crack.seed);
  const { width, height } = viewport;
  // The corner nearest the hit, pulled in a little so cracks don't all share one point.
  const right = crack.x >= 0.5;
  const bottom = crack.y >= 0.5;
  const insetX = rand() * CORNER_INSET * width;
  const insetY = rand() * CORNER_INSET * height;
  const origin: Point = [right ? width - insetX : insetX, bottom ? height - insetY : insetY];
  // Into the screen: from this corner toward the middle.
  const inward = Math.atan2(height / 2 - origin[1], width / 2 - origin[0]);
  return {
    runs: fanRuns(rand, origin, inward, Math.hypot(width, height), viewport),
    impact: impactMarks(rand, origin, viewport)
  };
}

/** The break itself: short splinters and two broken rings around the origin. */
function impactMarks(rand: () => number, origin: Point, viewport: Viewport): string[] {
  const marks: string[] = [];
  const splinters = 5 + Math.floor(rand() * 3);
  for (let i = 0; i < splinters; i++) {
    const angle = (i / splinters) * Math.PI * 2 + rand() * 0.4;
    marks.push(polyline(jaggedRun(rand, origin, angle, 14 + rand() * 26, { viewport })));
  }
  for (const radius of [22 + rand() * 10, 46 + rand() * 18]) marks.push(...brokenRing(rand, origin, radius));
  return marks;
}

/** Arcs of a polygon, with gaps, like struck glass. */
function brokenRing(rand: () => number, [cx, cy]: Point, radius: number): string[] {
  const arcs: string[] = [];
  const sides = 9 + Math.floor(rand() * 4);
  for (let i = 0; i < sides; i++) {
    if (rand() < 0.35) continue;
    const a0 = (i / sides) * Math.PI * 2;
    const a1 = ((i + 1) / sides) * Math.PI * 2;
    const r0 = radius * (0.85 + rand() * 0.3);
    const r1 = radius * (0.85 + rand() * 0.3);
    arcs.push(
      polyline([
        [cx + Math.cos(a0) * r0, cy + Math.sin(a0) * r0],
        [cx + Math.cos(a1) * r1, cy + Math.sin(a1) * r1]
      ])
    );
  }
  return arcs;
}

/** Long runs fanning inward and along the edges from the corner, some branching. */
function fanRuns(rand: () => number, origin: Point, inward: number, reach: number, viewport: Viewport): string[] {
  const runs: string[] = [];
  const runCount = 4 + Math.floor(rand() * 3);
  for (let i = 0; i < runCount; i++) {
    const spread = (i / Math.max(1, runCount - 1) - 0.5) * 2.4;
    const angle = inward + spread + (rand() - 0.5) * 0.4;
    const length = reach * (0.3 + rand() * 0.4);
    const run = jaggedRun(rand, origin, angle, length, { viewport });
    runs.push(polyline(run));
    if (run.length > 4 && rand() < 0.7) {
      const from = run[2 + Math.floor(rand() * (run.length - 3))]!;
      const side = rand() < 0.5 ? -1 : 1;
      runs.push(polyline(jaggedRun(rand, from, angle + side * (0.5 + rand() * 0.6), length * 0.35, { viewport })));
    }
  }
  return runs;
}

/** How far a glass crack's main runs may wander off their heading: little enough that two never cross. */
const IMPACT_RUN_DRIFT = 0.25;

interface ImpactGeometry {
  origin: Point;
  /** The main runs out from the smash, in order around it: the glass breaks along these. */
  main: Point[][];
  /** The radius of the outermost broken ring. */
  ringRadius: number;
  drawing: CrackDrawing;
}

function impactGeometry(crack: ScreenCrack, viewport: Viewport): ImpactGeometry {
  const rand = random(crack.seed);
  const origin: Point = [crack.x * viewport.width, crack.y * viewport.height];
  const reach = Math.hypot(viewport.width, viewport.height);
  const main: Point[][] = [];
  const runs: string[] = [];
  const runCount = 6 + Math.floor(rand() * 3);
  for (let i = 0; i < runCount; i++) {
    const angle = (i / runCount) * Math.PI * 2 + (rand() - 0.5) * 0.2;
    const length = reach * (0.25 + rand() * 0.45);
    const run = jaggedRun(rand, origin, angle, length, { maxDrift: IMPACT_RUN_DRIFT });
    main.push(run);
    runs.push(polyline(run));
    if (run.length > 4 && rand() < 0.75) {
      const from = run[2 + Math.floor(rand() * (run.length - 3))]!;
      const side = rand() < 0.5 ? -1 : 1;
      runs.push(polyline(jaggedRun(rand, from, angle + side * (0.5 + rand() * 0.6), length * 0.4)));
    }
  }
  const radii = [16 + rand() * 8, 38 + rand() * 14, 70 + rand() * 20];
  const impact = radii.flatMap((radius) => brokenRing(rand, origin, radius));
  return { origin, main, ringRadius: radii[2]!, drawing: { runs, impact } };
}

/** A glass crack: bursting from right where the smash landed, out across the whole screen. */
export function drawImpactCrack(crack: ScreenCrack, viewport: Viewport): CrackDrawing {
  return impactGeometry(crack, viewport).drawing;
}

export interface ScreenShard {
  /** SVG polygon points. */
  points: string;
  /** The middle of the piece (px): it turns about this as it falls. */
  center: { x: number; y: number };
  /** Where it falls to, from where it sat, and how far it turns, in px and degrees. */
  driftX: number;
  turn: number;
  /** When it lets go, after the shatter (ms): the pieces nearest the last smash first. */
  delayMs: number;
}

/** How long the furthest shard waits before it falls. */
const SHATTER_SPREAD_MS = 520;
/** Where each wedge snaps across past the impact rings: px from the smash, and how much further it may be. */
const SHATTER_CUTS_PX = [
  [240, 120],
  [520, 160]
] as const;

const polarAngle = ([x, y]: Point, [ox, oy]: Point) => Math.atan2(y - oy, x - ox);

/** The part of `polygon` on the same side of the line a→b as `inside` (one Sutherland–Hodgman pass). */
function clipToHalfPlane(polygon: readonly Point[], a: Point, b: Point, inside: Point): Point[] {
  const cross = (p: Point) => (b[0] - a[0]) * (p[1] - a[1]) - (b[1] - a[1]) * (p[0] - a[0]);
  const keep = Math.sign(cross(inside)) || 1;
  const out: Point[] = [];
  polygon.forEach((current, i) => {
    const previous = polygon[(i + polygon.length - 1) % polygon.length]!;
    const [now, before] = [cross(current) * keep, cross(previous) * keep];
    if (now >= 0 !== before >= 0) {
      const t = before / (before - now);
      out.push([previous[0] + (current[0] - previous[0]) * t, previous[1] + (current[1] - previous[1]) * t]);
    }
    if (now >= 0) out.push(current);
  });
  return out;
}

function clipToViewport(polygon: readonly Point[], { width, height }: Viewport): Point[] {
  const middle: Point = [width / 2, height / 2];
  const corners: Point[] = [
    [0, 0],
    [width, 0],
    [width, height],
    [0, height]
  ];
  return corners.reduce<Point[]>(
    (clipped, corner, i) => clipToHalfPlane(clipped, corner, corners[(i + 1) % 4]!, middle),
    [...polygon]
  );
}

function area(polygon: readonly Point[]): number {
  let twice = 0;
  polygon.forEach(([x, y], i) => {
    const [nx, ny] = polygon[(i + 1) % polygon.length]!;
    twice += x * ny - nx * y;
  });
  return Math.abs(twice) / 2;
}

/** The first point `distance` px out along a run, or past its end, carried straight on. */
function alongRun(run: readonly Point[], origin: Point, distance: number): Point {
  const reached = run.find(([x, y]) => Math.hypot(x - origin[0], y - origin[1]) >= distance);
  if (reached) return reached;
  const angle = polarAngle(run.at(-1)!, origin);
  return [origin[0] + Math.cos(angle) * distance, origin[1] + Math.sin(angle) * distance];
}

/** The glass between two neighbouring runs: out along one, round far off-screen, back along the next. */
function wedge(origin: Point, run: readonly Point[], next: readonly Point[], far: number): Point[] {
  const from = polarAngle(run.at(-1)!, origin);
  let to = polarAngle(next.at(-1)!, origin);
  if (to <= from) to += Math.PI * 2;
  const arc: Point[] = [];
  for (let a = from; a < to; a += 0.4) arc.push([origin[0] + Math.cos(a) * far, origin[1] + Math.sin(a) * far]);
  arc.push([origin[0] + Math.cos(to) * far, origin[1] + Math.sin(to) * far]);
  return [...run, ...arc, ...[...next].reverse().slice(0, -1)];
}

/**
 * The screen shattering along the last crack: the glass between each two of
 * its runs is a piece, snapped across at the outer impact ring and twice
 * more further out. They fall one by one, nearest the last smash first.
 */
export function shatterShards(impact: ScreenCrack, viewport: Viewport): ScreenShard[] {
  const { origin, main, ringRadius } = impactGeometry(impact, viewport);
  const rand = random(impact.seed ^ 0x5eed);
  const far = Math.hypot(viewport.width, viewport.height) * 2;
  const cuts = [ringRadius, ...SHATTER_CUTS_PX.map(([at, spread]) => at + rand() * spread)];
  const farthest = Math.hypot(
    Math.max(origin[0], viewport.width - origin[0]),
    Math.max(origin[1], viewport.height - origin[1])
  );
  const pieces: Point[][] = [];
  main.forEach((run, i) => {
    const next = main[(i + 1) % main.length]!;
    let rest = clipToViewport(wedge(origin, run, next, far), viewport);
    for (const cut of cuts) {
      const [a, b] = [alongRun(run, origin, cut), alongRun(next, origin, cut)];
      // The smash side of the snap, and a point well past it for the other side.
      const beyond: Point = [a[0] + b[0] - origin[0], a[1] + b[1] - origin[1]];
      pieces.push(clipToHalfPlane(rest, a, b, origin));
      rest = clipToHalfPlane(rest, a, b, beyond);
    }
    pieces.push(rest);
  });
  return pieces
    .filter((piece) => piece.length >= 3 && area(piece) > 4)
    .map((piece) => {
      const cx = piece.reduce((sum, [x]) => sum + x, 0) / piece.length;
      const cy = piece.reduce((sum, [, y]) => sum + y, 0) / piece.length;
      return {
        points: piece.map(([x, y]) => `${round(x)},${round(y)}`).join(' '),
        center: { x: round(cx), y: round(cy) },
        driftX: round((cx - origin[0]) * 0.25 + (rand() - 0.5) * 80),
        turn: round((rand() - 0.5) * 50),
        delayMs: Math.round((Math.hypot(cx - origin[0], cy - origin[1]) / farthest) * SHATTER_SPREAD_MS + rand() * 60)
      };
    });
}
