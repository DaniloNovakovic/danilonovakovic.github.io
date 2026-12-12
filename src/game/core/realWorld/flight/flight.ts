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
import { startPowerUps, stepPowerUps, type PowerUpEvent, type PowerUps, type PowerUpStep } from './powerUps';
import { startSearchlights, stepSearchlights, type Searchlight, type SearchlightEvent } from './searchlight';

/**
 * Flight Home (OB5, Act 5; #239, the tracer): Danilo flies the alien ship home
 * across a flat field through the plan's waves in order (#240, #241): the
 * drone sweep, the crewed formation, then the searchlight saucers
 * (`searchlight.ts`), knocked-out ships now and then dropping power-ups
 * (`powerUps.ts`). His blaster fires while the fire button's held, heating as
 * it goes, or by itself on a touch screen (#276). Each hit and knock-out says
 * how it should feel, as events: debris, a hit-stop, a score (#277). Getting hit is
 * OB4's: about three hits down him, and the meter refills while he's unhit.
 * Downed, everything holds still until Try again, from the start of the wave.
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
  record: { shots: 0, struck: [], stunned: [], alarms: 0, searches: 0, standDowns: 0 }
};

/** An enemy shot, soft or spiky, and its velocity: fired at where Danilo was. */
export interface Bolt extends Vec {
  vx: number;
  vy: number;
}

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

/** `cleared`: past the last wave, the story stop. */
export type FlightPhase = 'flying' | 'downed' | 'cleared';

