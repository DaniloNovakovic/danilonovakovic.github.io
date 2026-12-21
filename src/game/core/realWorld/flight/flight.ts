import type { Escape } from '../escape';
import type { EscapeRecord } from '../escapeLog';
import { isDowned, startHurt, stepHurt, type Hurt } from '../shootBack';
import {
  diveProgress,
  diverAt,
  droneAt,
  FLIGHT_HOME,
  podAt,
  slotAt,
  type Dive,
  type Enemy,
  type FlightPlan,
  type Vec
} from './flightPlan';
import { startBoss, stepBoss, type Boss, type BossEvent } from './boss';
import { stepEnding, type FlightStoryStop } from './ending';
import { towardHome } from './home';
import {
  mothershipPodAt,
  startMothership,
  stepMothership,
  turnedAway,
  type Mothership,
  type MothershipEvent
} from './mothership';
import { fireVolleys, type PatternEvent } from './patterns';
import { startPowerUps, stepPowerUps, type PowerUpEvent, type PowerUps, type PowerUpStep } from './powerUps';
import { addProjectiles, flyProjectiles, meets, type Projectile } from './projectiles';
import { startSearchlights, stepSearchlights, type Searchlight, type SearchlightEvent } from './searchlight';
import { stepHazard, type HazardEvent } from './space';
import { firstWave, NO_STATS, runOf, stagePlanOf, tally, waveIn, waveOf, type StageStats } from './stages';
import {
  arsenalForWave,
  levelOf,
  startArsenal,
  stepArsenal,
  switchWeapon,
  volley,
  type Arsenal,
  type WeaponEvent,
  type WeaponInput,
  type WeaponName
} from './weapons';

/**
 * Flight Home (OB5, Act 5; #239, the tracer): Danilo flies the alien ship home
 * across a flat field through the plan's stages in order (#280, `stages.ts`),
 * each a few waves (#240, #241): drone sweeps, crewed formations, searchlight
 * saucers (`searchlight.ts`) and the big ships (`boss.ts`), each stage
 * ending on its set-piece (the last, the mothership: `mothership.ts`, #243), then a results card (stats only) until he flies
 * on. Knocked-out ships now and then drop power-ups
 * (`powerUps.ts`). They attack in bullet patterns, telegraphed (`patterns.ts`,
 * #279), and everything that flies goes through one projectile system
 * (`projectiles.ts`). His weapon (`weapons.ts`, #278) fires while the fire
 * button's held, heating as it goes, or by itself on a touch screen (#276). Each hit and knock-out says
 * how it should feel, as events: debris, a hit-stop, a score (#277). Getting hit is
 * OB4's: about three hits down him, and the meter refills while he's unhit.
 * Downed, everything holds still until Try again, from the checkpoint: the
 * start of the stage (or wherever a dev start began), or of the mothership's fight.
 */

/** What the ship hands the flight at the pilot seat: if the crew fled by pod, their pods drift by. */
export interface ShipOutcome {
  /** How many aliens Danilo stunned on the ship. */
  stuns: number;
  /** A faked hull breach sent the crew off in the escape pods. */
  crewFled: boolean;
  /** What the logger printed: the escape's record. */
  record: EscapeRecord;
}

export function shipOutcome(escape: Escape): ShipOutcome {
  return {
    stuns: escape.stuns,
    crewFled: escape.guards.some(({ state }) => state === 'gone'),
    record: escape.record
  };
}

/** A flight started without the ship (a dev start): nobody stunned, nobody fled, nothing logged. */
export const SHIP_SKIPPED: ShipOutcome = {
  stuns: 0,
  crewFled: false,
  record: { shots: 0, struck: [], stunned: [], alarms: 0, searches: 0, standDowns: 0, powerFaults: 0 }
};

/** A crewed saucer: hits taken, and once knocked out, when and where it sputtered out. */
export interface Saucer {
  hits: number;
  out: { t: number; at: Vec } | null;
}

/** A knocked-out saucer's pilot in an escape bubble: released at `t`, `from` where the saucer was. */
export interface Bubble {
  from: Vec;
  t: number;
}

/**
 * `results`: a stage done, its card up until he flies on (`nextStage`).
 * `cleared`: past the last wave, the ending (#317, `ending.ts`): Earth comes
 * on, the dive through the clouds, warm white, then the story stop.
 */
