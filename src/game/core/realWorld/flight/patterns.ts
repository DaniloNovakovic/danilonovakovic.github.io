import {
  bossAt,
  diverAt,
  droneAt,
  hoverAt,
  slotAt,
  type Attack,
  type BossName,
  type Dive,
  type Emitter,
  type EnemyShot,
  type FlightPlan,
  type Pace,
  type Pattern,
  type PatternName,
  type Vec,
  type WaveTune
} from './flightPlan';
import { flyProjectiles, launch, type Projectile } from './projectiles';
import { stagePlanOf, waveIn } from './stages';

/**
 * Enemy bullet patterns (#279), as data: a pattern (`plan.fire.patterns`) is
 * a wind-up, the telegraph, then its emitters fire (fans, rings, sweeps,
 * walls with a gap, homing shots, things thrown). Each enemy's attack
 * (`sweep.attack`, `formation.attack`, `formation.dive`, `searchlight.attack`,
 * each big ship's `attack`) says how often and which patterns, in turn; each
 * stage's pace (#280) and the gentle option scale it. Everything here is a function of the clock, the enemies
 * and a seed, so a run fires the same every time, and the view's telegraphs
 * (`windUpsSeen`) come from the same timetable as the shots.
 *
 * Wired into `stepFlight` by one call (`fireVolleys`); what it fires goes on
 * the incoming list (`projectiles.ts`).
 */

/** Who fires: a sweep drone, a saucer in the formation's grid, the saucer diving, a searchlight saucer, a big ship (#280). */
export type Shooter = 'drone' | 'saucer' | 'diver' | 'searchlight' | 'boss';

/** A shooter started winding up `pattern` (its telegraph), at `at`. */
export interface PatternEvent {
  type: 'windUp';
  shooter: Shooter;
  index: number;
  pattern: PatternName;
  at: Vec;
}

/** What the patterns need of the flight: the wave, the gentle option, and who's left to fire. */
export interface Armed {
  wave: number;
  gentle: boolean;
  drones: readonly (number | null)[];
  saucers: readonly { out: unknown }[];
  searchlights: readonly { out: unknown }[];
  /** The wave's big ship, if it has one (#280). */
  boss: { name: BossName; out: unknown } | null;
  dive: Dive | null;
}

/** One volley of `pattern`: fired `from`, at Danilo where he is (`ship`), its own seeded `key`, shots `speed` times as fast. */
export interface Volley {
  pattern: PatternName;
  from: Vec;
  ship: Vec;
  key: number;
  speed: number;
}

/** One shot of a volley: `at` seconds after the wind-up ends, and what flies; `line`, a wall's. */
export interface VolleyShot {
  at: number;
  shot: Projectile;
  line: boolean;
}

/** An emitter with its defaults filled in. */
type Gun = Required<Omit<Emitter, 'shot'>> & Pick<Emitter, 'shot'>;
const EMITTER_DEFAULTS: Omit<Gun, 'shot' | 'speed'> = {
  form: 'arc',
  aim: 'down',
  count: 1,
  spread: 0,
  rounds: 1,
  interval: 0,
  spin: 0,
  delay: 0,
  gap: 0,
  jitter: 0,
  turn: 0,
  homes: 0
};
const filled = (emitter: Emitter): Gun => ({ ...EMITTER_DEFAULTS, ...emitter });

/** Straight down the field, as an angle (`x` across, `y` up the field). */
const DOWN = -Math.PI / 2;

/** A whole number from `parts` (an FNV-style mix): the volley's own, the same every run. */
function mix(...parts: number[]) {
  let hash = 2166136261;
  for (const part of parts) {
    hash = Math.imul(hash ^ (part | 0), 16777619);
    hash ^= hash >>> 13;
  }
  return hash >>> 0;
}
/** The `n`th seeded random of `key`, 0..1. */
const random = (key: number, n: number) => mix(key, n, 0x9e3779b9) / 4294967296;

/** Seconds from the end of the wind-up to its last shot. */
const firing = ({ emitters }: Pattern) =>
  Math.max(0, ...emitters.map((each) => (each.delay ?? 0) + ((each.rounds ?? 1) - 1) * (each.interval ?? 0)));

