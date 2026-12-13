import { hoverAt, type FlightPlan, type SearchlightPlan, type Vec } from './flightPlan';
import { waveIn } from './stages';

/**
 * The searchlight saucers (#241), the third wave. Each sweeps a cone down
 * the field the way the deck's cameras sweep theirs: Danilo in it, its "?"
 * meter fills and the cone stops and stares; out of it, the meter drains,
 * and empty, the cone sweeps on. The deck's own camera rules see through
 * rooms, light and doors, none of which the flight has, so this is the
 * flight's own small version. A full meter fires a tractor beam: a hit, and
 * a pull up the field while it holds. Crewed, a saucer hit enough is knocked
 * out and its pilot pops out in a bubble, like the formation's.
 *
 * Wired into `stepFlight` by one call; the rest of the flight doesn't know about cones.
 */

/** A searchlight saucer: hits taken and, once knocked out, when and where. */
export interface Searchlight {
  hits: number;
  out: { t: number; at: Vec } | null;
  /** How far into its sweep, in seconds: it holds still while its meter's up or its beam is on. */
  sweep: number;
  /** Its "?" meter, 0..1. */
  alert: number;
  /** When (`t`) it last fired its tractor beam; null if it hasn't. */
  beam: number | null;
}

export type SearchlightEvent =
  | { type: 'searchlightStruck'; searchlight: number; at: Vec }
  | { type: 'searchlightOut'; searchlight: number; at: Vec }
  | { type: 'beamed'; searchlight: number };

/** The searchlights as their wave starts: each cone its own share of the way into its sweep, so they don't look together. */
export const startSearchlights = ({ count, cone }: SearchlightPlan): Searchlight[] =>
  Array.from({ length: count }, (_, i) => ({
    hits: 0,
    out: null,
    sweep: (i * cone.every) / count,
    alert: 0,
    beam: null
  }));

/** What the searchlights need to know of the flight: which wave (as its tuning has them, #280), how far into it, where Danilo is, and the searchlights. */
interface Seen {
  wave: number;
  t: number;
  ship: Vec;
  searchlights: readonly Searchlight[];
}

/** Which way its cone looks: radians off straight down the field, toward +x. */
const lookOf = ({ cone }: SearchlightPlan, { sweep }: Searchlight) =>
  cone.sweep * Math.sin((2 * Math.PI * sweep) / cone.every);

const beaming = ({ beam }: SearchlightPlan, light: Searchlight, t: number) =>
  light.out === null && light.beam !== null && t - light.beam < beam.seconds;

/** Whether the cones look at all: not while the saucers are still flying in, nor while one's beam holds (one beam at a time). */
const looking = (plan: SearchlightPlan, lights: readonly Searchlight[], t: number) =>
  t >= plan.arrive && !lights.some((light) => beaming(plan, light, t));

/** Whether `at` is in the cone from `from`, looking `look`. */
function inCone({ cone }: SearchlightPlan, from: Vec, look: number, at: Vec) {
  const dx = at.x - from.x;
  const dy = at.y - from.y;
  return Math.hypot(dx, dy) <= cone.range && Math.abs(Math.atan2(dx, -dy) - look) <= cone.halfAngle;
}

/** Where searchlight `i` is seen: hovering while it flies; knocked out, where it sputtered out. */
export function searchlightSeenAt(plan: FlightPlan, flight: Seen, i: number): Vec {
  return flight.searchlights[i]?.out?.at ?? hoverAt(waveIn(plan, flight.wave).searchlight, i, flight.t);
}

/**
 * Searchlight `i`'s cone as it's seen: where from, which way, how far and
 * wide, how full its meter, and whether it's looking (a cone that can't see
 * Danilo shows it). None once it's knocked out.
 */
export function coneSeenAt(plan: FlightPlan, flight: Seen, i: number) {
  const light = flight.searchlights[i];
  if (!light || light.out) return null;
  const { searchlight } = waveIn(plan, flight.wave);
  const { range, halfAngle } = searchlight.cone;
  return {
    from: searchlightSeenAt(plan, flight, i),
    look: lookOf(searchlight, light),
    range,
    halfAngle,
    alert: light.alert,
    looking: looking(searchlight, flight.searchlights, flight.t)
  };
}

/** Searchlight `i`'s tractor beam, from it down to Danilo, while it holds; null otherwise. */
export function beamSeenAt(plan: FlightPlan, flight: Seen, i: number): { from: Vec; to: Vec } | null {
  const light = flight.searchlights[i];
  if (!light || !beaming(waveIn(plan, flight.wave).searchlight, light, flight.t)) return null;
  return { from: searchlightSeenAt(plan, flight, i), to: flight.ship };
}

/** What a frame of the flight lends the searchlights: the clock, Danilo, his shots, and where bubbles and events go. */
export interface SearchlightFrame {
  t: number;
  dt: number;
  ship: Vec;
  /** The first of Danilo's shots that reached `at` this frame, spent: how hard it landed; 0 if none did. */
  spendShotOn(at: Vec, radius: number): number;
  bubbles: { push(bubble: { from: Vec; t: number }): unknown };
  events: { push(event: SearchlightEvent): unknown };
}

/**
 * One frame of the searchlights: a shot that reaches one strikes it (struck
 * enough, it's knocked out and its pilot bubbles off); a beam that's on pulls
 * Danilo up the field; otherwise each cone looks for him, filling or draining
 * its meter, and a full one fires the beam, one beam at a time. `beamed`:
 * how many fired, each a hit.
 */
export function stepSearchlights(
  { searchlight: plan, ship: { band } }: FlightPlan,
  lights: readonly Searchlight[],
  { t, dt, spendShotOn, bubbles, events, ...frame }: SearchlightFrame
): { searchlights: Searchlight[]; ship: Vec; beamed: number } {
  let ship = frame.ship;
  let beamed = 0;
  // One beam at a time: while one holds, the other meters don't fill (never two hits at once).
  let looks = looking(plan, lights, t);
  const strike = (light: Searchlight, i: number, at: Vec, damage: number): Searchlight => {
    const hits = light.hits + damage;
    if (hits < plan.toughness - 1e-9) {
      events.push({ type: 'searchlightStruck', searchlight: i, at });
      return { ...light, hits };
    }
    events.push({ type: 'searchlightOut', searchlight: i, at });
    bubbles.push({ from: at, t });
    return { ...light, hits, alert: 0, out: { t, at } };
  };
  const searchlights = lights.map((light, i): Searchlight => {
    if (light.out) return light;
    const at = hoverAt(plan, i, t);
    const damage = spendShotOn(at, plan.radius);
    if (damage > 0) return strike(light, i, at, damage);
    if (beaming(plan, light, t)) {
      ship = { x: ship.x, y: Math.min(band.y1, ship.y + (plan.beam.pull / plan.beam.seconds) * dt) };
      return light;
    }
    const seen = looks && inCone(plan, at, lookOf(plan, light), ship);
    const alert = seen ? light.alert + dt / plan.meter.fills : Math.max(0, light.alert - dt / plan.meter.empties);
    if (alert >= 1 - 1e-9) {
      beamed += 1;
      looks = false;
      events.push({ type: 'beamed', searchlight: i });
      return { ...light, alert: 0, beam: t };
    }
    return { ...light, alert, sweep: alert > 0 ? light.sweep : (light.sweep + dt) % plan.cone.every };
  });
  return { searchlights, ship, beamed };
}
