/**
 * Flight Home (OB5, Act 5): the field, Danilo's ship, the blaster and the
 * stages and their waves (#280), as data. The rules that run them are in `flight.ts`.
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
  /** How each drone over the field fires (`fire.patterns`): machines fire hard, spiky shots. */
  attack: Attack;
}

/**
 * What Danilo can knock out: the sweep's drones (and those a carrier
 * launches), the formation's saucers, the searchlight saucers, the big
 * ships (#280): stage 2's carrier and stage 3's station core, and the
 * mothership's beam emitters (#243), each knocked out on its own.
 */
export type Enemy = 'drone' | 'saucer' | 'searchlight' | BossName | 'mothership';

/** The big ships (#280), one to a wave: the carrier (stage 2's mid-boss) and the relay station's core (stage 3's). */
export type BossName = 'carrier' | 'core';

/** The kinds of wave: one kind of enemy each. The mothership (#243) is stage 4's set-piece, the run's last fight. */
export type WaveName = 'droneSweep' | 'formation' | 'searchlight' | BossName | 'mothership';

/**
 * A big ship (#280): it comes in from the far end to hover at `y`, drifting
 * side to side, and takes `toughness` hits to knock out (a crewed one's pilot
 * pops out in a bubble). It fires its patterns on a beat (`attack`), as the
 * rest do. A carrier `launch`es drones besides: once it's in, one every
 * `every` seconds (never more than `most` out at once) dives `speed` fast
 * from its hangar at where Danilo was, and is gone past his end. One that
 * reaches him is a hit; a shot pops it. Knocked out, its drones go with it.
 */
export interface BossPlan extends Hover {
  radius: number;
  toughness: number;
  sputter: number;
  crewed: boolean;
  attack: Attack;
  launch: { every: number; most: number; speed: number; radius: number } | null;
}

/** How a big ship hovers: it comes in from `enter` past `y` over `arrive` seconds, then drifts `drift.reach` either side once every `drift.every`. */
export interface Hover {
  y: number;
  enter: number;
  arrive: number;
  drift: { reach: number; every: number };
}

/** A circle about a big ship's middle: `x` across, `y` up the field from it. */
export interface Part extends Vec {
  radius: number;
}

/**
 * The mothership (#243): it comes to take Danilo back, not to kill him. It
 * hovers across the far end (as the big ships do), its `hull` a few circles
 * that shots do nothing to; under it, its beam `emitters`, each taking
 * `emitter.toughness` to go dark, and between them the pod-shaped `hangar`.
 * Once it's in, it goes round a cycle (`beams`): `warn` seconds of its
 * tractor beams showing where they'll come, `sweep` seconds of them on,
 * every other lit emitter's beam (taking turns, time round by time round)
 * sweeping `reach` radians either side of straight down, all together,
 * once every `every` seconds; then `rest` seconds off,
 * when it launches a small wave (`launch`: `count` small crewed ships out
 * of the hangar, `gap` seconds apart, each diving at where Danilo was,
 * `spread` apart across). A beam `width` wide that touches Danilo is a hit,
 * and pulls him `pull.metres` up the field over `pull.seconds`. The hangar
 * scoops in (over `scoop.seconds`) the bubbles and the fled crew's pods
 * (`pods`, drifting across while it's here, if they fled) that come within
 * `scoop.reach` of it. Every emitter dark, it gives up and turns away, over
 * `leaves` seconds. The camera swings side-on for it, over `swing` seconds.
 */
export interface MothershipPlan extends Hover {
  swing: number;
  hull: readonly Part[];
  hangar: Vec;
  emitters: readonly Vec[];
  emitter: { radius: number; toughness: number };
  beams: {
    warn: number;
    sweep: number;
    rest: number;
    reach: number;
    every: number;
    width: number;
    pull: { metres: number; seconds: number };
  };
  launch: { count: number; gap: number; spread: number; speed: number; radius: number };
  scoop: { reach: number; seconds: number };
  pods: Omit<PodsPlan, 'wave' | 'count'>;
  leaves: number;
}