export type FlightPhase = 'flying' | 'downed' | 'results' | 'cleared';

/** Where Try again starts (#280): the wave (a stage's first), with the score and weapons he had then. */
export interface FlightCheckpoint {
  wave: number;
  score: number;
  arsenal: Arsenal;
}

export interface Flight {
  outcome: ShipOutcome;
  phase: FlightPhase;
  /** Which wave of the run is being flown, counting straight through the stages (`stages.ts`). */
  wave: number;
  /** Seconds into the wave. */
  t: number;
  /** Seconds into the stage (#275): its landmarks pass and its wreck chunks drift on this clock. */
  stageT: number;
  /** Seconds into the ending (#317), once `cleared`: Earth comes on and the dive goes on this clock. 0 before. */
  homeT: number;
  /** How far home Danilo has come (#317), in waves: Earth's size goes by it (`home.ts`). Never goes back. */
  homeward: number;
  ship: Vec;
  /** The gentler fire (#279, an accessibility option): fewer enemy shots, slower. Kept through Try again. */
  gentle: boolean;
  /** Danilo's shots, flying up the field (`projectiles.ts`). */
  shots: readonly Projectile[];
  /** Seconds until the weapon fires again. */
  reload: number;
  /** His weapons (#278): which he has, at what level, which is in his hands, and any drifting down. */
  arsenal: Arsenal;
  /** Where Try again goes back to (#280). */
  checkpoint: FlightCheckpoint;
  /** The stage so far, for its results card (#280). */
  stats: StageStats;
  /** The blaster's heat, 0..1 (#276): fired from the fire button, it heats; full, it locks out. */
  heat: number;
  /** Seconds left of an overheat's lockout; 0, it fires. */
  locked: number;
  /** Points for what's been knocked out (#277). */
  score: number;
  /** Each drone of the sweep: when it was popped (`t`), or null while it flies. None outside the sweep. */
  drones: readonly (number | null)[];
  /** Each saucer of the formation; none outside it. */
  saucers: readonly Saucer[];
  /** Each searchlight saucer of its wave (`searchlight.ts`); none outside it. */
  searchlights: readonly Searchlight[];
  /** The wave's big ship (`boss.ts`); null outside its wave. */
  boss: Boss | null;
  /** The mothership (`mothership.ts`, #243); null outside its fight. */
  mothership: Mothership | null;
  /** The saucer breaking off to dive at Danilo, if one is. */
  dive: Dive | null;
  /** When (`t`) the next one may break off, and how many have so far (the columns take turns). */
  nextDive: number;
  dives: number;
  /**
   * The enemies' shots and thrown things (`projectiles.ts`): soft ones Danilo's
   * blaster stuns out of the air; spiky and thrown ones it can't.
   */
  incoming: readonly Projectile[];
  /** Knocked-out pilots drifting off. Shots pass through them. */
  bubbles: readonly Bubble[];
  /** Power-ups drifting down, and those Danilo has on (`powerUps.ts`). Kept from wave to wave. */
  powerUps: PowerUps;
  hurt: Hurt;
}

/**
 * A frame's controls: the keys held (each -1..1, `y` up the field), how far
 * a drag moved, in metres, and the trigger (#276): `fire`, the fire button's
 * held (Space or the left mouse button); `auto`, a touch screen, where the
 * blaster fires by itself, as it always has, and never heats.
 */
export interface FlightInput extends WeaponInput {
  keys: Vec;
  drag: Vec;
  fire: boolean;
  auto: boolean;
}

/** How hard a shot landed: a `chip` off something it only struck, or the `burst` of a knock-out. */
export type Impact = 'chip' | 'burst';

