import { describe, expect, it } from 'vitest';
import { hurtLevel } from '../shootBack';
import {
  droneSeenAt,
  saucerSeenAt,
  SHIP_SKIPPED,
  startFlight,
  stepFlight,
  type Flight,
  type FlightEvent,
  type FlightInput,
  tryAgain
} from './flight';
import { FLIGHT_HOME, type FlightPlan, type PowerUpKind, type Vec } from './flightPlan';
import { holdFire } from './patterns';
import { buddySeenAt, POWER_UP_KINDS, powerUpSeenAt, startPowerUps, stepPowerUps, type PowerUpFrame } from './powerUps';
import { launch, type Projectile } from './projectiles';
import { searchlightSeenAt } from './searchlight';
import { firstWave } from './stages';

const DT = 1 / 60;
const STILL: FlightInput = { keys: { x: 0, y: 0 }, drag: { x: 0, y: 0 }, fire: false, auto: true };
const P = FLIGHT_HOME.powerUps;
const FORMATION = firstWave(FLIGHT_HOME, 'formation');

/** Nothing shoots back and no cone can see: Danilo is never hit. */
const QUIET: FlightPlan = (() => {
  const plan = holdFire(FLIGHT_HOME);
  return { ...plan, searchlight: { ...plan.searchlight, cone: { ...plan.searchlight.cone, range: 0 } } };
})();
/** And nothing drops by chance: only the drops a test puts down. */
const CALM: FlightPlan = { ...QUIET, powerUps: { ...P, chance: { drone: 0, saucer: 0, searchlight: 0 } } };
/** Every ship that goes drops one (spacing allowing). */
const SURE: FlightPlan = { ...QUIET, powerUps: { ...P, chance: { drone: 1, saucer: 1, searchlight: 1 } } };

function fly(flight: Flight, seconds: number, plan = CALM, input = STILL) {
  let now = flight;
  const events: FlightEvent[] = [];
  for (let t = 0; t < seconds - 1e-9; t += DT) {
    const step = stepFlight(plan, now, input, DT);
    now = step.flight;
    events.push(...step.events);
  }
  return { flight: now, events };
}
const count = (events: FlightEvent[], type: FlightEvent['type']) => events.filter((e) => e.type === type).length;

/** `flight` with a `kind` drop just let go at `at`. */
const withDrop = (flight: Flight, kind: PowerUpKind, at: Vec, age = 0): Flight => ({
  ...flight,
  powerUps: { ...flight.powerUps, drops: [...flight.powerUps.drops, { kind, from: at, age }] }
});
/** `flight` with `kind` on, `seconds` of it left. */
const boosted = (flight: Flight, kind: PowerUpKind, seconds: number = P[kind].seconds): Flight => ({
  ...flight,
  powerUps: { ...flight.powerUps, left: { ...flight.powerUps.left, [kind]: seconds } }
});

/** A frame of the flight as the power-ups see it: Danilo at the bottom, no shots about, `events` so far. */
const frame = (events: FlightEvent[], ship: Vec = { x: 0, y: 2 }): PowerUpFrame => ({
  dt: DT,
  ship,
  incoming: [],
  events
});
const popped = (at: Vec): FlightEvent => ({ type: 'popped', drone: 0, at });

/**
 * A player's dodge: a shot coming down that would reach him within a second,
 * he steps away from (back toward the middle near an edge); null if nothing's coming.
 */
function dodge({ incoming, ship }: Flight): number | null {
  const threat = incoming.find((p) => {
    if (p.vy >= 0) return false;
    const soon = (p.y - ship.y) / -p.vy;
    return soon > -0.1 && soon < 0.9 && Math.abs(p.x + p.vx * Math.max(0, soon) - ship.x) < 1.3;
  });
  if (!threat) return null;
  const away = Math.sign(ship.x - threat.x) || 1;
  return Math.abs(ship.x + away * 2) > 7 ? -away : away;
}

