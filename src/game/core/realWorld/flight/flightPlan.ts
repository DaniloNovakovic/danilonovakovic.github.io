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
  /** A drone's size, for being hit. */
  radius: number;
  /** Each drone over the field fires a spiky shot this often (staggered drone to drone): machines fire hard. */
  fireEvery: number;
  /** They fly at where Danilo is, this fast. */
  spikeSpeed: number;
}

/** What Danilo can knock out: the sweep's drones, the formation's saucers, the searchlight saucers. */
export type Enemy = 'drone' | 'saucer' | 'searchlight';

/** The waves, in the order they're flown; the story stop comes after the last. */
export type WaveName = 'droneSweep' | 'formation' | 'searchlight';

/**
 * The formation (#240): a tidy grid of crewed saucers that comes in from the
 * far end and sways side to side, breaking off one ship at a time to dive at
 * Danilo. Saucer `s` sits in column `s % columns`, row `floor(s / columns)` (row 0 the front).
 */
export interface FormationPlan {
  columns: number;
  rows: number;
  /** Between slots: across, and up the field. */
  gap: Vec;
  /** The front row's `y`, once it's in. */
  front: number;
  /** It comes in from this far past where it sits, over `arrive` seconds. */
  enter: number;
  arrive: number;
  /** It sways this far either side, there and back once every `every` seconds. */
  sway: { reach: number; every: number };
  /** A saucer's size, for being hit. */
  radius: number;
  /** Hits that knock a saucer out. */
  toughness: number;
  /** A knocked-out saucer sputters down this long, then is gone from view. */
  sputter: number;
  /**
   * One ship breaks off at a time: `every` seconds after the last one's back
   * (or knocked out), for `seconds`, down to `low` over where Danilo was and back up.
   * It fires `spikes` spiky shots on the way down.
   */
  dive: { every: number; seconds: number; low: number; spikes: number };
  /** Each saucer still in the grid fires a soft shot this often (staggered). */
  fireEvery: number;
  /** Soft and spiky shots fly at where Danilo is, this fast. */
  boltSpeed: number;
  spikeSpeed: number;
}

/**
 * The searchlight saucers (#241): crewed saucers hovering across the far end,
 * each sweeping the deck cameras' pink cone down the field. With Danilo in
 * it, its "?" meter fills and the cone stops and stares, as a camera's does;
 * out of it, the meter drains and the cone sweeps on once it's empty. Full,
 * the saucer fires a tractor beam: a hit, and it pulls Danilo up the field a
 * little. Saucer `i` hovers in place `i` of `count`, `gap` apart across the middle.
 */
export interface SearchlightPlan {
  count: number;
  gap: number;
  /** How far up the field they hover, once they're in. */
  y: number;
  /** They come in from this far past where they hover, over `arrive` seconds; the cones only look once they're in. */
  enter: number;
  arrive: number;
  /** They drift this far either side, there and back once every `every` seconds. */
  drift: { reach: number; every: number };
  /** A saucer's size, for being hit; hits that knock one out; how long it sputters down. */
  radius: number;
  toughness: number;
  sputter: number;
  /**
   * Each cone looks down the field, turning `sweep` radians either side and
   * back once every `every` seconds (each saucer its own share of the way
   * in). It sees `range` metres, `halfAngle` radians either side.
   */
  cone: { range: number; halfAngle: number; sweep: number; every: number };
  /** The "?" meter fills in `fills` seconds of Danilo in the cone, and empties in `empties` out of it. */
  meter: { fills: number; empties: number };
  /** The tractor beam holds `seconds`, pulling Danilo `pull` metres up the field over them. */
  beam: { seconds: number; pull: number };
}

/** The four power-ups (#242): a cup of coffee, the drone buddy, the wide stun, a hull patch. */
export type PowerUpKind = 'coffee' | 'buddy' | 'wide' | 'patch';

/**
 * Power-ups (#242): a knocked-out ship sometimes drops one, which drifts down
 * the field until Danilo touches it or it's gone past his end. Which kind
 * comes is dealt from a shuffled bag of all four, so a run sees each one;
 * whether a ship drops one at all is a seeded random, so a run goes the same every time.
 */