export type FlightEvent =
  | { type: 'fired'; weapon: WeaponName }
  | { type: 'overheated' }
  | { type: 'cooled' }
  | { type: 'popped'; drone: number; at: Vec }
  | { type: 'struck'; saucer: number; at: Vec }
  | { type: 'knockedOut'; saucer: number; at: Vec }
  | { type: 'shotDown'; at: Vec }
  | SearchlightEvent
  | BossEvent
  | MothershipEvent
  | PatternEvent
  /** A shot landed on `enemy` at `at`: pieces fly off it (#277). */
  | { type: 'debris'; enemy: Enemy; at: Vec; impact: Impact }
  /** A knock-out: the action holds still this long (the biggest of the frame's, once a frame). */
  | { type: 'hitStop'; seconds: number }
  /** Points for a knock-out, where it went; `score`, the total after. */
  | { type: 'scored'; at: Vec; points: number; score: number }
  | PowerUpEvent
  | WeaponEvent
  | HazardEvent
  | { type: 'wave'; wave: number }
  /** Stage `stage` is done (#280): its results, for the card. */
  | { type: 'stageCleared'; stage: number; stats: StageStats }
  | { type: 'hit' }
  | { type: 'downed' }
  /** Past the last wave: the ending begins (#244). */
  | { type: 'cleared' }
  /** The ending has played out: the story stop (#244). */
  | { type: 'storyStop'; stop: FlightStoryStop };

export interface FlightStep {
  flight: Flight;
  events: FlightEvent[];
}

const EPSILON = 1e-9;
/** Shots leave from the ship's nose. */
const NOSE = 0.6;

/** Wave `wave`'s enemies, as it starts (as its tuning has them): the sweep's drones, the formation's saucers, the searchlights or a big ship. */
function waveEnemies(
  base: FlightPlan,
  wave: number
): Pick<Flight, 'drones' | 'saucers' | 'searchlights' | 'boss' | 'mothership' | 'dive' | 'nextDive' | 'dives'> {
  const { kind } = waveOf(base, wave);
  const plan = waveIn(base, wave);
  const { formation } = plan;
  return {
    drones: kind === 'droneSweep' ? Array.from({ length: plan.sweep.count }, () => null) : [],
    saucers:
      kind === 'formation'
        ? Array.from({ length: formation.columns * formation.rows }, () => ({ hits: 0, out: null }))
        : [],
    searchlights: kind === 'searchlight' ? startSearchlights(plan.searchlight) : [],
    boss: kind === 'carrier' || kind === 'core' ? startBoss(plan, kind) : null,
    mothership: kind === 'mothership' ? startMothership(plan) : null,
    dive: null,
    // A formation that never dives (`dive.every` Infinity, the relay station's gun line) never starts one.
    nextDive: Number.isFinite(formation.dive.every) ? formation.arrive : Infinity,
    dives: 0
  };
}

/**
 * The flight from the start of wave `wave` (the first, unless a Try again or
 * a stage's start says otherwise), `score` to its name, the fire `gentle` or
 * not, with `arsenal`'s weapons (the stun blaster alone, as the run starts).
 * It's the checkpoint Try again goes back to.
 */
export function startFlight(
  outcome: ShipOutcome = SHIP_SKIPPED,
  plan: FlightPlan = FLIGHT_HOME,
  wave = 0,
  score = 0,
  gentle = false,
  arsenal: Arsenal = startArsenal()
): Flight {
  const armed = arsenalForWave(arsenal);
  return {
    outcome,
    phase: 'flying',
    wave,
    t: 0,
    stageT: 0,
    homeT: 0,
    homeward: wave,
    ship: { ...plan.ship.start },
    gentle,
    shots: [],
    reload: 0,
    arsenal: armed,
    checkpoint: { wave, score, arsenal: armed },
    stats: NO_STATS,
    heat: 0,
    locked: 0,
    score,
    ...waveEnemies(plan, wave),
    incoming: [],
    bubbles: [],
    powerUps: startPowerUps(plan.powerUps, wave),
    hurt: startHurt()
  };
}

/** Where drone `i` is seen (on its wave's line, #280): on its line while it flies, or where it was popped (its scrap). */
export function droneSeenAt(plan: FlightPlan, flight: Flight, i: number): Vec | null {
  return droneAt(waveIn(plan, flight.wave).sweep, i, flight.drones[i] ?? flight.t);
}

/** Where saucer `s` is at `t`, while it flies: diving, or in its place in the grid. */
function saucerAt({ formation }: FlightPlan, s: number, dive: Dive | null, t: number): Vec {
  return dive?.saucer === s ? diverAt(formation, dive, t) : slotAt(formation, s, t);
}

/** Where saucer `s` is seen (in its wave's grid, #280): in the grid or diving while it flies; knocked out, where it sputtered out. */
export function saucerSeenAt(plan: FlightPlan, flight: Flight, s: number): Vec {
  return flight.saucers[s]?.out?.at ?? saucerAt(waveIn(plan, flight.wave), s, flight.dive, flight.t);
}