/** Which way an arc's middle points: at Danilo (never back up the field), or straight down. */
function aimOf({ aim }: Gun, from: Vec, ship: Vec) {
  if (aim === 'down') return DOWN;
  return Math.atan2(Math.min(-1, ship.y - from.y), ship.x - from.x);
}

/** What `gun` fires this volley: its one kind, or one of its list at random. */
function kindOf({ shot }: Gun, key: number): EnemyShot {
  if (typeof shot === 'string') return shot;
  const list = shot as readonly EnemyShot[];
  return list[Math.floor(random(key, 1) * list.length)];
}

/** Round `round` of an arc: `count` shots `spread` apart about the aim, turned `spin` a round (the sweep centred), a little off at random. */
function arcRound(gun: Gun, volley: Volley, kind: EnemyShot, round: number, key: number): Projectile[] {
  const middle = aimOf(gun, volley.from, volley.ship) + gun.spin * (round - (gun.rounds - 1) / 2);
  const speed = gun.speed * volley.speed;
  return Array.from({ length: gun.count }, (_, j) => {
    const off = gun.jitter * (2 * random(key, 100 + round * gun.count + j) - 1);
    const angle = middle + (j - (gun.count - 1) / 2) * gun.spread + off;
    const velocity = { x: Math.cos(angle) * speed, y: Math.sin(angle) * speed };
    return launch(kind, volley.from, velocity, { turn: gun.turn, homes: gun.homes });
  });
}

/** Where a line's gap starts this volley: `gap` shots together, at random, never at either end. */
const gapOf = ({ count, gap }: Gun, key: number) => 1 + Math.floor(random(key, 2) * Math.max(0, count - gap - 1));

/** A row of a line: `count` shots `spread` metres apart across the field about `from`, the gap left out, all falling straight down. */
function lineRound(gun: Gun, volley: Volley, kind: EnemyShot, key: number): Projectile[] {
  const first = gun.gap > 0 ? gapOf(gun, key) : gun.count;
  const velocity = { x: 0, y: -gun.speed * volley.speed };
  const row: Projectile[] = [];
  for (let j = 0; j < gun.count; j++) {
    if (j >= first && j < first + gun.gap) continue;
    const x = volley.from.x + (j - (gun.count - 1) / 2) * gun.spread;
    row.push(launch(kind, { x, y: volley.from.y }, velocity));
  }
  return row;
}

/**
 * Every shot of `volley`, as its pattern says: each emitter's rounds, when
 * each fires (seconds after the wind-up) and what flies, aimed at where
 * Danilo is in `volley`. The same volley (`key`) always fires the same.
 */
export function volleyShots(plan: FlightPlan, volley: Volley): VolleyShot[] {
  const shots: VolleyShot[] = [];
  plan.fire.patterns[volley.pattern].emitters.forEach((emitter, e) => {
    const gun = filled(emitter);
    const key = mix(volley.key, e);
    const kind = kindOf(gun, key);
    for (let round = 0; round < gun.rounds; round++) {
      const at = gun.delay + round * gun.interval;
      const line = gun.form === 'line';
      const fired = line ? lineRound(gun, volley, kind, key) : arcRound(gun, volley, kind, round, key);
      for (const shot of fired) shots.push({ at, shot, line });
    }
  });
  return shots;
}

/** An enemy's part of the plan (or a wave's tuning of it), holding its fire: no beat, no dive volley. */
function quietPart<T extends { attack?: Attack; dive?: { pattern: PatternName | null } }>(part: T): T {
  return {
    ...part,
    ...(part.attack && { attack: { ...part.attack, every: Infinity } }),
    ...(part.dive && { dive: { ...part.dive, pattern: null } })
  };
}