describe('dropping', () => {
  it('a popped drone, a knocked-out saucer or searchlight drops one where it went', () => {
    for (const event of [
      popped({ x: 1, y: 15 }),
      { type: 'knockedOut', saucer: 3, at: { x: 1, y: 15 } } as const,
      { type: 'searchlightOut', searchlight: 1, at: { x: 1, y: 15 } } as const
    ]) {
      const events: FlightEvent[] = [event];
      const { powerUps } = stepPowerUps(SURE, startPowerUps(SURE.powerUps, 0), frame(events));
      expect(powerUps.drops).toEqual([{ kind: expect.any(String), from: { x: 1, y: 15 }, age: 0 }]);
      expect(events[1]).toEqual({ type: 'dropped', kind: powerUps.drops[0].kind, at: { x: 1, y: 15 } });
    }
  });

  it('nothing drops at a chance of 0, nor from anything else that happens', () => {
    const none = stepPowerUps(CALM, startPowerUps(CALM.powerUps, 0), frame([popped({ x: 1, y: 15 })]));
    expect(none.powerUps.drops).toEqual([]);
    const other = stepPowerUps(
      SURE,
      startPowerUps(SURE.powerUps, 0),
      frame([{ type: 'struck', saucer: 0, at: { x: 1, y: 15 } }])
    );
    expect(other.powerUps.drops).toEqual([]);
  });

  it('comes one at a time: none until the last is `spacing` seconds old', () => {
    let powerUps = stepPowerUps(SURE, startPowerUps(SURE.powerUps, 0), frame([popped({ x: 0, y: 15 })])).powerUps;
    const two = stepPowerUps(SURE, powerUps, frame([popped({ x: 1, y: 15 }), popped({ x: 2, y: 15 })]));
    expect(two.powerUps.drops).toHaveLength(1);
    powerUps = { ...powerUps, drops: [{ ...powerUps.drops[0], age: P.spacing }] };
    expect(stepPowerUps(SURE, powerUps, frame([popped({ x: 1, y: 15 })])).powerUps.drops).toHaveLength(2);
  });

  it('every four drops are the four power-ups (a shuffled bag)', () => {
    let powerUps = startPowerUps(SURE.powerUps, 0);
    const kinds: PowerUpKind[] = [];
    for (let i = 0; i < 8; i++) {
      // The last drop long gone: the next may come.
      powerUps = stepPowerUps(SURE, { ...powerUps, drops: [] }, frame([popped({ x: 0, y: 15 })])).powerUps;
      kinds.push(powerUps.drops[0].kind);
    }
    expect([...kinds.slice(0, 4)].sort()).toEqual([...POWER_UP_KINDS].sort());
    expect([...kinds.slice(4)].sort()).toEqual([...POWER_UP_KINDS].sort());
  });

  it('is seeded: the same seed drops the same, another seed may not', () => {
    const run = (seed: number) => {
      const plan: FlightPlan = { ...FLIGHT_HOME, powerUps: { ...P, seed } };
      let powerUps = startPowerUps(plan.powerUps, 0);
      const kinds: (PowerUpKind | null)[] = [];
      for (let i = 0; i < 24; i++) {
        powerUps = stepPowerUps(plan, { ...powerUps, drops: [] }, frame([popped({ x: 0, y: 15 })])).powerUps;
        kinds.push(powerUps.drops[0]?.kind ?? null);
      }
      return kinds;
    };
    expect(run(P.seed)).toEqual(run(P.seed));
    expect(run(P.seed)).not.toEqual(run(P.seed + 1));
  });

  it('a knocked-out ship in the flight drops where it went', () => {
    // Under the front-middle saucer, every ship dropping one.
    const start: Flight = { ...startFlight(SHIP_SKIPPED, SURE, FORMATION), ship: { x: 0, y: 2 } };
    let now = start;
    const events: FlightEvent[] = [];
    for (let t = 0; t < 20 && !events.some((e) => e.type === 'knockedOut'); t += DT) {
      const step = stepFlight(SURE, now, STILL, DT);
      now = step.flight;
      events.push(...step.events);
    }
    const out = events.find((e) => e.type === 'knockedOut');
    const dropped = events.find((e) => e.type === 'dropped');
    expect(out && 'at' in out && dropped && 'at' in dropped && dropped.at).toEqual(out && 'at' in out && out.at);
    expect(now.powerUps.drops).toHaveLength(1);
  });

  /** Under a power-up drifting down near him, else under the nearest ship still flying. */
  const aimFor = (plan: FlightPlan, now: Flight) => {
    const drop = now.powerUps.drops.map((d) => powerUpSeenAt(plan, d)).find(({ y }) => y < 9 && y > now.ship.y);
    if (drop) return drop;
    const flying = [
      ...now.drones.flatMap((p, i) => (p === null ? [droneSeenAt(plan, now, i)] : [])),
      ...now.saucers.flatMap(({ out }, s) => (out ? [] : [saucerSeenAt(plan, now, s)])),
      ...now.searchlights.flatMap(({ out }, i) => (out ? [] : [searchlightSeenAt(plan, now, i)]))
    ].filter((at): at is Vec => !!at && Math.abs(at.x) < 7.5);
    return flying.reduce<Vec | null>(
      (best, at) => (!best || Math.abs(at.x - now.ship.x) < Math.abs(best.x - now.ship.x) ? at : best),
      null
    );
  };

  it('a seeded run of the real flight, shot at and downed now and then, drops all four, and they can be picked up', () => {
    const plan = FLIGHT_HOME;
    const dropped = new Set<PowerUpKind>();
    const picked = new Set<PowerUpKind>();
    let now = startFlight(SHIP_SKIPPED, plan);
    for (let t = 0; t < 600 && now.phase !== 'cleared'; t += DT) {
      if (now.phase === 'downed') now = tryAgain(now, plan);
      const target = aimFor(plan, now);
      const way = dodge(now) ?? (target ? Math.sign(Math.round((target.x - now.ship.x) * 4)) : 0);
      const step = stepFlight(plan, now, { ...STILL, keys: { x: way, y: 0 } }, DT);
      now = step.flight;
      for (const event of step.events) {
        if (event.type === 'dropped') dropped.add(event.kind);
        if (event.type === 'pickedUp') picked.add(event.kind);
      }
    }
    expect(now.phase).toBe('cleared');
    expect([...dropped].sort()).toEqual([...POWER_UP_KINDS].sort());
    expect(picked.size).toBeGreaterThan(0);
  });
});

