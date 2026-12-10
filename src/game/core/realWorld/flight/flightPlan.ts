/**
 * Flight Home (OB5, Act 5): the field, Danilo's ship, the blaster and the
 * waves, as data. The rules that run them are in `flight.ts`.
 *
 * The field is flat: `x` across (0 in the middle), `y` up the field, from
 * Danilo's end (0) to the far end (`depth`). Metres.
 */
export interface Vec {
  x: number;
  y: number;
}

/** The drone sweep (#239): drones cross in a zig-zag line, row by row down the field, round and round. */
export interface SweepPlan {
  /** How many drones in the line. */
  count: number;
  /** How fast they fly along the line. */
  speed: number;
  /** How far apart, along the line. */
  gap: number;
  /** Each row's `y`, from the far end down; an even number, so the line comes back round to where it began. */
  rows: readonly number[];
  /** Each row runs from `-reach` to `reach`: a little past the field's sides, so they turn out of the way. */
  reach: number;
  /** One time round the line, in metres (`sweepLap` works it out). */
  lap: number;
  /** A drone's size, for being hit. */
  radius: number;
  /** Each drone over the field fires a bolt this often (staggered drone to drone). */
  fireEvery: number;
  /** Bolts fall straight down the field this fast. */
  boltSpeed: number;
  boltRadius: number;
}

export interface FlightPlan {
  field: { width: number; depth: number };
  ship: {
    /** Where the ship can go: a band along the bottom of the field. */
    band: { x0: number; x1: number; y0: number; y1: number };
    start: Vec;
    /** Top speed on the keys. */
    speed: number;
    radius: number;
  };
  /** Danilo's blaster fires by itself, a shot every `every` seconds, straight up the field. */
  blaster: { every: number; speed: number; radius: number };
  sweep: SweepPlan;
}

/** The corners of a sweep's line, in order, closing back on the first: across, down a row, back. */
export function sweepPath({ rows, reach }: Pick<SweepPlan, 'rows' | 'reach'>): Vec[] {
  return rows.flatMap((y, row) => {
    const from = row % 2 === 0 ? -reach : reach;
    return [
      { x: from, y },
      { x: -from, y }
    ];
  });
}

/** One time round the line, in metres: the rows, the drops between them, and the climb back to the top. */
function sweepLap(plan: Pick<SweepPlan, 'rows' | 'reach'>): number {
  const path = sweepPath(plan);
  return path.reduce((sum, point, i) => {
    const next = path[(i + 1) % path.length];
    return sum + Math.hypot(next.x - point.x, next.y - point.y);
  }, 0);
}

/**
 * Where drone `i` is `t` seconds into the sweep, whether or not it's been
 * popped; null before it has come on. They come on one after another at the
 * line's start, off the field's far left.
 */
export function droneAt(sweep: SweepPlan, i: number, t: number): Vec | null {
  const along = sweep.speed * t - i * sweep.gap;
  if (along < 0) return null;
  const path = sweepPath(sweep);
  let left = along % sweep.lap;
  for (let k = 0; k < path.length; k++) {
    const from = path[k];
    const to = path[(k + 1) % path.length];
    const length = Math.hypot(to.x - from.x, to.y - from.y);
    if (left <= length) {
      const f = length ? left / length : 0;
      return { x: from.x + (to.x - from.x) * f, y: from.y + (to.y - from.y) * f };
    }
    left -= length;
  }
  return { ...path[0] };
}

const SWEEP_ROWS = [19, 16, 13, 10] as const;
const SWEEP_REACH = 9.5;

export const FLIGHT_HOME: FlightPlan = {
  field: { width: 16, depth: 22 },
  ship: {
    band: { x0: -7.2, x1: 7.2, y0: 1, y1: 6 },
    start: { x: 0, y: 2 },
    speed: 9,
    radius: 0.55
  },
  blaster: { every: 0.4, speed: 18, radius: 0.15 },
  sweep: {
    count: 12,
    speed: 6,
    gap: 1.8,
    rows: SWEEP_ROWS,
    reach: SWEEP_REACH,
    lap: sweepLap({ rows: SWEEP_ROWS, reach: SWEEP_REACH }),
    radius: 0.65,
    fireEvery: 8,
    boltSpeed: 6,
    boltRadius: 0.25
  }
};