/** `plan` with every enemy holding its fire, in every wave: a wave's moves alone. */
export function holdFire(plan: FlightPlan): FlightPlan {
  const { sweep, formation, searchlight, bosses, stages } = plan;
  const quietTune = (tune: WaveTune): WaveTune => ({
    ...(tune.sweep && { sweep: quietPart(tune.sweep) }),
    ...(tune.formation && { formation: quietPart(tune.formation) }),
    ...(tune.searchlight && { searchlight: quietPart(tune.searchlight) })
  });
  return {
    ...plan,
    sweep: quietPart(sweep),
    formation: quietPart(formation),
    searchlight: quietPart(searchlight),
    bosses: { carrier: quietPart(bosses.carrier), core: quietPart(bosses.core) },
    stages: stages.map((stage) => ({
      ...stage,
      waves: stage.waves.map((wave) => (wave.tune ? { ...wave, tune: quietTune(wave.tune) } : wave))
    }))
  };
}

/** How hard the fire comes in `wave`: its stage's pace (#280), and the gentle option's on top. */
export function paceOf(plan: FlightPlan, wave: number, gentle: boolean): Pace {
  const { pace } = stagePlanOf(plan, wave);
  if (!gentle) return pace;
  const { gentle: softer } = plan.fire;
  return { density: pace.density * softer.density, speed: pace.speed * softer.speed };
}

/** A shooter that can fire now: who, which, and where. */
interface Shooting {
  shooter: Shooter;
  index: number;
  at: Vec;
}

/**
 * Where `shooter` `index` can fire from at `t`, or null if it can't: a drone
 * over the field; a saucer in the grid once it's in, or the one diving; a
 * searchlight once it's in. Nothing knocked out fires.
 */
function whereAt(plan: FlightPlan, armed: Armed, { shooter, index }: Omit<Shooting, 'at'>, t: number): Vec | null {
  return WHERE[shooter](plan, armed, index, t);
}

type Where = (plan: FlightPlan, armed: Armed, index: number, t: number) => Vec | null;
const inFlight = (armed: Armed, index: number) => !!armed.saucers[index] && !armed.saucers[index].out;
const WHERE: Record<Shooter, Where> = {
  drone({ sweep, field }, armed, index, t) {
    const at = armed.drones[index] === null ? droneAt(sweep, index, t) : null;
    return at && Math.abs(at.x) < field.width / 2 && at.y <= field.depth ? at : null;
  },
  searchlight: ({ searchlight }, armed, index, t) =>
    !armed.searchlights[index]?.out && t >= searchlight.arrive ? hoverAt(searchlight, index, t) : null,
  boss({ bosses }, { boss }, _index, t) {
    if (!boss || boss.out) return null;
    const rules = bosses[boss.name];
    return t >= rules.arrive ? bossAt(rules, t) : null;
  },
  diver: ({ formation }, armed, index, t) =>
    inFlight(armed, index) && armed.dive?.saucer === index ? diverAt(formation, armed.dive, t) : null,
  saucer: ({ formation }, armed, index, t) =>
    inFlight(armed, index) && armed.dive?.saucer !== index && t >= formation.arrive ? slotAt(formation, index, t) : null
};

/** Who can fire at `t`, and from where (`whereAt`). */
function shootingAt(plan: FlightPlan, armed: Armed, t: number): Shooting[] {
  const everyone: Omit<Shooting, 'at'>[] = [
    ...armed.drones.map((_, index) => ({ shooter: 'drone' as const, index })),
    ...armed.saucers.map((_, index) => ({
      shooter: armed.dive?.saucer === index ? ('diver' as const) : ('saucer' as const),
      index
    })),
    ...armed.searchlights.map((_, index) => ({ shooter: 'searchlight' as const, index })),
    ...(armed.boss ? [{ shooter: 'boss' as const, index: 0 }] : [])
  ];
  const shooting: Shooting[] = [];
  for (const who of everyone) {
    const at = whereAt(plan, armed, who, t);
    if (at) shooting.push({ ...who, at });
  }
  return shooting;
}

/** A volley's place in time: when its wind-up starts, which pattern, its seeded key. */
interface Timed {
  start: number;
  pattern: PatternName;
  key: number;
}

const SHOOTER_CODE: Record<Shooter, number> = { drone: 1, saucer: 2, diver: 3, searchlight: 4, boss: 5 };

/** Each shooter's own beat, so they don't all fire together. */
const phaseOf = (index: number) => (index * 0.618) % 1;