describe('drifting down', () => {
  it('drifts straight down the field at `fall`, from where it was let go', () => {
    const start = withDrop(startFlight(SHIP_SKIPPED, CALM), 'coffee', { x: 3, y: 15 });
    const { flight } = fly(start, 1);
    expect(powerUpSeenAt(CALM, flight.powerUps.drops[0])).toEqual({ x: 3, y: expect.closeTo(15 - P.fall, 5) });
  });

  it('is gone once past Danilo’s end, untouched', () => {
    // Far off to the side of the ship.
    const start = withDrop(startFlight(SHIP_SKIPPED, CALM), 'coffee', { x: 6, y: 5 });
    const seconds = (5 - P.gone) / P.fall;
    expect(fly(start, seconds - 0.1).flight.powerUps.drops).toHaveLength(1);
    expect(fly(start, seconds + 0.1).flight.powerUps.drops).toHaveLength(0);
  });

  it('carries on into the next wave', () => {
    const last: Flight = {
      ...startFlight(SHIP_SKIPPED, CALM),
      drones: FLIGHT_HOME.sweep.count ? Array.from({ length: FLIGHT_HOME.sweep.count }, () => 0) : []
    };
    const next = stepFlight(CALM, withDrop(last, 'wide', { x: 3, y: 15 }), STILL, DT).flight;
    expect(next.wave).toBe(1);
    expect(next.powerUps.drops).toHaveLength(1);
  });
});

describe('picking one up', () => {
  const ship = FLIGHT_HOME.ship.start;
  const reach = FLIGHT_HOME.ship.radius + P.radius;

  it('touching the ship picks it up: it’s gone, and its effect starts in full', () => {
    for (const kind of POWER_UP_KINDS) {
      const step = stepFlight(CALM, withDrop(startFlight(SHIP_SKIPPED, CALM), kind, ship), STILL, DT);
      expect(step.events).toContainEqual({ type: 'pickedUp', kind });
      expect(step.flight.powerUps.drops).toEqual([]);
      expect(step.flight.powerUps.left[kind]).toBeCloseTo(P[kind].seconds, 5);
    }
  });

  it('only within the ship’s size plus the drop’s: that is what’s drawn', () => {
    const near = withDrop(startFlight(SHIP_SKIPPED, CALM), 'coffee', { x: ship.x + reach - 0.1, y: ship.y });
    expect(stepFlight(CALM, near, STILL, DT).flight.powerUps.left.coffee).toBeGreaterThan(0);
    const far = withDrop(startFlight(SHIP_SKIPPED, CALM), 'coffee', { x: ship.x + reach + 0.1, y: ship.y });
    expect(stepFlight(CALM, far, STILL, DT).flight.powerUps.left.coffee).toBe(0);
  });

  it('steering into a falling one picks it up, on the keys or a drag', () => {
    const start = withDrop(startFlight(SHIP_SKIPPED, CALM), 'buddy', { x: 3, y: ship.y + 1 });
    expect(fly(start, 1, CALM, { ...STILL, keys: { x: 1, y: 0 } }).flight.powerUps.left.buddy).toBeGreaterThan(0);
    const dragged = stepFlight(CALM, start, { ...STILL, drag: { x: 3, y: 0.5 } }, DT).flight;
    expect(dragged.powerUps.left.buddy).toBeGreaterThan(0);
  });

  it('another of the same tops it back up; two hull patches repair two hits', () => {
    const half = boosted(startFlight(SHIP_SKIPPED, CALM), 'wide', P.wide.seconds / 2);
    expect(stepFlight(CALM, withDrop(half, 'wide', ship), STILL, DT).flight.powerUps.left.wide).toBeCloseTo(
      P.wide.seconds,
      5
    );
    const patching = boosted(startFlight(SHIP_SKIPPED, CALM), 'patch', P.patch.seconds / 2);
    expect(stepFlight(CALM, withDrop(patching, 'patch', ship), STILL, DT).flight.powerUps.left.patch).toBeCloseTo(
      P.patch.seconds * 1.5 - DT,
      5
    );
  });
});