export interface PowerUpPlan {
  /** Seeds the drops' random (each wave its own: this plus the wave). */
  seed: number;
  /** The chance a ship drops one as it goes: a popped drone, a knocked-out formation saucer, a knocked-out searchlight. */
  chance: { drone: number; saucer: number; searchlight: number };
  /** No drop until the last one is at least `spacing` seconds old: they come one at a time. */
  spacing: number;
  /** Drops drift down the field `fall` metres a second, and are gone once below `gone` (past Danilo's end). */
  fall: number;
  gone: number;
  /** A drop's size: it's picked up when it touches the ship. */
  radius: number;
  /** Coffee: the blaster fires every `every` seconds, for `seconds`, each shot `heat` hot (hotter than its own). */
  coffee: { seconds: number; every: number; heat: number };
  /**
   * The drone buddy: for `seconds`, the second drone circles Danilo `orbit`
   * metres out, once round every `every` seconds, sweeping up any enemy shot
   * that touches it (`radius`, its size).
   */
  buddy: { seconds: number; orbit: number; every: number; radius: number };
  /** The wide stun: for `seconds`, the blaster fires three shots abreast, `spread` metres apart. */
  wide: { seconds: number; spread: number };
  /** The hull patch: repairs one hit, eased over `seconds` (the blue fuzz fades). */
  patch: { seconds: number };
}

/**
 * The fled crew (#240): when the crew fled the ship by pod, their pods drift
 * across the field during `wave`, one after another, `from` one side `to` the other.
 * Nothing touches them. A callback, not a threat.
 */