/**
 * The dive home (#317), the run's end: once the mothership has turned away,
 * Earth **comes on** (over `approach`, seconds after it's gone) to fill the
 * view, Danilo **dives** through the atmosphere and clouds (over `dive`), it
 * **fades to warm white** (over `white`), then the story stop, `storyStop`
 * seconds after it's gone, holding on white. Each a span of the ending's clock.
 */
export interface EndingPlan {
  approach: { from: number; to: number };
  dive: { from: number; to: number };
  white: { from: number; to: number };
  storyStop: number;
}

/**
 * Earth on the way home (#317): it comes into view as stage `appears`
 * starts and grows steadily from there to the run's end. How far home
 * Danilo has come (`Flight.homeward`, in waves) runs `pace` waves a second
 * while he flies, never past the end of the wave he's on, and `catchUp`
 * times as fast while it's behind it (a quick wave). It never goes back.
 */
export interface EarthPlan {
  appears: StageName;
  pace: number;
  catchUp: number;
}

/**
 * A wave's own tuning (#280): the plan's enemies as they are, with these
 * over them for this wave alone (a later stage's harder sweep, the relay
 * station's gun line). Each given part replaces the plan's whole.
 */
export interface WaveTune {
  sweep?: Partial<SweepPlan>;
  formation?: Partial<FormationPlan>;
  searchlight?: Partial<SearchlightPlan>;
}

/**
 * A wave of a stage: its kind, and how it differs from the plan's own
 * (`tune`). A `fight` (#243, the mothership) is a fight of its own: its
 * start is a checkpoint (downed, Try again starts the fight over), and the
 * stage's hazard holds off while it's on.
 */
export interface WavePlan {
  kind: WaveName;
  tune?: WaveTune;
  fight?: boolean;
}

/** The stages (#280), in the order they're flown. */
export type StageName = 'leavingTheShip' | 'wreckField' | 'relayStation' | 'mothership';

/**
 * A stage of the run (#280): its waves in order, the last its set-piece;
 * how hard its fire comes (`pace`); and the weapon on offer (`weapon`, #278:
 * the stage's weapon drops are it until Danilo has it; null, level-ups of
 * what he has). Its start is a checkpoint: Try again starts it over, with
 * the score and weapons he had as it began. Between stages, a results card.
 */
export interface StagePlan {
  name: StageName;
  pace: Pace;
  weapon: WeaponName | null;
  waves: readonly WavePlan[];
  /** Where it's flown (#275): what's out there to see, and its hazard. */
  space: SpacePlan;
}

/**
 * The landmarks (#275), drawn far below and ahead of the field, passing as
 * Danilo flies: the mothership's silhouette shrinking behind him, the wreck
 * field drifting past, the alien relay station, the Moon passing, and the
 * mothership's escorts against Earth.
 */
export type LandmarkName = 'mothership' | 'wrecks' | 'relayStation' | 'moon' | 'escorts';

/**
 * A wreck chunk (#275): it comes on `delay` seconds into the stage at the far
 * end, `x` across, and drifts down the field, wandering `wander` either side,
 * round and round. `radius`, its size.
 */
export interface ChunkPlan {
  x: number;
  radius: number;
  delay: number;
  wander: number;
}

/**
 * Wreck chunks (#275, stage 2): drifting slowly down the field `speed` fast,
 * from `enter` past the far end to `enter` past Danilo's, then round again.
 * They can't be destroyed, they block shots both ways, and touching one is a
 * hit. Never so many in Danilo's band at once that he has nowhere to be.
 */
export interface ChunksPlan {
  kind: 'chunks';
  speed: number;
  enter: number;
  chunks: readonly ChunkPlan[];
}

/**
 * A light nebula (#275, stage 4): Danilo sees clearly only `clear` metres up
 * the field, past it the view dims to at most `dim` (0..1: never hidden); the
 * searchlights' cones see `searchlights` times as far.
 */
export interface NebulaPlan {
  kind: 'nebula';
  clear: number;
  dim: number;
  searchlights: number;
}

/** A stage's hazard (#275): at most one, never fighting its set-piece. */
export type HazardPlan = ChunksPlan | NebulaPlan;

