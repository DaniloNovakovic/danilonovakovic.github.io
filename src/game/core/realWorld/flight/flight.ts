import type { Escape } from '../escape';
import type { EscapeRecord } from '../escapeLog';
import { isDowned, startHurt, stepHurt, type Hurt } from '../shootBack';
import { droneAt, FLIGHT_HOME, type FlightPlan, type Vec } from './flightPlan';

/**
 * Flight Home (OB5, Act 5; #239, the tracer): Danilo flies the alien ship home
 * across a flat field, his blaster firing by itself, through waves of drones.
 * One wave for now, the drone sweep. Getting hit is OB4's: about three hits
 * down him, and the meter refills while he's unhit. Downed, everything holds
 * still until Try again, from the start of the wave.
 */

/**
 * What the ship hands the flight at the pilot seat: kept, not used yet
 * (the fled crew's pods drift by in a later slice).
 */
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
  record: { shots: 0, struck: [], stunned: [], alarms: 0 }
};

/** A drone's bolt, and its velocity: fired at where Danilo was. */
export interface Bolt extends Vec {
  vx: number;
  vy: number;
}

export type FlightPhase = 'flying' | 'downed' | 'cleared';

export interface Flight {
  outcome: ShipOutcome;
  phase: FlightPhase;
  /** Seconds into the wave. */
  t: number;
  ship: Vec;
  /** Danilo's shots, flying up the field. */
  shots: readonly Vec[];
  /** Seconds until the blaster fires again. */
  reload: number;
  /** Each drone of the sweep: when it was popped (`t`), or null while it flies. */
  drones: readonly (number | null)[];
  /** The drones' bolts, flying down the field at Danilo. */
  bolts: readonly Bolt[];
  hurt: Hurt;
}

/** A frame's steering: the keys held (each -1..1, `y` up the field), and how far a drag moved, in metres. */
export interface FlightInput {
  keys: Vec;
  drag: Vec;
}

export type FlightEvent =
  | { type: 'fired' }
  | { type: 'popped'; drone: number; at: Vec }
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
/** Bolts past Danilo's end of the field are gone. */
const BOLT_GONE = -1;

export function startFlight(outcome: ShipOutcome = SHIP_SKIPPED, plan: FlightPlan = FLIGHT_HOME): Flight {
  return {
    outcome,
    phase: 'flying',
    t: 0,
    ship: { ...plan.ship.start },
    shots: [],
    reload: 0,
    drones: Array.from({ length: plan.sweep.count }, () => null),
    bolts: [],
    hurt: startHurt()
  };
}

/** Where drone `i` is seen: on its line while it flies, or where it was popped (its scrap). */
export function droneSeenAt({ sweep }: FlightPlan, flight: Flight, i: number): Vec | null {
  return droneAt(sweep, i, flight.drones[i] ?? flight.t);
}

/** Downed: the wave again from its start, the ship's outcome kept. Anything else, as it was. */
export function tryAgain(flight: Flight, plan: FlightPlan = FLIGHT_HOME): Flight {
  return flight.phase === 'downed' ? startFlight(flight.outcome, plan) : flight;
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

/** Each drone fires on its own beat, so the line doesn't fire all at once. */
const firePhase = (i: number) => (i * 0.618) % 1;
const firesBetween = (every: number, i: number, from: number, to: number) =>
  Math.floor(to / every + firePhase(i)) > Math.floor(from / every + firePhase(i));

/** A bolt from `at`, at Danilo's ship as it is now: down the field, never up it. */
function boltAt({ boltSpeed }: FlightPlan['sweep'], at: Vec, ship: Vec): Bolt {
  const dx = ship.x - at.x;
  const dy = Math.min(-1, ship.y - at.y);
  const length = Math.hypot(dx, dy);
  return { x: at.x, y: at.y, vx: (dx / length) * boltSpeed, vy: (dy / length) * boltSpeed };
}

/**
 * One frame of the flight, `dt` seconds on: the ship steers, the blaster
 * fires, shots pop the drones they reach, the drones fire, bolts that reach
 * the ship hurt. Downed or cleared, it holds still (the same flight back).
 */
export function stepFlight(plan: FlightPlan, flight: Flight, input: FlightInput, dt: number): FlightStep {
  if (flight.phase !== 'flying') return { flight, events: [] };
  const { field, blaster, sweep } = plan;
  const events: FlightEvent[] = [];
  const t = flight.t + dt;
  const ship = steer(plan, flight.ship, input, dt);

  // The blaster: the shots fly on, and every so often another leaves the nose.
  const shots = flight.shots.map(({ x, y }) => ({ x, y: y + blaster.speed * dt })).filter(({ y }) => y <= field.depth);
  let reload = flight.reload - dt;
  if (reload <= EPSILON && shots.length < plan.most.shots) {
    shots.push({ x: ship.x, y: ship.y + NOSE });
    reload = Math.max(reload, 0) + blaster.every;
    events.push({ type: 'fired' });
  }

  // The drones: a shot that reaches one pops it (and is spent); the rest fire down the field.
  const bolts = flight.bolts
    .map((bolt) => ({ ...bolt, x: bolt.x + bolt.vx * dt, y: bolt.y + bolt.vy * dt }))
    .filter(({ y }) => y >= BOLT_GONE);
  const drones = flight.drones.map((popped, i) => {
    if (popped !== null) return popped;
    const at = droneAt(sweep, i, t);
    if (!at) return null;
    const shot = shots.findIndex((each) => near(each, at, sweep.radius + blaster.radius));
    if (shot >= 0) {
      shots.splice(shot, 1);
      events.push({ type: 'popped', drone: i, at });
      return t;
    }
    const overField = Math.abs(at.x) < field.width / 2 && at.y <= field.depth;
    const loaded = bolts.length < plan.most.bolts;
    if (overField && loaded && firesBetween(sweep.fireEvery, i, flight.t, t)) bolts.push(boltAt(sweep, at, ship));
    return null;
  });

  // Bolts that reach the ship hurt, and are gone.
  const reach = plan.ship.radius + sweep.boltRadius;
  const missed = bolts.filter((bolt) => !near(bolt, ship, reach));
  const hits = bolts.length - missed.length;
  for (let i = 0; i < hits; i++) events.push({ type: 'hit' });
  const hurt = stepHurt(flight.hurt, hits, dt);

  let phase: FlightPhase = 'flying';
  if (isDowned(hurt)) phase = 'downed';
  else if (drones.every((popped) => popped !== null)) phase = 'cleared';
  if (phase !== 'flying') events.push({ type: phase });

  return {
    flight: { ...flight, phase, t, ship, shots, reload, drones, bolts: missed, hurt },
    events
  };
}