describe('coffee', () => {
  const fired = (flight: Flight, seconds: number) => count(fly(flight, seconds).events, 'fired');

  it('the weapon held fires `coffee.pace` times as often apart: faster', () => {
    const start = startFlight(SHIP_SKIPPED, CALM);
    expect(fired(start, 1.9)).toBe(1 + Math.floor(1.9 / FLIGHT_HOME.blaster.every));
    expect(fired(boosted(start, 'coffee'), 1.9)).toBe(
      1 + Math.floor(1.9 / (P.coffee.pace * FLIGHT_HOME.blaster.every))
    );
  });

  it('lasts `coffee.seconds`, then the blaster is back to its own pace', () => {
    const { flight } = fly(boosted(startFlight(SHIP_SKIPPED, CALM), 'coffee'), P.coffee.seconds - 0.1);
    expect(flight.powerUps.left.coffee).toBeGreaterThan(0);
    const after = fly(flight, 0.2).flight;
    expect(after.powerUps.left.coffee).toBe(0);
    expect(fired(after, 2)).toBeLessThanOrEqual(1 + Math.ceil(2 / FLIGHT_HOME.blaster.every));
  });
});

describe('the wide stun', () => {
  it('fires three shots abreast, `spread` apart', () => {
    const start = boosted(startFlight(SHIP_SKIPPED, CALM), 'wide');
    const { shots } = stepFlight(CALM, start, STILL, DT).flight;
    expect(shots.map(({ x }) => x)).toEqual([-P.wide.spread, 0, P.wide.spread].map((x) => x + start.ship.x));
    expect(new Set(shots.map(({ y }) => y)).size).toBe(1);
  });

  it('lasts `wide.seconds`, then one shot at a time again', () => {
    const { flight } = fly(boosted(startFlight(SHIP_SKIPPED, CALM), 'wide'), P.wide.seconds + DT);
    expect(flight.powerUps.left.wide).toBe(0);
    const later = fly({ ...flight, shots: [], reload: 0 }, DT).flight;
    expect(later.shots).toHaveLength(1);
  });
});