export interface Flight {
  outcome: ShipOutcome;
  phase: FlightPhase;
  /** Which of the plan's `waves` is being flown. */
  wave: number;
  /** Seconds into the wave. */
  t: number;
  ship: Vec;
  /** Danilo's shots, flying up the field. */
  shots: readonly Vec[];
  /** Seconds until the blaster fires again. */
  reload: number;
  /** The blaster's heat, 0..1 (#276): fired from the fire button, it heats; full, it locks out. */
  heat: number;
  /** Seconds left of an overheat's lockout; 0, it fires. */
  locked: number;
  /** Points for what's been knocked out (#277), and what it was as the wave began: Try again goes back to that. */
  score: number;
  waveScore: number;
  /** Each drone of the sweep: when it was popped (`t`), or null while it flies. None outside the sweep. */
  drones: readonly (number | null)[];
  /** Each saucer of the formation; none outside it. */
  saucers: readonly Saucer[];
  /** Each searchlight saucer of its wave (`searchlight.ts`); none outside it. */
  searchlights: readonly Searchlight[];
  /** The saucer breaking off to dive at Danilo, if one is. */
  dive: Dive | null;
  /** When (`t`) the next one may break off, and how many have so far (the columns take turns). */
  nextDive: number;
  dives: number;
  /** Soft shots, which Danilo's blaster stuns out of the air, and spiky ones, which it can't. */
  bolts: readonly Bolt[];
  spikes: readonly Bolt[];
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
export interface FlightInput {
  keys: Vec;
  drag: Vec;
  fire: boolean;
  auto: boolean;
}

/** How hard a shot landed: a `chip` off something it only struck, or the `burst` of a knock-out. */
export type Impact = 'chip' | 'burst';

export type FlightEvent =
  | { type: 'fired' }
  | { type: 'overheated' }
  | { type: 'cooled' }
  | { type: 'popped'; drone: number; at: Vec }
  | { type: 'struck'; saucer: number; at: Vec }
  | { type: 'knockedOut'; saucer: number; at: Vec }
  | { type: 'shotDown'; at: Vec }
  | SearchlightEvent
  /** A shot landed on `enemy` at `at`: pieces fly off it (#277). */
  | { type: 'debris'; enemy: Enemy; at: Vec; impact: Impact }
  /** A knock-out: the action holds still this long (the biggest of the frame's, once a frame). */
  | { type: 'hitStop'; seconds: number }
  /** Points for a knock-out, where it went; `score`, the total after. */
  | { type: 'scored'; at: Vec; points: number; score: number }
  | PowerUpEvent
  | { type: 'wave'; wave: number }
  | { type: 'hit' }
  | { type: 'downed' }
  | { type: 'cleared' };

export interface FlightStep {
  flight: Flight;
  events: FlightEvent[];
}

const EPSILON = 1e-9;
/** Shots leave from the ship's nose. */
const NOSE = 0.6;
/** Enemy shots past Danilo's end of the field are gone. */
const BOLT_GONE = -1;

/** Wave `wave`'s enemies, as it starts: the sweep's drones, the formation's saucers or the searchlights. */
function waveEnemies(
  plan: FlightPlan,
  wave: number
): Pick<Flight, 'drones' | 'saucers' | 'searchlights' | 'dive' | 'nextDive' | 'dives'> {
  const name = plan.waves[wave];
  const { formation } = plan;
  return {
    drones: name === 'droneSweep' ? Array.from({ length: plan.sweep.count }, () => null) : [],
    saucers:
      name === 'formation'
        ? Array.from({ length: formation.columns * formation.rows }, () => ({ hits: 0, out: null }))
        : [],
    searchlights: name === 'searchlight' ? startSearchlights(plan.searchlight) : [],
    dive: null,
    nextDive: formation.arrive,
    dives: 0
  };
}

/** The flight from the start of wave `wave` (the first, unless a Try again says otherwise), `score` to its name. */
export function startFlight(
  outcome: ShipOutcome = SHIP_SKIPPED,
  plan: FlightPlan = FLIGHT_HOME,
  wave = 0,
  score = 0
): Flight {
  return {
    outcome,
    phase: 'flying',
    wave,
    t: 0,
    ship: { ...plan.ship.start },
    shots: [],
    reload: 0,
    heat: 0,
    locked: 0,
    score,
    waveScore: score,
    ...waveEnemies(plan, wave),
    bolts: [],
    spikes: [],
    bubbles: [],
    powerUps: startPowerUps(plan.powerUps, wave),
    hurt: startHurt()
  };
}

/** Where drone `i` is seen: on its line while it flies, or where it was popped (its scrap). */
export function droneSeenAt({ sweep }: FlightPlan, flight: Flight, i: number): Vec | null {
  return droneAt(sweep, i, flight.drones[i] ?? flight.t);
}

/** Where saucer `s` is at `t`, while it flies: diving, or in its place in the grid. */
function saucerAt({ formation }: FlightPlan, s: number, dive: Dive | null, t: number): Vec {
  return dive?.saucer === s ? diverAt(formation, dive, t) : slotAt(formation, s, t);
}

/** Where saucer `s` is seen: in the grid or diving while it flies; knocked out, where it sputtered out. */
export function saucerSeenAt(plan: FlightPlan, flight: Flight, s: number): Vec {
  return flight.saucers[s]?.out?.at ?? saucerAt(plan, s, flight.dive, flight.t);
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

/** Where the fled crew's pod `i` is seen: only if they fled, only in the pods' wave, while it's crossing. */
export function podSeenAt({ pods, waves }: FlightPlan, flight: Flight, i: number): Vec | null {
  if (!flight.outcome.crewFled || waves[flight.wave] !== pods.wave || i >= pods.count) return null;
  return podAt(pods, i, flight.t);
}

/** Downed: the wave again from its start, the ship's outcome and the score it began with kept. Anything else, as it was. */
export function tryAgain(flight: Flight, plan: FlightPlan = FLIGHT_HOME): Flight {
  return flight.phase === 'downed' ? startFlight(flight.outcome, plan, flight.wave, flight.waveScore) : flight;
}

const clamp = (value: number, min: number, max: number) => Math.min(max, Math.max(min, value));
const near = (a: Vec, b: Vec, reach: number) => Math.hypot(a.x - b.x, a.y - b.y) < reach;
/** A shot that flew `travel` up the field this frame meets `at` if it passed within `reach` of it on the way. */
function meets(shot: Vec, at: Vec, reach: number, travel: number) {
  const dy = at.y - shot.y;
  return Math.hypot(at.x - shot.x, dy - clamp(dy, -travel, 0)) < reach;
}

/** The keys move the ship at its speed (no faster on the diagonal), a drag by as far as it went; it stays in its band. */
function steer({ ship }: FlightPlan, at: Vec, { keys, drag }: FlightInput, dt: number): Vec {
  const length = Math.hypot(keys.x, keys.y);
  const scale = length > 1 ? ship.speed / length : ship.speed;
  return {
    x: clamp(at.x + keys.x * scale * dt + drag.x, ship.band.x0, ship.band.x1),
    y: clamp(at.y + keys.y * scale * dt + drag.y, ship.band.y0, ship.band.y1)
  };
}

/** Each drone or saucer fires on its own beat, so they don't fire all at once. */
const firePhase = (i: number) => (i * 0.618) % 1;
const firesBetween = (every: number, i: number, from: number, to: number) =>
  Math.floor(to / every + firePhase(i)) > Math.floor(from / every + firePhase(i));

/** A shot from `at`, at Danilo's ship as it is now, `speed` fast: down the field, never up it. */
function aimed(at: Vec, ship: Vec, speed: number): Bolt {
  const dx = ship.x - at.x;
  const dy = Math.min(-1, ship.y - at.y);
  const length = Math.hypot(dx, dy);
  return { x: at.x, y: at.y, vx: (dx / length) * speed, vy: (dy / length) * speed };
}

/** How many spiky shots a diver has fired by `progress` through its dive: evenly, on the way down. */
function spikesBy({ dive }: FlightPlan['formation'], progress: number) {
  return Math.min(dive.spikes, Math.floor(progress * 2 * (dive.spikes + 1)));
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

/** Which enemy each hit or knock-out was, by the event that says so, and whether it was knocked out. */
const LANDED: Partial<Record<FlightEvent['type'], { enemy: Enemy; out: boolean }>> = {
  popped: { enemy: 'drone', out: true },
  struck: { enemy: 'saucer', out: false },
  knockedOut: { enemy: 'saucer', out: true },
  searchlightStruck: { enemy: 'searchlight', out: false },
  searchlightOut: { enemy: 'searchlight', out: true }
};

/**
 * How this frame's hits and knock-outs feel (#277), on the end of `events`:
 * pieces off everything a shot landed on, points for each knock-out, and one
 * hit-stop, the biggest of them. Returns the score after.
 */
function feelImpacts({ knockOut }: FlightPlan, events: FlightEvent[], score: number) {
  let hitStop = 0;
  for (const event of events.slice()) {
    const landed = LANDED[event.type];
    if (!landed || !('at' in event)) continue;
    const at = { ...event.at };
    events.push({ type: 'debris', enemy: landed.enemy, at, impact: landed.out ? 'burst' : 'chip' });
    if (!landed.out) continue;
    const points = knockOut.points[landed.enemy];
    score += points;
    events.push({ type: 'scored', at, points, score });
    hitStop = Math.max(hitStop, knockOut.hitStop[landed.enemy]);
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

/** What the trigger needs of the frame: the controls, the clock, the ship, its shots so far, what the power-ups make of the blaster. */
interface TriggerFrame {
  input: FlightInput;
  dt: number;
  ship: Vec;
  shots: Vec[];
  effects: Pick<PowerUpStep<Bolt>, 'every' | 'heat' | 'muzzles'>;
  events: FlightEvent[];
}

/**
 * The blaster (#276): it fires a volley onto `shots` while its trigger's
 * held (or by itself), unless it's locked out or the field's full; fired
 * from the fire button, each volley heats it, and full, it locks out. Let
 * go, it's ready: the next press fires at once.
 */
function pullTrigger(plan: FlightPlan, flight: Flight, { input, dt, ship, shots, effects, events }: TriggerFrame) {
  const trigger = cool(plan, flight, input, dt, events);
  let { heat, locked } = trigger;
  let reload = flight.reload - dt;
  if (!trigger.firing) return { reload: Math.max(reload, 0), heat, locked };
  if (reload > EPSILON || shots.length + effects.muzzles.length > plan.most.shots) return { reload, heat, locked };
  shots.push(...effects.muzzles.map((dx) => ({ x: ship.x + dx, y: ship.y + NOSE })));
  reload = Math.max(reload, 0) + effects.every;
  events.push({ type: 'fired' });
  if (!input.auto) heat += effects.heat;
  if (heat >= 1 - EPSILON) {
    heat = 1;
    locked = plan.blaster.heat.lockout;
    events.push({ type: 'overheated' });
  }
  return { reload, heat, locked };
}

/**
 * One frame of the flight, `dt` seconds on: the ship steers, shots stun soft
 * shots out of the air and hit the drones and saucers they reach (each hit
 * and knock-out felt: `feelImpacts`), the enemies fire and dive; the blaster
 * fires on its trigger, heating; then the power-ups (`stepPowerUps`)
 * drop and are picked up, and say how the blaster fires, how much of a hit the
 * hull patch mends and which enemy shots the buddy swept up; shots that reach the ship hurt.
 * A wave done, the next starts; after the last, it's cleared. Downed or
 * cleared, it holds still (the same flight back).
 */
export function stepFlight(plan: FlightPlan, flight: Flight, input: FlightInput, dt: number): FlightStep {
  if (flight.phase !== 'flying') return { flight, events: [] };
  const { field, blaster, sweep, formation, most } = plan;
  const events: FlightEvent[] = [];
  const t = flight.t + dt;
  const ship = steer(plan, flight.ship, input, dt);

  // The blaster's shots fly on (a fresh one leaves the nose once they've hit what they reached).
  const travel = blaster.speed * dt;
  const shots = flight.shots.map(({ x, y }) => ({ x, y: y + travel })).filter(({ y }) => y <= field.depth);
  /** The first shot that reached `at` this frame, spent; false if none did. */
  const spendShotOn = (at: Vec, radius: number) => {
    const shot = shots.findIndex((each) => meets(each, at, radius + blaster.radius, travel));
    if (shot >= 0) shots.splice(shot, 1);
    return shot >= 0;
  };

  // Enemy shots fly on. A soft one a shot reaches is stunned out of the air (and the shot is spent); spiky ones it passes through.
  const fly = (bolt: Bolt) => ({ ...bolt, x: bolt.x + bolt.vx * dt, y: bolt.y + bolt.vy * dt });
  const onField = ({ y }: Vec) => y >= BOLT_GONE;
  const spikes = flight.spikes.map(fly).filter(onField);
  const bolts = flight.bolts
    .map(fly)
    .filter(onField)
    .filter((bolt) => {
      if (!spendShotOn(bolt, plan.bolt.radius)) return true;
      events.push({ type: 'shotDown', at: { x: bolt.x, y: bolt.y } });
      return false;
    });
  /** A soft shot or a spiky one, while there's room for it. */
  const fire = (at: Vec, speed: number) => {
    if (bolts.length < most.bolts) bolts.push(aimed(at, ship, speed));
  };
  const fireSpike = (at: Vec, speed: number) => {
    if (spikes.length < most.spikes) spikes.push(aimed(at, ship, speed));
  };

  // The drones: a shot that reaches one pops it; the rest fire spiky shots down the field.
  const drones = flight.drones.map((popped, i) => {
    if (popped !== null) return popped;
    const at = droneAt(sweep, i, t);
    if (!at) return null;
    if (spendShotOn(at, sweep.radius)) {
      events.push({ type: 'popped', drone: i, at });
      return t;
    }
    const overField = Math.abs(at.x) < field.width / 2 && at.y <= field.depth;
    if (overField && firesBetween(sweep.fireEvery, i, flight.t, t)) fireSpike(at, sweep.spikeSpeed);
    return null;
  });

  // The formation: the diver back in its place, the next may break off a while after.
  let dive = flight.dive;
  let nextDive = flight.nextDive;
  const endDive = () => {
    dive = null;
    nextDive = t + formation.dive.every;
  };
  if (dive && diveProgress(formation, dive, t) >= 1) endDive();
  // A saucer a shot reaches is struck; struck enough, knocked out, and its pilot pops out in a bubble.
  const bubbles = [...flight.bubbles];
  const strike = ({ hits }: Saucer, s: number, at: Vec): Saucer => {
    if (hits + 1 < formation.toughness) {
      events.push({ type: 'struck', saucer: s, at });
      return { hits: hits + 1, out: null };
    }
    events.push({ type: 'knockedOut', saucer: s, at });
    bubbles.push({ from: at, t });
    if (dive?.saucer === s) endDive();
    return { hits: hits + 1, out: { t, at } };
  };
  // The diver fires spiky shots on its way down; the grid, soft ones once it's in.
  const saucerFires = (s: number, at: Vec) => {
    if (dive?.saucer !== s) {
      if (t >= formation.arrive && firesBetween(formation.fireEvery, s, flight.t, t)) fire(at, formation.boltSpeed);
      return;
    }
    const fired = spikesBy(formation, diveProgress(formation, dive, t));
    if (fired > spikesBy(formation, diveProgress(formation, dive, flight.t))) fireSpike(at, formation.spikeSpeed);
  };
  const saucers = flight.saucers.map((saucer, s): Saucer => {
    if (saucer.out) return saucer;
    const at = saucerAt(plan, s, dive, t);
    if (spendShotOn(at, formation.radius)) return strike(saucer, s, at);
    saucerFires(s, at);
    return saucer;
  });
  // The searchlight saucers' cones look for Danilo; a full "?" fires a tractor beam.
  const swept = stepSearchlights(plan, flight.searchlights, { t, dt, ship, spendShotOn, bubbles, events });
  let dives = flight.dives;
  if (!dive && t >= nextDive) {
    dive = nextDiver(plan, saucers, dives, ship, t);
    if (dive) dives += 1;
  }

  const score = feelImpacts(plan, events, flight.score);
  const effects = stepPowerUps(plan, flight.powerUps, { dt, ship: swept.ship, bolts, spikes, events });
  const { reload, heat, locked } = pullTrigger(plan, flight, { input, dt, ship, shots, effects, events });

  // Bubbles drift off the field and are gone; never more than the view draws (the oldest goes first).
  const later = { ...flight, t };
  const drifting = bubbles.filter((bubble) => {
    const at = bubbleSeenAt(plan, later, bubble);
    return Math.abs(at.x) < field.width / 2 + plan.bubble.gone && at.y < field.depth + plan.bubble.gone;
  });
  while (drifting.length > most.bubbles) drifting.shift();

  // Enemy shots that reach the ship hurt, and are gone.
  const missing = (list: Bolt[], radius: number) => list.filter((bolt) => !near(bolt, ship, plan.ship.radius + radius));
  const missedBolts = missing(effects.bolts, plan.bolt.radius);
  const missedSpikes = missing(effects.spikes, plan.spike.radius);
  const hits = effects.bolts.length - missedBolts.length + effects.spikes.length - missedSpikes.length;
  for (let i = 0; i < hits + swept.beamed; i++) events.push({ type: 'hit' });
  const hurt = stepHurt(flight.hurt, hits + swept.beamed, dt, effects.healing);

  const next: Flight = {
    ...flight,
    t,
    ship: swept.ship,
    shots,
    reload,
    heat,
    locked,
    score,
    drones,
    saucers,
    searchlights: swept.searchlights,
    dive,
    nextDive,
    dives,
    bolts: missedBolts,
    spikes: missedSpikes,
    bubbles: drifting,
    powerUps: effects.powerUps,
    hurt
  };
  if (isDowned(hurt)) {
    events.push({ type: 'downed' });
    return { flight: { ...next, phase: 'downed' }, events };
  }
  const waveDone = [...drones, ...saucers.map(({ out }) => out), ...swept.searchlights.map(({ out }) => out)].every(
    (gone) => gone !== null
  );
  if (!waveDone) return { flight: next, events };
  if (flight.wave + 1 >= plan.waves.length) {
    events.push({ type: 'cleared' });
    return { flight: { ...next, phase: 'cleared' }, events };
  }
  // The next wave comes on: Danilo where he is, his meter and blaster as they are, the last wave's bubbles gone.
  const wave = flight.wave + 1;
  events.push({ type: 'wave', wave });
  return { flight: { ...next, wave, t: 0, ...waveEnemies(plan, wave), bubbles: [], waveScore: score }, events };
}