/** A bubble's own number, 0..1, from where and when it was let go: no two drift alike, and a run goes the same every time. */
function ownOf({ from, t }: Bubble) {
  const n = Math.sin(from.x * 12.9898 + from.y * 78.233 + t * 37.719) * 43758.5453;
  return n - Math.floor(n);
}

/**
 * Where `bubble` is seen: popped out of its saucer outward (the way the
 * saucer was off the middle), then drifting outward and up the field at its
 * own pace, wandering side to side and back on its own beat. Lazy, never in step.
 */
export function bubbleSeenAt({ bubble: { drift, pop, wobble } }: FlightPlan, flight: Flight, bubble: Bubble): Vec {
  const since = flight.t - bubble.t;
  const side = Math.sign(bubble.from.x) || 1;
  const own = ownOf(bubble);
  const pace = 0.8 + 0.4 * own;
  const out = pop.reach * (1 - Math.exp(-since / pop.seconds)) + drift.x * pace * since;
  const angle = (2 * Math.PI * since) / (wobble.every * pace) + own * 2 * Math.PI;
  const wander = wobble.reach * (Math.sin(angle) - Math.sin(own * 2 * Math.PI));
  return {
    x: bubble.from.x + side * out + wander,
    y: bubble.from.y + drift.y * pace * since + (wobble.reach / 2) * (Math.cos(angle) - Math.cos(own * 2 * Math.PI))
  };
}

/**
 * Where the fled crew's pod `i` is seen: only if they fled, in the run's
 * first wave of the pods' kind, while it's crossing; and again in the
 * mothership's fight (#243), until its hangar scoops it in.
 */
export function podSeenAt(plan: FlightPlan, flight: Flight, i: number): Vec | null {
  if (flight.mothership) return mothershipPodAt(plan, flight, i);
  const { pods } = plan;
  if (!flight.outcome.crewFled || flight.wave !== firstWave(plan, pods.wave) || i >= pods.count) return null;
  return podAt(pods, i, flight.t);
}

/**
 * Downed: back to the checkpoint (#280), the start of the stage (or of a
 * fight of its own, #243: the mothership's), with the
 * ship's outcome, and the score and weapons he had there; the fire as gentle
 * as it was (or `gentle`, if asked). Anything else, as it was.
 */
export function tryAgain(flight: Flight, plan: FlightPlan = FLIGHT_HOME, gentle = flight.gentle): Flight {
  if (flight.phase !== 'downed') return flight;
  const { wave, score, arsenal } = flight.checkpoint;
  // Earth stays as near as it got (#317).
  return { ...startFlight(flight.outcome, plan, wave, score, gentle, arsenal), homeward: flight.homeward };
}

/**
 * The results card read (#280): the next stage from its start, a fresh
 * checkpoint, with the score and weapons he has (anything drifting down
 * gone, the meter full). Anything but a stage's results, as it was.
 */
export function nextStage(flight: Flight, plan: FlightPlan = FLIGHT_HOME): Flight {
  if (flight.phase !== 'results') return flight;
  const next = startFlight(flight.outcome, plan, flight.wave + 1, flight.score, flight.gentle, flight.arsenal);
  return { ...next, homeward: flight.homeward };
}

const clamp = (value: number, min: number, max: number) => Math.min(max, Math.max(min, value));
const near = (a: Vec, b: Vec, reach: number) => Math.hypot(a.x - b.x, a.y - b.y) < reach;

/** The keys move the ship at its speed (no faster on the diagonal), a drag by as far as it went; it stays in its band. */
function steer({ ship }: FlightPlan, at: Vec, { keys, drag }: FlightInput, dt: number): Vec {
  const length = Math.hypot(keys.x, keys.y);
  const scale = length > 1 ? ship.speed / length : ship.speed;
  return {
    x: clamp(at.x + keys.x * scale * dt + drag.x, ship.band.x0, ship.band.x1),
    y: clamp(at.y + keys.y * scale * dt + drag.y, ship.band.y0, ship.band.y1)
  };
}

/**
 * Which saucer breaks off next: the front one (nothing in front of it) of the
 * column whose turn it is. The columns take turns, every other one round the
 * grid, so dives come from all over it; an empty column passes its turn on.
 * It swoops over where Danilo is now.
 */