/** The attack a shooter that fires on a beat follows, and from when (once it's in). */
function beatOf(
  { sweep, formation, searchlight, bosses }: FlightPlan,
  shooter: Exclude<Shooter, 'diver'>,
  armed: Armed
) {
  if (shooter === 'drone') return { attack: sweep.attack, offset: 0 };
  if (shooter === 'saucer') return { attack: formation.attack, offset: formation.arrive };
  if (shooter === 'boss' && armed.boss) {
    const rules = bosses[armed.boss.name];
    return { attack: rules.attack, offset: rules.arrive };
  }
  return { attack: searchlight.attack, offset: searchlight.arrive };
}

/** A beat's volleys whose wind-up starts by `to` and whose last shot comes after `from`. */
function onTheBeat(
  plan: FlightPlan,
  { attack, offset }: { attack: Attack; offset: number },
  who: Shooting,
  pace: Pace,
  span: { from: number; to: number }
) {
  const period = attack.every / pace.density;
  const phase = phaseOf(who.index);
  const longest = Math.max(
    ...attack.patterns.map((name) => plan.fire.patterns[name].telegraph + firing(plan.fire.patterns[name]))
  );
  const volleyAt = (t: number) => Math.floor((t - offset) / period + phase);
  const timed: Timed[] = [];
  for (let k = Math.max(1, volleyAt(span.from - longest)); k <= volleyAt(span.to); k++) {
    const pattern = attack.patterns[(k - 1 + who.index) % attack.patterns.length];
    const key = mix(plan.fire.seed, SHOOTER_CODE[who.shooter], who.index, k);
    timed.push({ start: offset + (k - phase) * period, pattern, key });
  }
  return timed;
}

/** The volleys of `who` between `from` and `to` (see `onTheBeat`): the diver's one, or those on its beat. */
function timetable(plan: FlightPlan, armed: Armed, who: Shooting, span: { from: number; to: number }): Timed[] {
  const pace = paceOf(plan, armed.wave, armed.gentle);
  if (who.shooter !== 'diver') return onTheBeat(plan, beatOf(plan, who.shooter, armed), who, pace, span);
  const { dive } = plan.formation;
  if (!dive.pattern || !armed.dive) return [];
  const start = armed.dive.from + dive.fireAt;
  const pattern = plan.fire.patterns[dive.pattern];
  if (start > span.to || start + pattern.telegraph + firing(pattern) < span.from) return [];
  const key = mix(plan.fire.seed, SHOOTER_CODE.diver, who.index, Math.round(armed.dive.from * 1000));
  return [{ start, pattern: dive.pattern, key }];
}

/**
 * The enemies' fire, `from` to `to` seconds into the wave (#279): each
 * shooter that can fire then winds up on its beat (a `windUp` event as it
 * starts) and, the wind-up over, fires its pattern's shots as each comes
 * due, aimed at Danilo as he is now (`ship`). A volley whose wind-up its
 * shooter couldn't show (not yet over the field, still flying in, since
 * broken off to dive) never fires: every volley is telegraphed.
 */
export function fireVolleys(plan: FlightPlan, armed: Armed, span: { from: number; to: number }, ship: Vec) {
  const shots: Projectile[] = [];
  const events: PatternEvent[] = [];
  const speed = paceOf(plan, armed.wave, armed.gentle).speed;
  const within = (t: number) => t > span.from && t <= span.to;
  for (const who of shootingAt(plan, armed, span.to)) {
    const told = timetable(plan, armed, who, span).filter(({ start }) => whereAt(plan, armed, who, start));
    for (const { pattern } of told.filter(({ start }) => within(start)))
      events.push({ type: 'windUp', shooter: who.shooter, index: who.index, pattern, at: { ...who.at } });
    for (const { start, pattern, key } of told) {
      const fires = start + plan.fire.patterns[pattern].telegraph;
      if (fires > span.to) continue;
      const due = volleyShots(plan, { pattern, from: who.at, ship, key, speed });
      shots.push(...due.filter(({ at }) => within(fires + at)).map(({ shot }) => shot));
    }
  }
  return { shots, events };
}