export interface PodsPlan {
  wave: WaveName;
  count: number;
  /** The first comes on this far into the wave, the rest `gap` seconds apart. */
  start: number;
  gap: number;
  /** Seconds to cross. */
  seconds: number;
  from: Vec;
  to: Vec;
  /** Each pod a little further up the field than the last. */
  stagger: number;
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
  /**
   * Danilo's blaster: a shot every `every` seconds, straight up the field,
   * while the fire button's held (on a touch screen, by itself). Held, each
   * shot adds `heat.perShot` to its heat (0..1), which cools `heat.cools` a
   * second while it isn't firing; full, it locks out for `heat.lockout`
   * seconds, cooling meanwhile (#276). Firing by itself, it never heats.
   */
  blaster: {
    every: number;
    speed: number;
    radius: number;
    heat: { perShot: number; cools: number; lockout: number };
  };
  /** The most of each on the field at once: the view draws this many, and no more fly. */
  most: { shots: number; bolts: number; spikes: number; bubbles: number; drops: number };
  /**
   * The two kinds of enemy shot (#240): soft, round bolts the blaster can stun
   * out of the air, and hard, spiky ones it can only dodge. Their sizes, for hitting.
   */
  bolt: { radius: number };
  spike: { radius: number };
  /**
   * A knocked-out saucer's pilot drifts off in an escape bubble (#277): popped
   * `pop.reach` metres outward over about `pop.seconds`, then drifting
   * outward and up the field about `drift` fast (each bubble a little faster
   * or slower), wandering `wobble.reach` either way about once every
   * `wobble.every` seconds, so no two drift together, until it's `gone` past
   * the field's edge. Small, next to a saucer.
   */
  bubble: {
    drift: Vec;
    pop: { reach: number; seconds: number };
    wobble: { reach: number; every: number };
    radius: number;
    gone: number;
  };
  /**
   * What a knock-out is worth (#277): the score for each enemy, and how long
   * the action holds still on it (the hit-stop), longer for the bigger ones.
   */
  knockOut: { points: Record<Enemy, number>; hitStop: Record<Enemy, number> };
  waves: readonly WaveName[];
  sweep: SweepPlan;
  formation: FormationPlan;
  searchlight: SearchlightPlan;
  pods: PodsPlan;
  powerUps: PowerUpPlan;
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
  let left = along % sweepLap(sweep);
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

/**
 * Where saucer `s`'s place in the grid is, `t` seconds into the formation:
 * coming in from the far end at first, then swaying side to side.
 */
export function slotAt(formation: FormationPlan, s: number, t: number): Vec {
  const { columns, gap, front, enter, arrive, sway } = formation;
  const column = s % columns;
  const row = Math.floor(s / columns);
  const coming = Math.max(0, 1 - t / arrive) ** 2;
  return {
    x: (column - (columns - 1) / 2) * gap.x + sway.reach * Math.sin((2 * Math.PI * t) / sway.every),
    y: front + row * gap.y + coming * enter
  };
}

/** Where searchlight saucer `i` hovers, `t` seconds into its wave: coming in from the far end at first, then drifting side to side. */
export function hoverAt({ count, gap, y, enter, arrive, drift }: SearchlightPlan, i: number, t: number): Vec {
  const coming = Math.max(0, 1 - t / arrive) ** 2;
  return {
    x: (i - (count - 1) / 2) * gap + drift.reach * Math.sin((2 * Math.PI * t) / drift.every),
    y: y + coming * enter
  };
}

/** A dive: which saucer broke off, when (`from`, seconds into the wave), and the `x` it swoops down over. */
export interface Dive {
  saucer: number;
  from: number;
  x: number;
}

/** How far through `dive` it is at `t`: 0 as it breaks off, 1 back in its place. */
export const diveProgress = ({ dive }: FormationPlan, { from }: Dive, t: number) =>
  Math.min(1, Math.max(0, (t - from) / dive.seconds));

/** Where the diving saucer is at `t`: out of its place, down to `low` over `dive.x`, and back. */
export function diverAt(formation: FormationPlan, dive: Dive, t: number): Vec {
  const slot = slotAt(formation, dive.saucer, t);
  const out = Math.sin(Math.PI * diveProgress(formation, dive, t));
  return { x: slot.x + (dive.x - slot.x) * out, y: slot.y + (formation.dive.low - slot.y) * out };
}

/** Where pod `i` is, `t` seconds into its wave; null before it comes on or once it's across. */
export function podAt({ start, gap, seconds, from, to, stagger }: PodsPlan, i: number, t: number): Vec | null {
  const along = (t - start - i * gap) / seconds;
  if (along < 0 || along > 1) return null;
  return { x: from.x + (to.x - from.x) * along, y: from.y + (to.y - from.y) * along + i * stagger };
}

export const FLIGHT_HOME: FlightPlan = {
  field: { width: 16, depth: 22 },
  ship: {
    band: { x0: -7.2, x1: 7.2, y0: 1, y1: 6 },
    start: { x: 0, y: 2 },
    speed: 9,
    radius: 0.55
  },
  blaster: { every: 0.4, speed: 18, radius: 0.15, heat: { perShot: 0.08, cools: 0.6, lockout: 1.2 } },
  most: { shots: 18, bolts: 24, spikes: 24, bubbles: 8, drops: 4 },
  bolt: { radius: 0.25 },
  spike: { radius: 0.3 },
  bubble: {
    drift: { x: 1.2, y: 1.6 },
    pop: { reach: 0.8, seconds: 0.4 },
    wobble: { reach: 0.35, every: 2.2 },
    radius: 0.37,
    gone: 2
  },
  knockOut: {
    points: { drone: 100, saucer: 250, searchlight: 500 },
    hitStop: { drone: 0.035, saucer: 0.06, searchlight: 0.09 }
  },
  waves: ['droneSweep', 'formation', 'searchlight'],
  sweep: {
    count: 12,
    speed: 6,
    gap: 1.8,
    rows: [19, 16, 13, 10],
    reach: 9.5,
    radius: 0.65,
    fireEvery: 8,
    spikeSpeed: 6
  },
  formation: {
    columns: 5,
    rows: 3,
    gap: { x: 2.4, y: 2 },
    front: 13,
    enter: 12,
    arrive: 2.5,
    sway: { reach: 2, every: 8 },
    radius: 0.75,
    toughness: 3,
    sputter: 1.6,
    dive: { every: 1.5, seconds: 4, low: 7.5, spikes: 1 },
    fireEvery: 28,
    boltSpeed: 5,
    spikeSpeed: 7
  },
  searchlight: {
    count: 3,
    gap: 5,
    y: 15,
    enter: 10,
    arrive: 2.5,
    drift: { reach: 1, every: 12 },
    radius: 0.8,
    toughness: 5,
    sputter: 1.6,
    cone: { range: 18, halfAngle: 0.2, sweep: 0.55, every: 7 },
    meter: { fills: 1.5, empties: 2.5 },
    beam: { seconds: 1, pull: 2.5 }
  },
  pods: {
    wave: 'formation',
    count: 4,
    start: 4,
    gap: 1.6,
    seconds: 9,
    from: { x: -10, y: 8 },
    to: { x: 10, y: 11 },
    stagger: 0.7
  },
  powerUps: {
    seed: 242,
    chance: { drone: 0.2, saucer: 0.25, searchlight: 0.5 },
    spacing: 3,
    fall: 3,
    gone: -1,
    radius: 0.6,
    coffee: { seconds: 6, every: 0.24, heat: 0.1 },
    buddy: { seconds: 10, orbit: 1.4, every: 2.5, radius: 0.5 },
    wide: { seconds: 7, spread: 0.55 },
    patch: { seconds: 1.2 }
  }
};