function nextDiver(
  { formation: { columns } }: FlightPlan,
  saucers: readonly Saucer[],
  dives: number,
  ship: Vec,
  t: number
): Dive | null {
  const stride = columns % 2 ? 2 : 1;
  for (let k = 0; k < columns; k++) {
    const column = ((dives + k) * stride) % columns;
    const saucer = saucers.findIndex(({ out }, s) => out === null && s % columns === column);
    if (saucer >= 0) return { saucer, from: t, x: ship.x };
  }
  return null;
}

/** Which enemy each hit or knock-out was, by the event that says so (a big ship's says which), and whether it was knocked out. */
const LANDED: Partial<Record<FlightEvent['type'], (event: FlightEvent) => { enemy: Enemy; out: boolean }>> = {
  popped: () => ({ enemy: 'drone', out: true }),
  launchPopped: () => ({ enemy: 'drone', out: true }),
  struck: () => ({ enemy: 'saucer', out: false }),
  knockedOut: () => ({ enemy: 'saucer', out: true }),
  searchlightStruck: () => ({ enemy: 'searchlight', out: false }),
  searchlightOut: () => ({ enemy: 'searchlight', out: true }),
  bossStruck: (event) => ({ enemy: (event as Extract<BossEvent, { boss: unknown }>).boss, out: false }),
  bossOut: (event) => ({ enemy: (event as Extract<BossEvent, { boss: unknown }>).boss, out: true }),
  // The mothership (#243): each emitter is knocked out on its own; the hull takes nothing.
  emitterStruck: () => ({ enemy: 'mothership', out: false }),
  emitterDark: () => ({ enemy: 'mothership', out: true })
};

/**
 * How this frame's hits and knock-outs feel (#277), on the end of `events`:
 * pieces off everything a shot landed on, points for each knock-out, and one
 * hit-stop, the biggest of them. Returns the score after.
 */
function feelImpacts({ knockOut }: FlightPlan, events: FlightEvent[], score: number) {
  let hitStop = 0;
  for (const event of events.slice()) {
    const landed = LANDED[event.type]?.(event);
    if (!landed || !('at' in event)) continue;
    const at = { ...event.at };
    const { enemy } = landed;
    events.push({ type: 'debris', enemy, at, impact: landed.out ? 'burst' : 'chip' });
    if (!landed.out) continue;
    const points = knockOut.points[enemy];
    score += points;
    events.push({ type: 'scored', at, points, score });
    hitStop = Math.max(hitStop, knockOut.hitStop[enemy]);
  }
  if (hitStop > 0) events.push({ type: 'hitStop', seconds: hitStop });
  return score;
}

/** The blaster's trigger this frame (#276): whether it may fire, and its heat and lockout after cooling. */
function cool(
  { blaster: { heat: rules } }: FlightPlan,
  flight: Flight,
  input: FlightInput,
  dt: number,
  events: FlightEvent[]
) {
  let locked = flight.locked;
  if (locked > 0) {
    locked = Math.max(0, locked - dt);
    if (locked <= EPSILON) {
      locked = 0;
      events.push({ type: 'cooled' });
    }
  }
  // Held and not locked out, it's firing: it only cools while it isn't.
  const heating = input.fire && !input.auto && locked <= 0;
  const heat = heating ? flight.heat : Math.max(0, flight.heat - rules.cools * dt);
  return { firing: locked <= 0 && (input.auto || input.fire), heat, locked };
}

/** What the trigger needs of the frame: the controls, the clock, the ship, the weapon held, its shots so far, what the power-ups make of it. */
interface TriggerFrame {
  input: FlightInput;
  dt: number;
  ship: Vec;
  arsenal: Arsenal;
  shots: Projectile[];
  effects: Pick<PowerUpStep, 'pace' | 'heat' | 'muzzles'>;
  events: FlightEvent[];
}

/** Whether all of `more` has room on `shots` (each kind's `most`): a volley flies whole or not at all. */
function roomFor({ projectiles }: FlightPlan, shots: readonly Projectile[], more: readonly Projectile[]) {
  const count = (list: readonly Projectile[], kind: Projectile['kind']) =>
    list.reduce((n, each) => n + (each.kind === kind ? 1 : 0), 0);
  return more.every(({ kind }) => count(shots, kind) + count(more, kind) <= projectiles[kind].most);
}