describe('the drone buddy', () => {
  /** The buddy holding still, `orbit` out to Danilo’s right. */
  const STILL_BUDDY: FlightPlan = { ...CALM, powerUps: { ...P, buddy: { ...P.buddy, every: Infinity } } };
  /** An enemy shot of `kind` hanging still at `at`. */
  const shot = (at: Vec, kind: Projectile['kind'] = 'soft') => launch(kind, at, { x: 0, y: 0 });
  const where = (list: readonly Projectile[]) => list.map(({ kind, x, y }) => ({ kind, x, y }));

  it('circles Danilo `orbit` metres out while it lasts', () => {
    const start = boosted(startFlight(SHIP_SKIPPED, CALM), 'buddy');
    const spots = [0, 0.5, 1].map((s) => {
      const { flight } = fly(start, s);
      const at = buddySeenAt(CALM, flight)!;
      expect(Math.hypot(at.x - flight.ship.x, at.y - flight.ship.y)).toBeCloseTo(P.buddy.orbit, 5);
      return at;
    });
    expect(spots[1]).not.toEqual(spots[2]);
    expect(buddySeenAt(CALM, startFlight(SHIP_SKIPPED, CALM))).toBeNull();
  });

  it('sweeps up soft and spiky shots that touch it, and Danilo isn’t hit by them', () => {
    const start = boosted(startFlight(SHIP_SKIPPED, STILL_BUDDY), 'buddy');
    const at = buddySeenAt(STILL_BUDDY, start)!;
    const away = { x: at.x + P.buddy.radius + FLIGHT_HOME.projectiles.soft.radius + 0.1, y: at.y + 3 };
    const incoming = [shot(at), shot(away), shot(at, 'spiky')];
    const step = stepFlight(STILL_BUDDY, { ...start, incoming }, STILL, DT);
    expect(where(step.flight.incoming)).toEqual(where([shot(away)]));
    expect(count(step.events, 'swept')).toBe(2);
  });

  it('only what touches it: its size plus the shot’s', () => {
    const start = boosted(startFlight(SHIP_SKIPPED, STILL_BUDDY), 'buddy');
    const at = buddySeenAt(STILL_BUDDY, start)!;
    const reach = P.buddy.radius + FLIGHT_HOME.projectiles.spiky.radius;
    const inside = { x: at.x + reach - 0.05, y: at.y };
    const outside = { x: at.x, y: at.y + reach + 0.05 };
    const incoming = [shot(inside, 'spiky'), shot(outside, 'spiky')];
    const step = stepFlight(STILL_BUDDY, { ...start, incoming }, STILL, DT);
    expect(where(step.flight.incoming)).toEqual(where([shot(outside, 'spiky')]));
  });

  it('lasts `buddy.seconds`, then it’s gone and sweeps nothing', () => {
    const { flight } = fly(boosted(startFlight(SHIP_SKIPPED, STILL_BUDDY), 'buddy'), P.buddy.seconds + DT, STILL_BUDDY);
    expect(buddySeenAt(STILL_BUDDY, flight)).toBeNull();
    const there = { x: flight.ship.x + P.buddy.orbit, y: flight.ship.y };
    expect(stepFlight(STILL_BUDDY, { ...flight, incoming: [shot(there)] }, STILL, DT).flight.incoming).toHaveLength(1);
  });
});

describe('the hull patch', () => {
  /** Two hits taken just now (the meter won't refill on its own for a while). */
  const hurt = (): Flight => ({ ...startFlight(SHIP_SKIPPED, CALM), hurt: { hits: 2, sinceHit: 0 } });

  it('repairs one hit through the hit meter, eased over `patch.seconds`: the blue fuzz fades', () => {
    const start = boosted(hurt(), 'patch');
    const half = fly(start, P.patch.seconds / 2).flight;
    expect(half.hurt.hits).toBeCloseTo(1.5, 1);
    const done = fly(start, P.patch.seconds + 0.1).flight;
    expect(done.hurt.hits).toBeCloseTo(1, 5);
    expect(done.powerUps.left.patch).toBe(0);
    expect(hurtLevel(done.hurt)).toBeLessThan(hurtLevel(start.hurt));
    // No more than one hit: the rest is the meter's own refill, later.
    expect(fly(done, 0.5).flight.hurt.hits).toBeCloseTo(1, 5);
  });

  it('never below no hits at all', () => {
    const fine = boosted({ ...startFlight(SHIP_SKIPPED, CALM), hurt: { hits: 0.2, sinceHit: 0 } }, 'patch');
    expect(fly(fine, P.patch.seconds).flight.hurt.hits).toBe(0);
  });
});

describe('the field holds only so much', () => {
  it('room for every drop on the field at once: one per `spacing` while one falls from the far end to past Danilo’s', () => {
    const { field, sweep, formation, searchlight, projectiles } = FLIGHT_HOME;
    // The highest a ship can be when a shot reaches it.
    const top = field.depth + Math.max(sweep.radius, formation.radius, searchlight.radius) + projectiles.stroke.radius;
    const falling = (top - P.gone) / P.fall;
    expect(FLIGHT_HOME.most.drops).toBeGreaterThanOrEqual(Math.floor(falling / P.spacing) + 1);
  });

  it('room for every shot in the air with coffee and the wide stun on together', () => {
    const { field, blaster, projectiles } = FLIGHT_HOME;
    const flying = field.depth / blaster.speed;
    expect(projectiles.stroke.most).toBeGreaterThanOrEqual(
      3 * (Math.floor(flying / (P.coffee.pace * blaster.every)) + 1)
    );
  });

  it('never more drops than that, whatever goes', () => {
    const full = startPowerUps(SURE.powerUps, 0);
    const old = Array.from({ length: FLIGHT_HOME.most.drops }, () => ({
      kind: 'coffee' as const,
      from: { x: 5, y: 15 },
      age: P.spacing
    }));
    const step = stepPowerUps(SURE, { ...full, drops: old }, frame([popped({ x: 0, y: 15 })]));
    expect(step.powerUps.drops).toHaveLength(FLIGHT_HOME.most.drops);
  });
});
