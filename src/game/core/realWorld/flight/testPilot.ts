import { bossSeenAt, launchAt } from './boss';
import {
  droneSeenAt,
  nextStage,
  saucerSeenAt,
  SHIP_SKIPPED,
  startFlight,
  stepFlight,
  tryAgain,
  type Flight,
  type FlightEvent,
  type FlightInput
} from './flight';
import type { FlightPlan, Vec } from './flightPlan';
import { beamsSeen, emitterAt, isDark } from './mothership';
import { powerUpSeenAt } from './powerUps';
import { searchlightSeenAt } from './searchlight';
import { chunksSeen } from './space';
import { waveIn } from './stages';

/**
 * A scripted pilot for headless runs of the whole flight (tests only): it
 * steers under the lowest drop near him, else under the nearest enemy over
 * the field, sidestepping a shot about to land; the blaster fires by itself.
 */

export const DT = 1 / 60;
export const STILL: FlightInput = { keys: { x: 0, y: 0 }, drag: { x: 0, y: 0 }, fire: false, auto: true };

/** Which way to sidestep a shot about to land on him, or a wreck chunk drifting down onto him (#275); null if none is. */
function dodge(plan: FlightPlan, now: Flight): number | null {
  const { incoming, ship } = now;
  const shot = incoming.find((p) => {
    if (p.vy >= 0) return false;
    const soon = (p.y - ship.y) / -p.vy;
    return soon > -0.1 && soon < 0.9 && Math.abs(p.x + p.vx * Math.max(0, soon) - ship.x) < 1.3;
  });
  const chunk = chunksSeen(plan, now).find(
    ({ at, radius }) => at.y > ship.y - radius && at.y - ship.y < radius + 3 && Math.abs(at.x - ship.x) < radius + 1.3
  );
  const threat = shot ?? chunk?.at;
  if (!threat) return null;
  const away = Math.sign(ship.x - threat.x) || 1;
  return Math.abs(ship.x + away * 2) > 7 ? -away : away;
}

/**
 * The mothership's beams (#243) about to reach him, showing or on: which way
 * to the middle of the nearest lane between them (or a beam and the field's
 * edge) wide enough to sit in; null if none is near him.
 */
function dodgeBeams(plan: FlightPlan, now: Flight): number | null {
  const { ship } = now;
  const xs = beamsSeen(plan, now)
    .map(({ from, to }) => from.x + ((to.x - from.x) * (from.y - ship.y)) / (from.y - to.y))
    .sort((a, b) => a - b);
  if (!xs.some((x) => Math.abs(x - ship.x) < 1.5)) return null;
  const { x0, x1 } = plan.ship.band;
  const edges = [x0 - 0.6, ...xs, x1 + 0.6];
  let best: number | null = null;
  for (let k = 0; k + 1 < edges.length; k++) {
    if (edges[k + 1] - edges[k] < 2.4) continue;
    const middle = Math.max(x0, Math.min(x1, (edges[k] + edges[k + 1]) / 2));
    if (best === null || Math.abs(middle - ship.x) < Math.abs(best - ship.x)) best = middle;
  }
  return best === null || Math.abs(best - ship.x) < 0.2 ? 0 : Math.sign(best - ship.x);
}

/** Everything still flying over the field, where it is. */
function targets(plan: FlightPlan, now: Flight): Vec[] {
  const live = waveIn(plan, now.wave);
  const boss = now.boss && !now.boss.out ? now.boss : null;
  const mothership = now.mothership && !now.mothership.out ? now.mothership : null;
  return [
    // The mothership (#243): its lit emitters, and its small wave's ships.
    ...(mothership?.emitters ?? []).flatMap((_, i) =>
      isDark(plan, mothership!, i) ? [] : [emitterAt(plan, i, now.t)]
    ),
    ...(mothership?.launched ?? []).map((launch) => launchAt(plan, plan.mothership, launch, now.t)),
    ...now.drones.flatMap((p, i) => (p === null ? [droneSeenAt(plan, now, i)] : [])),
    ...now.saucers.flatMap(({ out }, s) => (out ? [] : [saucerSeenAt(plan, now, s)])),
    ...now.searchlights.flatMap(({ out }, i) => (out ? [] : [searchlightSeenAt(plan, now, i)])),
    ...(boss ? [bossSeenAt(plan, now)] : []),
    ...(boss?.launched ?? []).map((launch) => launchAt(live, live.bosses[boss!.name], launch, now.t))
  ].filter((at): at is Vec => !!at && Math.abs(at.x) < 7.5);
}

/** Under a power-up or weapon drifting down near him, else under the nearest ship still flying. */
function aimFor(plan: FlightPlan, now: Flight): Vec | null {
  const drops = [...now.powerUps.drops, ...now.arsenal.drops];
  const drop = drops.map((d) => powerUpSeenAt(plan, d)).find(({ y }) => y < 9 && y > now.ship.y);
  if (drop) return drop;
  return targets(plan, now).reduce<Vec | null>(
    (best, at) => (!best || Math.abs(at.x - now.ship.x) < Math.abs(best.x - now.ship.x) ? at : best),
    null
  );
}

/** The pilot's controls this frame; `lean` metres off under his target (a Try again flies it a little differently). */
function pilot(plan: FlightPlan, now: Flight, lean = 0): FlightInput {
  const target = aimFor(plan, now);
  const way =
    dodgeBeams(plan, now) ??
    dodge(plan, now) ??
    (target ? Math.sign(Math.round((target.x + lean - now.ship.x) * 4)) : 0);
  return { ...STILL, keys: { x: way, y: 0 } };
}

/** How far off under his target the pilot flies, Try again by Try again. */
const LEANS = [0, 0.3, -0.3, 0.6, -0.6];

/** What a scripted run saw: each frame's events, the stage each results card was for, how long it took, Try agains. */
export interface Run {
  flight: Flight;
  events: FlightEvent[];
  /** Seconds flown (not counting the cards). */
  seconds: number;
  downs: number;
}

/**
 * Fly the run from `start` (the first wave) until it's cleared or `most`
 * seconds have gone: downed, Try again (the gentler fire, as a struggling
 * player would take it, and leaning a little differently); a results card, fly on. `watch` sees
 * each frame's flight and events.
 */
export function flyRun(
  plan: FlightPlan,
  { start = startFlight(SHIP_SKIPPED, plan), most = 1500, watch = (_flight: Flight, _events: FlightEvent[]) => {} } = {}
): Run {
  let now = start;
  const events: FlightEvent[] = [];
  let seconds = 0;
  let downs = 0;
  while (seconds < most && now.phase !== 'cleared') {
    if (now.phase === 'downed') {
      downs += 1;
      now = tryAgain(now, plan, true);
    }
    if (now.phase === 'results') now = nextStage(now, plan);
    const step = stepFlight(plan, now, pilot(plan, now, LEANS[downs % LEANS.length]), DT);
    now = step.flight;
    events.push(...step.events);
    watch(now, step.events);
    seconds += DT;
  }
  return { flight: now, events, seconds, downs };
}