/**
 * The trigger (#276, #278): the held weapon fires a volley onto `shots`
 * while it's held (or by itself), unless it's locked out or the field's
 * full; fired from the fire button, each volley heats it, and full, it locks
 * out. Let go, it's ready: the next press fires at once. Which weapon, at
 * what level, is all data (`weapons.ts`).
 */
function pullTrigger(plan: FlightPlan, flight: Flight, frame: TriggerFrame) {
  const { input, dt, ship, arsenal, shots, effects, events } = frame;
  const trigger = cool(plan, flight, input, dt, events);
  let { heat, locked } = trigger;
  let reload = flight.reload - dt;
  const { firing } = trigger;
  if (!firing) return { reload: Math.max(reload, 0), heat, locked, firing, arsenal };
  if (reload > EPSILON) return { reload, heat, locked, firing, arsenal };
  const more = volley(plan, arsenal, { x: ship.x, y: ship.y + NOSE }, effects.muzzles);
  if (!roomFor(plan, shots, more)) return { reload, heat, locked, firing, arsenal };
  shots.push(...more);
  const level = levelOf(plan, arsenal);
  reload = Math.max(reload, 0) + plan.blaster.every * level.pace * effects.pace;
  events.push({ type: 'fired', weapon: arsenal.held });
  if (!input.auto) heat += plan.blaster.heat.perShot * level.heat * effects.heat;
  if (heat >= 1 - EPSILON) {
    heat = 1;
    locked = plan.blaster.heat.lockout;
    events.push({ type: 'overheated' });
  }
  return { reload, heat, locked, firing, arsenal: { ...arsenal, volleys: arsenal.volleys + 1 } };
}

/**
 * One frame of the flight, `dt` seconds on: the ship steers, everything in
 * the air flies on, shots stun soft shots out of the air and hit the drones
 * and saucers they reach (each hit and knock-out felt: `feelImpacts`), the
 * enemies dive and fire their patterns (`fireVolleys`); the blaster
 * fires on its trigger, heating; then the power-ups (`stepPowerUps`)
 * drop and are picked up, and say how the blaster fires, how much of a hit the
 * hull patch mends and which enemy shots the buddy swept up; shots that reach the ship hurt.
 * A wave done, the next starts; after the last, it's cleared, and the ending
 * plays (#244, `ending.ts`). Downed or behind a results card, it holds still
 * (the same flight back).
 */
export function stepFlight(base: FlightPlan, flight: Flight, input: FlightInput, dt: number): FlightStep {
  if (flight.phase === 'cleared') return stepEnding(base, flight, dt);
  if (flight.phase !== 'flying') return { flight, events: [] };
  return flyOn(base, flight, input, dt);
}