/**
 * Where a stage is flown (#275): its landmarks and its hazard, if it has
 * one. Earth isn't a stage's: it grows with the whole run (`plan.earth`, #317).
 */
export interface SpacePlan {
  landmarks: readonly LandmarkName[];
  hazard: HazardPlan | null;
}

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
   * `fireAt` seconds into the dive it winds up `pattern` (none: it holds its fire).
   */
  dive: { every: number; seconds: number; low: number; pattern: PatternName | null; fireAt: number };
  /** How each saucer still in the grid fires, once it's in: crewed, it leans soft, and throws things. */
  attack: Attack;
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
  /** How each fires besides, once it's in: soft shots, like the formation's crew. */
  attack: Attack;
}

/**
 * What flies (#279, the projectile seam): Danilo's shots and the enemies'
 * (`EnemyShot`). Each kind is a rule; one list for each side, both stepped
 * by `projectiles.ts`. A new weapon's shot or a new enemy shot is a new kind
 * here, not a new list.
 *
 * Danilo's, one for each weapon (#278): the stun blaster's pen `stroke`, the
 * mop's short `swipe`, coffee's `drip` and the searchlight lance's `beam`.
 */
export type DanilosShot = 'stroke' | 'swipe' | 'drip' | 'beam';
/**
 * The enemies' shots: `soft` round ones the blaster stuns out of the air,
 * `spiky` ones it can't, and things thrown that aren't bullets (a `crate`, a
 * `spanner`): heavy, tumbling, falling faster as they go; dodge them.
 */
export type EnemyShot = 'soft' | 'spiky' | 'crate' | 'spanner';
export type ProjectileKind = DanilosShot | EnemyShot;

export interface ProjectileRule {
  /** Its size, for hitting. */
  radius: number;
  /** Danilo's shots stun it out of the air (soft ones); otherwise they pass through it. */
  stuns: boolean;
  /** It falls: pulled down the field this hard, metres a second each second (thrown things). */
  fall: number;
  /** The most of it on the field at once: the view draws this many, and no more fly. */
  most: number;
  /** It's gone this many seconds after it's launched (a mop's swipe reaches only so far); unset, it flies until it leaves the field. */
  life?: number;
}

/**
 * Danilo's weapons (#278): the stun blaster he starts with, and three picked
 * up on the way (each a callback to the ship): the mop sweep, the coffee drip
 * and the searchlight lance.
 */
export type WeaponName = 'stun' | 'mop' | 'drip' | 'lance';

/** One shot of a volley: what it is, which way (radians off straight up the field; + to the right), how fast, and from how far across the nose. */
export interface WeaponShot {
  kind: DanilosShot;
  angle: number;
  /** Times `blaster.speed`. */
  speed: number;
  dx?: number;
}

/**
 * A weapon at one of its levels: a volley of `shots` every `pace` times
 * `blaster.every`, each volley heating it `heat` times `blaster.heat.perShot`,
 * each shot landing `damage` (a saucer takes `toughness` of it).
 */
export interface WeaponLevel {
  pace: number;
  heat: number;
  damage: number;
  shots: readonly WeaponShot[];
}

/**
 * A weapon, as data (#278): one generic trigger (`weapons.ts`) fires any of
 * them. `levels`: 1 to 3. `sway`: each volley turned by the next of these
 * (radians), in turn: a spray that wanders. `ramp`: held on, each shot lands
 * harder, `per` more of its damage for each second the trigger's been held,
 * up to `most` more.
 */
export interface WeaponPlan {
  levels: readonly [WeaponLevel, WeaponLevel, WeaponLevel];
  sway?: readonly number[];
  ramp?: { per: number; most: number };
}

/**
 * How weapons come (#278, #280): a knocked-out ship drops one (the first of
 * each wave's knock-outs, then every `every`th): the stage's weapon on offer
 * until Danilo has it (or one's drifting down), then the weapons he has, in
 * turn. Picked up, a weapon Danilo hasn't got is his (and in his hands) at
 * level 1; one he has goes up a level, to 3 at most. A hit takes the held one
 * down a level, never below 1. He keeps them all through the run; Try again
 * starts with what he had at the checkpoint.
 */