/** A shooter winding up (#279), as it's seen: who, where, which pattern, how far (0..1), and what's coming. */
export interface WindUp {
  shooter: Shooter;
  index: number;
  at: Vec;
  pattern: PatternName;
  progress: number;
  /** Something comes that the blaster can't stop (spiky, or thrown): warn in the hard spot ink. */
  hard: boolean;
  /** A wall's: where each of its first row's shots will be, the gap left out. */
  wall: Vec[];
}

/** Whether a pattern fires anything the blaster can't stun. */
const isHard = (plan: FlightPlan, { emitters }: Pattern) =>
  emitters.some(({ shot }) => (typeof shot === 'string' ? [shot] : shot).some((kind) => !plan.projectiles[kind].stuns));

/**
 * Every shooter winding up at `t` (as the wave's tuning has them, #280), from
 * the same timetable the shots come from: the telegraphs the view draws. A wall's first row is shown where it
 * would be fired now, its gap open.
 */
export function windUpsSeen(base: FlightPlan, armed: Armed & { t: number }, ship: Vec): WindUp[] {
  const { t } = armed;
  const plan = waveIn(base, armed.wave);
  const winding: WindUp[] = [];
  const speed = paceOf(plan, armed.wave, armed.gentle).speed;
  for (const who of shootingAt(plan, armed, t)) {
    for (const { start, pattern: name, key } of timetable(plan, armed, who, { from: t, to: t })) {
      const pattern = plan.fire.patterns[name];
      if (t < start || t >= start + pattern.telegraph || !whereAt(plan, armed, who, start)) continue;
      const shots = volleyShots(plan, { pattern: name, from: who.at, ship, key, speed });
      const firstRow = Math.min(...shots.filter(({ line }) => line).map(({ at }) => at));
      winding.push({
        ...who,
        at: { ...who.at },
        pattern: name,
        progress: (t - start) / pattern.telegraph,
        hard: isHard(plan, pattern),
        wall: shots.filter(({ line, at }) => line && at === firstRow).map(({ shot }) => ({ x: shot.x, y: shot.y }))
      });
    }
  }
  return winding;
}

/** A stretch of Danilo's row, `x0` to `x1`. */
export interface Lane {
  x0: number;
  x1: number;
}

/** How finely the gap-checker follows a volley, and for how long at most. */
const CHECK = { dt: 1 / 60, seconds: 20 };

/**
 * Always a gap (#279): fly every shot of `volley` (each fired when it comes
 * due, Danilo held where `volley.ship` is), and mark each stretch of his row
 * (his band across, at his `y`) that any of them passes close enough to hit
 * him. Returns what's left: the lanes no shot of the volley crosses.
 */
export function lanesThrough(plan: FlightPlan, volley: Volley): Lane[] {
  const { band, radius } = plan.ship;
  const row = volley.ship.y;
  const due = volleyShots(plan, volley).sort((a, b) => a.at - b.at);
  const covered: Lane[] = [];
  let flying: Projectile[] = [];
  for (let t = 0, next = 0; t < CHECK.seconds && (next < due.length || flying.length); t += CHECK.dt) {
    while (next < due.length && due[next].at <= t + 1e-9) flying.push(due[next++].shot);
    flying = flyProjectiles(plan, flying, volley.ship, CHECK.dt);
    for (const p of flying) {
      const reach = plan.projectiles[p.kind].radius + radius;
      const dy = Math.abs(p.y - row);
      if (dy >= reach) continue;
      const half = Math.sqrt(reach * reach - dy * dy);
      covered.push({ x0: p.x - half, x1: p.x + half });
    }
  }
  covered.sort((a, b) => a.x0 - b.x0);
  const lanes: Lane[] = [];
  let from = band.x0;
  for (const { x0, x1 } of covered) {
    if (x0 > from) lanes.push({ x0: from, x1: Math.min(x0, band.x1) });
    from = Math.max(from, x1);
  }
  if (from < band.x1) lanes.push({ x0: from, x1: band.x1 });
  return lanes.filter(({ x0, x1 }) => x1 > x0);
}