/** One frame of the flight while it's `flying` (`stepFlight`). */
function flyOn(base: FlightPlan, flight: Flight, input: FlightInput, dt: number): FlightStep {
  // The wave's enemies as its tuning has them (#280).
  const plan = waveIn(base, flight.wave);
  const { sweep, formation } = plan;
  const events: FlightEvent[] = [];
  const t = flight.t + dt;
  const ship = steer(plan, flight.ship, input, dt);

  // Everything in the air flies on (a fresh shot leaves the nose once they've hit what they reached);
  // a wreck chunk (#275) stops any that run into it, either side's.
  const stageT = flight.stageT + dt;
  const hazard = stepHazard(plan, {
    wave: flight.wave,
    stageT,
    dt,
    ship,
    shots: flyProjectiles(plan, flight.shots, ship, dt),
    incoming: flyProjectiles(plan, flight.incoming, ship, dt),
    events
  });
  const { shots } = hazard;
  /** The first of Danilo's shots that reached `at` (`radius` big) this frame, spent: how hard it landed; 0 if none did. */
  const spendShotOn = (at: Vec, radius: number) => {
    const shot = shots.findIndex((each) => meets(each, at, radius + plan.projectiles[each.kind].radius, dt));
    if (shot < 0) return 0;
    const [spent] = shots.splice(shot, 1);
    return spent.damage ?? 1;
  };
  const stunnedOut = (p: Projectile) =>
    plan.projectiles[p.kind].stuns && spendShotOn(p, plan.projectiles[p.kind].radius) > 0;
  // A soft one a shot reaches is stunned out of the air (and the shot is spent); the rest it passes through.
  const incoming = hazard.incoming.filter((p) => {
    if (!stunnedOut(p)) return true;
    events.push({ type: 'shotDown', at: { x: p.x, y: p.y } });
    return false;
  });

  // The drones: a shot that reaches one pops it.
  const drones = flight.drones.map((popped, i) => {
    if (popped !== null) return popped;
    const at = droneAt(sweep, i, t);
    if (!at || spendShotOn(at, sweep.radius) <= 0) return null;
    events.push({ type: 'popped', drone: i, at });
    return t;
  });

  // The formation: the diver back in its place, the next may break off a while after.
  let dive = flight.dive;
  let nextDive = flight.nextDive;
  const endDive = () => {
    dive = null;
    nextDive = t + formation.dive.every;
  };
  if (dive && diveProgress(formation, dive, t) >= 1) endDive();
  // A saucer a shot reaches is struck as hard as the shot lands; struck enough, knocked out, and its pilot pops out in a bubble.
  const bubbles = [...flight.bubbles];
  const strike = (saucer: Saucer, s: number, at: Vec, damage: number): Saucer => {
    const hits = saucer.hits + damage;
    if (hits < formation.toughness - EPSILON) {
      events.push({ type: 'struck', saucer: s, at });
      return { hits, out: null };
    }
    events.push({ type: 'knockedOut', saucer: s, at });
    bubbles.push({ from: at, t });
    if (dive?.saucer === s) endDive();
    return { hits, out: { t, at } };
  };
  const saucers = flight.saucers.map((saucer, s): Saucer => {
    if (saucer.out) return saucer;
    const at = saucerAt(plan, s, dive, t);
    const damage = spendShotOn(at, formation.radius);
    return damage > 0 ? strike(saucer, s, at, damage) : saucer;
  });
  // The searchlight saucers' cones look for Danilo; a full "?" fires a tractor beam.
  const swept = stepSearchlights(plan, flight.searchlights, { t, dt, ship, spendShotOn, bubbles, events });
  // The big ship: struck, its drones diving (`boss.ts`).
  const big = stepBoss(plan, flight.boss, { t, ship: swept.ship, spendShotOn, bubbles, events });
  // The mothership (#243): its emitters struck, its beams catching and pulling, its small waves, its hangar scooping.
  const graced = flight.hurt.sinceHit < plan.ship.grace;
  const later = { ...flight, t };
  const mother = stepMothership(plan, flight.mothership, {
    t,
    dt,
    ship: swept.ship,
    spendShotOn,
    bubbles,
    events,
    graced,
    crewFled: flight.outcome.crewFled,
    bubbleAt: (bubble) => bubbleSeenAt(plan, later, bubble)
  });
  const pulled = mother.ship;
  let dives = flight.dives;
  if (!dive && t >= nextDive) {
    dive = nextDiver(plan, saucers, dives, ship, t);
    if (dive) dives += 1;
  }
  // Whoever's left fires: each on its beat, its pattern telegraphed first (#279).
  const armed = {
    wave: flight.wave,
    gentle: flight.gentle,
    drones,
    saucers,
    searchlights: swept.searchlights,
    boss: big.boss,
    dive
  };
  const volleys = fireVolleys(plan, armed, { from: flight.t, to: t }, ship);
  addProjectiles(plan, incoming, volleys.shots);
  events.push(...volleys.events);

  const score = feelImpacts(plan, events, flight.score);
  const effects = stepPowerUps(plan, flight.powerUps, { dt, ship: pulled, incoming, events });
  const held = switchWeapon(flight.arsenal, input, events);
  const trigger = pullTrigger(plan, flight, { input, dt, ship, arsenal: held, shots, effects, events });
  const { reload, heat, locked } = trigger;

  const drifting = driftBubbles(plan, later, bubbles);
  const { missed, hits } = landHits(plan, {
    graced,
    ship,
    incoming: effects.incoming,
    touched: hazard.touched,
    struck: swept.beamed + big.rams + mother.hits,
    events
  });
  const hurt = stepHurt(flight.hurt, hits, dt, effects.healing);
  const arsenal = stepArsenal(plan, trigger.arsenal, {
    offer: stagePlanOf(plan, flight.wave).weapon,
    dt,
    ship: pulled,
    firing: trigger.firing,
    hit: hits > 0,
    events
  });

  const next: Flight = {
    ...flight,
    t,
    stageT,
    homeward: towardHome(base, flight.homeward, flight.wave, dt),
    ship: pulled,
    shots,
    reload,
    arsenal,
    heat,
    locked,
    score,
    drones,
    saucers,
    searchlights: swept.searchlights,
    boss: big.boss,
    mothership: mother.mothership,
    dive,
    nextDive,
    dives,
    incoming: missed,
    bubbles: drifting,
    powerUps: effects.powerUps,
    hurt,
    stats: tally(flight.stats, events)
  };
  if (isDowned(hurt)) {
    events.push({ type: 'downed' });
    return { flight: { ...next, phase: 'downed' }, events };
  }
  return { flight: afterTheWave(base, next, events), events };
}