export interface ArsenalPlan {
  every: number;
}

/**
 * An enemy's attack (#279): a volley every `every` seconds (each shooter on
 * its own beat; `Infinity`, it holds its fire), its `patterns` taken in turn,
 * each shooter starting at its own place in the list.
 */
export interface Attack {
  every: number;
  patterns: readonly PatternName[];
}

/**
 * One gun of a pattern (#279). It fires `rounds` rounds, `interval` seconds
 * apart, the first `delay` seconds after the wind-up. Fired in an `arc`
 * (the default), a round is `count` shots `spread` radians apart, centred
 * on Danilo (`aim: 'ship'`) or straight down the field (`'down'`, the
 * default), the rounds turning `spin` radians one to the next (a sweep,
 * centred on the aim), each shot up to `jitter` radians off at random. In a
 * `line`, a round is a row of `count` shots `spread` metres apart across
 * the field, falling straight down, with `gap` of them left out together
 * (where, at random, never at an end): the way through. Shots fly `speed`
 * fast; with `turn`, they turn after Danilo up to that many radians a second
 * for `homes` seconds, then fly straight. `shot` is what it fires; a list, one
 * of them at random each volley. Random is seeded: a run goes the same every time.
 */
export interface Emitter {
  shot: EnemyShot | readonly EnemyShot[];
  form?: 'arc' | 'line';
  aim?: 'ship' | 'down';
  count?: number;
  spread?: number;
  speed: number;
  rounds?: number;
  interval?: number;
  spin?: number;
  delay?: number;
  gap?: number;
  jitter?: number;
  turn?: number;
  homes?: number;
}

/** A pattern (#279): a wind-up of `telegraph` seconds (the shooter glows), then its emitters fire. */
export interface Pattern {
  telegraph: number;
  emitters: readonly Emitter[];
}

/** The patterns, by name (`FLIGHT_HOME.fire.patterns`). */
export type PatternName =
  | 'rivetBurst'
  | 'sprinkler'
  | 'pinkFan'
  | 'junkToss'
  | 'softWall'
  | 'diveSpray'
  | 'spiral'
  | 'pinkRing'
  | 'seeker'
  | 'spikeWall'
  | 'broadside'
  | 'hangarFan';

/** How hard the fire comes: volleys `density` times as often, shots `speed` times as fast. */
export interface Pace {
  density: number;
  speed: number;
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
  /**
   * Coffee: for `seconds`, whatever weapon Danilo holds fires faster (its
   * pace times `pace`), each volley `heat` times as hot as its own (#278).
   */
  coffee: { seconds: number; pace: number; heat: number };
  /**
   * The drone buddy: for `seconds`, the second drone circles Danilo `orbit`
   * metres out, once round every `every` seconds, sweeping up any enemy shot
   * that touches it (`radius`, its size).
   */
  buddy: { seconds: number; orbit: number; every: number; radius: number };
  /** The wide stun: for `seconds`, the weapon fires three volleys abreast, `spread` metres apart. */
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
  /** The first wave of this kind in the run. */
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
    /**
     * A hit's grace (#279): for this many seconds after one, nothing hurts
     * him (what touches him flies on through), and however much lands in one
     * frame is one hit. A burst or a fan that catches him costs one hit, not three.
     */
    grace: number;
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
    heat: { perShot: number; cools: number; lockout: number };
  };
  /** Danilo's weapons by name (#278), each firing in the blaster's terms, and how they come. */
  weapons: Record<WeaponName, WeaponPlan>;
  arsenal: ArsenalPlan;
  /** The most of each on the field at once: the view draws this many, and no more come. */
  most: { bubbles: number; drops: number };
  /** Everything that flies, by kind (#279): Danilo's shots and the enemies'. */
  projectiles: Record<ProjectileKind, ProjectileRule>;
  /**
   * The enemies' fire (#279): the patterns by name, and the `gentle`
   * option's on top of each stage's `pace` (an accessibility setting: fewer
   * shots, slower). `seed` seeds its random. Always fair: every volley leaves
   * Danilo's row a `lane` at least this wide (metres, for his middle) that
   * none of it crosses.
   */
  fire: {
    seed: number;
    lane: number;
    gentle: Pace;
    patterns: Record<PatternName, Pattern>;
  };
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
  /** The run (#280): its stages in order, each its waves. The story stop comes after the last. */
  stages: readonly StagePlan[];
  sweep: SweepPlan;
  formation: FormationPlan;
  searchlight: SearchlightPlan;
  bosses: Record<BossName, BossPlan>;
  mothership: MothershipPlan;
  /** Earth on the way (#317): which stage it comes into view in, how fast it grows. */
  earth: EarthPlan;
  /** The run's end (#317): Earth comes on, the dive, warm white, the story stop. */
  ending: EndingPlan;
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