/** Bubbles drift off the field and are gone; never more than the view draws (the oldest goes first). */
function driftBubbles(plan: FlightPlan, flight: Flight, bubbles: readonly Bubble[]): Bubble[] {
  const { field, bubble: drift, most } = plan;
  const drifting = bubbles.filter((bubble) => {
    const at = bubbleSeenAt(plan, flight, bubble);
    return Math.abs(at.x) < field.width / 2 + drift.gone && at.y < field.depth + drift.gone;
  });
  while (drifting.length > most.bubbles) drifting.shift();
  return drifting;
}

/**
 * Enemy shots that reach the ship hurt, and are gone; so do a wreck it touched and whatever else
 * `struck` it (beams, rams, the mothership). One hit a frame at most, and none in a hit's grace
 * (shots fly on through). `missed`: the enemy shots still flying.
 */
function landHits(
  plan: FlightPlan,
  frame: {
    graced: boolean;
    ship: Vec;
    incoming: Projectile[];
    touched: Vec | null;
    struck: number;
    events: FlightEvent[];
  }
): { missed: Projectile[]; hits: number } {
  const { graced, ship, incoming, touched, events } = frame;
  if (touched && !graced) events.push({ type: 'bumped', at: touched });
  if (graced) return { missed: incoming, hits: 0 };
  const missed = incoming.filter((p) => !near(p, ship, plan.ship.radius + plan.projectiles[p.kind].radius));
  const hits = Math.min(1, incoming.length - missed.length + frame.struck + (touched ? 1 : 0));
  if (hits) events.push({ type: 'hit' });
  return { missed, hits };
}

/** Whether everything of `flight`'s wave is gone: knocked out, popped, or out; the mothership turned away. */
const waveDone = (plan: FlightPlan, flight: Flight) => {
  const { drones, saucers, searchlights, boss, mothership } = flight;
  if (mothership) return turnedAway(plan, flight);
  return [
    ...drones,
    ...saucers.map(({ out }) => out),
    ...searchlights.map(({ out }) => out),
    ...(boss ? [boss.out] : [])
  ].every((gone) => gone !== null);
};

/**
 * A frame's end: the wave done, the next comes on, or after a stage's
 * set-piece its results card (#280), holding still until he flies on
 * (`nextStage`), or after the last, the story stop. Otherwise, as it is.
 */
function afterTheWave(base: FlightPlan, flight: Flight, events: FlightEvent[]): Flight {
  if (!waveDone(base, flight)) return flight;
  if (flight.wave + 1 >= runOf(base).length) {
    events.push({ type: 'cleared' });
    return { ...flight, phase: 'cleared' };
  }
  const done = waveOf(base, flight.wave);
  if (done.last) {
    events.push({ type: 'stageCleared', stage: done.stage, stats: flight.stats });
    return { ...flight, phase: 'results', shots: [], incoming: [] };
  }
  // The next wave comes on: Danilo where he is, his meter and weapons as they are, the last wave's bubbles and weapon drops gone.
  const wave = flight.wave + 1;
  events.push({ type: 'wave', wave });
  const arsenal = arsenalForWave(flight.arsenal);
  // A fight of its own (#243) starts at a checkpoint: Try again starts the fight over, with the score and weapons he has now.
  const checkpoint = waveOf(base, wave).fight ? { wave, score: flight.score, arsenal } : flight.checkpoint;
  return { ...flight, wave, t: 0, ...waveEnemies(base, wave), bubbles: [], arsenal, checkpoint };
}