/** Where a big ship hovers, `t` seconds into its wave (#280): coming in from the far end at first, then drifting side to side. */
export function bossAt({ y, enter, arrive, drift }: Hover, t: number): Vec {
  const coming = Math.max(0, 1 - t / arrive) ** 2;
  return { x: drift.reach * Math.sin((2 * Math.PI * t) / drift.every), y: y + coming * enter };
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
export function podAt(
  { start, gap, seconds, from, to, stagger }: Omit<PodsPlan, 'wave' | 'count'>,
  i: number,
  t: number
): Vec | null {
  const along = (t - start - i * gap) / seconds;
  if (along < 0 || along > 1) return null;
  return { x: from.x + (to.x - from.x) * along, y: from.y + (to.y - from.y) * along + i * stagger };
}

/** `count` shots of `kind` fanned evenly across `width` radians either side of straight up, at `speed`. */
function fan(count: number, width: number, kind: DanilosShot, speed: number): WeaponShot[] {
  return Array.from({ length: count }, (_, i) => ({
    kind,
    angle: count > 1 ? -width + (2 * width * i) / (count - 1) : 0,
    speed
  }));
}

export const FLIGHT_HOME: FlightPlan = {
  field: { width: 16, depth: 22 },
  ship: {
    band: { x0: -7.2, x1: 7.2, y0: 1, y1: 6 },
    start: { x: 0, y: 2 },
    speed: 9,
    radius: 0.55,
    grace: 1
  },
  blaster: { every: 0.4, speed: 18, heat: { perShot: 0.08, cools: 0.6, lockout: 1.2 } },
  weapons: {
    // A steady, straight pen stroke; levels 2 and 3 fan it into three.
    stun: {
      levels: [
        { pace: 1, heat: 1, damage: 1, shots: [{ kind: 'stroke', angle: 0, speed: 1 }] },
        {
          pace: 1,
          heat: 1.2,
          damage: 1,
          shots: [-0.12, 0, 0.12].map((angle) => ({ kind: 'stroke', angle, speed: 1 }))
        },
        {
          pace: 0.8,
          heat: 1.2,
          damage: 1,
          shots: [-0.14, 0, 0.14].map((angle) => ({ kind: 'stroke', angle, speed: 1 }))
        }
      ]
    },
    // A short, wide arc in front of the nose, hard-hitting: the swipes are gone within about nine metres.
    mop: {
      levels: [
        { pace: 1.2, heat: 1.2, damage: 2, shots: fan(5, 0.6, 'swipe', 0.9) },
        { pace: 1.1, heat: 1.2, damage: 2, shots: fan(7, 0.7, 'swipe', 0.9) },
        { pace: 1, heat: 1.2, damage: 3, shots: fan(9, 0.8, 'swipe', 0.9) }
      ]
    },
    // Fast, weak, a little all over: each volley turned by the next of `sway`.
    drip: {
      levels: [
        { pace: 0.3, heat: 0.3, damage: 0.5, shots: fan(2, 0.12, 'drip', 0.7) },
        { pace: 0.28, heat: 0.3, damage: 0.5, shots: fan(3, 0.2, 'drip', 0.7) },
        { pace: 0.25, heat: 0.3, damage: 0.6, shots: fan(4, 0.26, 'drip', 0.75) }
      ],
      sway: [0, 0.14, -0.08, 0.2, -0.18, 0.06, -0.12, 0.17, -0.03, -0.2]
    },
    // A beam held on: dashes so close together they read as one line, landing harder the longer it's held.
    lance: {
      levels: [
        { pace: 0.15, heat: 0.25, damage: 0.15, shots: [{ kind: 'beam', angle: 0, speed: 1.8 }] },
        { pace: 0.15, heat: 0.25, damage: 0.2, shots: [{ kind: 'beam', angle: 0, speed: 1.8 }] },
        {
          pace: 0.15,
          heat: 0.25,
          damage: 0.2,
          shots: [-0.2, 0.2].map((dx) => ({ kind: 'beam', angle: 0, speed: 1.8, dx }))
        }
      ],
      ramp: { per: 1, most: 2 }
    }
  },
  arsenal: { every: 6 },
  most: { bubbles: 8, drops: 4 },
  projectiles: {
    stroke: { radius: 0.15, stuns: false, fall: 0, most: 36 },
    swipe: { radius: 0.22, stuns: false, fall: 0, most: 45, life: 0.55 },
    drip: { radius: 0.1, stuns: false, fall: 0, most: 72 },
    beam: { radius: 0.18, stuns: false, fall: 0, most: 40 },
    soft: { radius: 0.25, stuns: true, fall: 0, most: 48 },
    spiky: { radius: 0.3, stuns: false, fall: 0, most: 40 },
    crate: { radius: 0.45, stuns: false, fall: 3.5, most: 6 },
    spanner: { radius: 0.4, stuns: false, fall: 3.5, most: 6 }
  },
  fire: {
    seed: 279,
    lane: 0.6,
    gentle: { density: 0.6, speed: 0.75 },
    patterns: {
      /** Drones: three spiky rivets in quick succession, each at where Danilo is then. */
      rivetBurst: { telegraph: 0.7, emitters: [{ shot: 'spiky', aim: 'ship', speed: 6.5, rounds: 3, interval: 0.18 }] },
      /** Drones: four spiky shots fanned straight down. */
      sprinkler: { telegraph: 0.7, emitters: [{ shot: 'spiky', count: 4, spread: 0.34, speed: 5.5 }] },
      /** The formation: three soft shots fanned at Danilo. */
      pinkFan: { telegraph: 0.8, emitters: [{ shot: 'soft', aim: 'ship', count: 3, spread: 0.3, speed: 5 }] },
      /** The formation: something from the hold thrown out of the hatch, a crate or a spanner, tumbling down. */
      junkToss: { telegraph: 0.9, emitters: [{ shot: ['crate', 'spanner'], speed: 1.5, jitter: 0.25 }] },
      /** The formation: a row of slow soft shots as wide as the field, a hole two shots wide in it. */
      softWall: {
        telegraph: 1.1,
        emitters: [{ shot: 'soft', form: 'line', count: 9, spread: 1.6, speed: 3.5, gap: 2 }]
      },
      /** The diving saucer: three spiky shots fanned at Danilo on the way down. */
      diveSpray: { telegraph: 0.5, emitters: [{ shot: 'spiky', aim: 'ship', count: 3, spread: 0.35, speed: 7 }] },
      /** The searchlights: soft shots sprayed one after another along a sweep, the way their cones sweep. */
      spiral: { telegraph: 0.9, emitters: [{ shot: 'soft', rounds: 7, interval: 0.12, spin: 0.22, speed: 4.5 }] },
      /** The searchlights: a slow ring of twelve soft shots, all the way round. */
      pinkRing: { telegraph: 1, emitters: [{ shot: 'soft', count: 12, spread: Math.PI / 6, speed: 3.5 }] },
      /** The searchlights: one slow soft shot that turns after Danilo for a while: shoot it down or outrun it. */
      seeker: { telegraph: 0.8, emitters: [{ shot: 'soft', aim: 'ship', speed: 3, turn: 1.2, homes: 3.5 }] },
      /** The relay station's guns and core: a row of spiky shots as wide as the field, a hole two shots wide in it. Find the hole. */
      spikeWall: {
        telegraph: 1.1,
        emitters: [{ shot: 'spiky', form: 'line', count: 9, spread: 1.6, speed: 3.8, gap: 2 }]
      },
      /** The carrier: a wide fan of spiky shots straight down. */
      broadside: {
        telegraph: 1,
        emitters: [{ shot: 'spiky', count: 7, spread: 0.26, speed: 5 }]
      },
      /** The carrier: soft shots out of the hangar, fanned at Danilo, three rounds. */
      hangarFan: {
        telegraph: 0.8,
        emitters: [{ shot: 'soft', aim: 'ship', count: 5, spread: 0.22, speed: 4.5, rounds: 3, interval: 0.3 }]
      }
    }
  },
  bubble: {
    drift: { x: 1.2, y: 1.6 },
    pop: { reach: 0.8, seconds: 0.4 },
    wobble: { reach: 0.35, every: 2.2 },
    radius: 0.37,
    gone: 2
  },
  knockOut: {
    // The mothership's points come an emitter at a time (#243).
    points: { drone: 100, saucer: 250, searchlight: 500, carrier: 3000, core: 4000, mothership: 1500 },
    hitStop: { drone: 0.035, saucer: 0.06, searchlight: 0.09, carrier: 0.25, core: 0.3, mothership: 0.2 }
  },
  stages: [
    // Leaving the ship: what was the whole flight, tuned up. Its set-piece, the formation (the fled crew's pods drift by).
    {
      name: 'leavingTheShip',
      pace: { density: 1, speed: 1 },
      weapon: 'mop',
      waves: [{ kind: 'droneSweep' }, { kind: 'formation' }],
      // No hazard: learning the controls. The mothership shrinks away behind; Earth not in view yet (#317).
      space: { landmarks: ['mothership'], hazard: null }
    },
    // The wreck field: the searchlights hunting him, then the mid-boss, the carrier, launching drones.
    {
      name: 'wreckField',
      pace: { density: 1.15, speed: 1.05 },
      weapon: 'lance',
      waves: [
        { kind: 'droneSweep', tune: { sweep: { count: 14, rows: [20, 17, 14, 11], speed: 6.5 } } },
        { kind: 'searchlight' },
        { kind: 'carrier' }
      ],
      // Wreck chunks drift down through it: dodge them, hide behind them.
      space: {
        landmarks: ['wrecks'],
        hazard: {
          kind: 'chunks',
          speed: 1.2,
          enter: 4,
          // Between the searchlights' columns (-5, 0, 5), not across them: cover, never an eclipse of what he's shooting at.
          chunks: [
            { x: -2.5, radius: 0.9, delay: 2, wander: 0.4 },
            { x: 7, radius: 1, delay: 8.5, wander: 0.3 },
            { x: 2.5, radius: 0.8, delay: 15, wander: 0.4 },
            { x: -7, radius: 1, delay: 21, wander: 0.3 }
          ]
        }
      }
    },
    // The relay station: its gun line, docked and still, throwing walls with gaps; then its core.
    {
      name: 'relayStation',
      pace: { density: 1.25, speed: 1.1 },
      weapon: 'drip',
      waves: [
        {
          kind: 'formation',
          tune: {
            formation: {
              columns: 6,
              rows: 2,
              gap: { x: 2.4, y: 2.4 },
              front: 14,
              sway: { reach: 0.6, every: 10 },
              toughness: 4,
              dive: { every: Infinity, seconds: 4, low: 7.5, pattern: null, fireAt: 1 },
              attack: { every: 9, patterns: ['spikeWall', 'rivetBurst', 'pinkFan'] }
            }
          }
        },
        { kind: 'core' }
      ],
      // No hazard: the gun line is the challenge. The station below, the Moon passing.
      space: { landmarks: ['relayStation', 'moon'], hazard: null }
    },
    // The mothership (#243): its escorts, all three kinds harder; then the mothership itself, a fight of its own.
    {
      name: 'mothership',
      pace: { density: 1.4, speed: 1.2 },
      weapon: null,
      waves: [
        { kind: 'droneSweep', tune: { sweep: { count: 16, speed: 7, gap: 1.6 } } },
        {
          kind: 'formation',
          tune: { formation: { columns: 6, gap: { x: 2.2, y: 2 }, toughness: 4 } }
        },
        { kind: 'searchlight', tune: { searchlight: { count: 4, gap: 4, toughness: 6 } } },
        { kind: 'mothership', fight: true }
      ],
      // A light nebula: he and the searchlights both see less far (low in the band, the cones can't reach him).
      // The mothership parts it as it comes: nothing veils the fight.
      space: {
        landmarks: ['escorts'],
        hazard: { kind: 'nebula', clear: 12, dim: 0.45, searchlights: 0.65 }
      }
    }
  ],
  bosses: {
    carrier: {
      y: 16,
      enter: 12,
      arrive: 3,
      drift: { reach: 3, every: 14 },
      radius: 2.2,
      toughness: 80,
      sputter: 2.4,
      crewed: true,
      attack: { every: 4.5, patterns: ['broadside', 'hangarFan', 'rivetBurst'] },
      launch: { every: 2.6, most: 4, speed: 5.5, radius: 0.6 }
    },
    core: {
      y: 17,
      enter: 10,
      arrive: 3,
      drift: { reach: 1.5, every: 18 },
      radius: 2,
      toughness: 100,
      sputter: 2.4,
      crewed: false,
      attack: { every: 3.6, patterns: ['spikeWall', 'pinkRing', 'spiral', 'seeker'] },
      launch: null
    }
  },
  mothership: {
    y: 18,
    enter: 14,
    arrive: 4,
    drift: { reach: 1.2, every: 20 },
    swing: 2.5,
    // A wide saucer: a dome in the middle, a wing either side. Shots on it do nothing.
    hull: [
      { x: 0, y: 1.2, radius: 3 },
      { x: -4.4, y: 0.6, radius: 2 },
      { x: 4.4, y: 0.6, radius: 2 }
    ],
    // The pod-shaped hangar, under the dome, between the inner emitters.
    hangar: { x: 0, y: -1.6 },
    // Four emitters along its underside, 3.3 m apart: the gaps between their beams are lanes.
    emitters: [
      { x: -4.95, y: -1.3 },
      { x: -1.65, y: -2 },
      { x: 1.65, y: -2 },
      { x: 4.95, y: -1.3 }
    ],
    emitter: { radius: 0.75, toughness: 30 },
    beams: { warn: 1.4, sweep: 6, rest: 6, reach: 0.3, every: 6, width: 0.5, pull: { metres: 2.5, seconds: 1 } },
    launch: { count: 3, gap: 0.5, spread: 2.5, speed: 5, radius: 0.55 },
    scoop: { reach: 10, seconds: 1.2 },
    pods: { start: 6, gap: 1.6, seconds: 10, from: { x: 10, y: 9 }, to: { x: -10, y: 12 }, stagger: 0.5 },
    leaves: 3
  },
  // Earth comes into view at the relay station, beside the Moon, and grows from there: about a wave every half minute.
  earth: { appears: 'relayStation', pace: 1 / 30, catchUp: 3 },
  // A breath after the fight, Earth comes on to fill the view, the dive through the clouds, warm white, then the story stop.
  ending: {
    approach: { from: 0.5, to: 6.5 },
    dive: { from: 5.5, to: 10 },
    white: { from: 8.5, to: 11 },
    storyStop: 11.5
  },
  sweep: {
    count: 12,
    speed: 6,
    gap: 1.8,
    rows: [19, 16, 13, 10],
    reach: 9.5,
    radius: 0.65,
    attack: { every: 7, patterns: ['rivetBurst', 'sprinkler'] }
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
    dive: { every: 1.5, seconds: 4, low: 7.5, pattern: 'diveSpray', fireAt: 1 },
    attack: { every: 14, patterns: ['pinkFan', 'junkToss', 'softWall'] }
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
    beam: { seconds: 1, pull: 2.5 },
    attack: { every: 5, patterns: ['spiral', 'pinkRing', 'seeker'] }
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
    coffee: { seconds: 6, pace: 0.6, heat: 1.25 },
    buddy: { seconds: 10, orbit: 1.4, every: 2.5, radius: 0.5 },
    wide: { seconds: 7, spread: 0.55 },
    patch: { seconds: 1.2 }
  }
};
