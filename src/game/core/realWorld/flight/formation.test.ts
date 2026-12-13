import { describe, expect, it } from 'vitest';
import {
  bubbleSeenAt,
  podSeenAt,
  saucerSeenAt,
  SHIP_SKIPPED,
  startFlight,
  stepFlight,
  tryAgain,
  type Flight,
  type FlightEvent,
  type FlightInput
} from './flight';
import { FLIGHT_HOME, slotAt, type EnemyShot, type FlightPlan } from './flightPlan';
import { holdFire } from './patterns';
import { launch } from './projectiles';
import { firstWave, runOf } from './stages';

const DT = 1 / 60;
const STILL: FlightInput = { keys: { x: 0, y: 0 }, drag: { x: 0, y: 0 }, fire: false, auto: true };
const FORMATION = firstWave(FLIGHT_HOME, 'formation');
const FLED = { ...SHIP_SKIPPED, crewFled: true };

/** Nothing shoots back: the sweep's drones and the formation's saucers hold their fire. */
const QUIET: FlightPlan = holdFire(FLIGHT_HOME);
/** One of Danilo's shots at (`x`, `y`), flying up the field. */
const shotAt = (x: number, y: number) => launch('stroke', { x, y }, { x: 0, y: FLIGHT_HOME.blaster.speed });
/** An enemy shot of `kind` at (`x`, `y`), drifting down. */
const incomingAt = (kind: EnemyShot, x: number, y: number) => launch(kind, { x, y }, { x: 0, y: -1 });
/** And Danilo's blaster never fires: nothing gets hit. */
const HELD_FIRE: FlightPlan = { ...QUIET, blaster: { ...QUIET.blaster, every: Infinity } };

function fly(
  flight: Flight,
  seconds: number,
  {
    plan = FLIGHT_HOME,
    input = STILL,
    until
  }: { plan?: FlightPlan; input?: FlightInput; until?: (f: Flight) => boolean } = {}
) {
  let now = flight;
  const events: FlightEvent[] = [];
  for (let t = 0; t < seconds - 1e-9 && !until?.(now); t += DT) {
    const step = stepFlight(plan, now, input, DT);
    now = step.flight;
    events.push(...step.events);
  }
  return { flight: now, events };
}

const formation = (outcome = SHIP_SKIPPED, plan = FLIGHT_HOME) => startFlight(outcome, plan, FORMATION);
/** The saucers not in their place in the grid. */
const outOfPlace = (plan: FlightPlan, flight: Flight) =>
  flight.saucers
    .map((_, s) => s)
    .filter((s) => {
      const at = saucerSeenAt(plan, flight, s);
      const slot = slotAt(plan.formation, s, flight.t);
      return flight.saucers[s].out === null && Math.hypot(at.x - slot.x, at.y - slot.y) > 1e-6;
    });

describe('the waves', () => {
  it('stage 1 runs the drone sweep, then the formation; stage 2 opens on another sweep, then the searchlights', () => {
    expect(
      runOf(FLIGHT_HOME)
        .map(({ kind }) => kind)
        .slice(0, 4)
    ).toEqual(['droneSweep', 'formation', 'droneSweep', 'searchlight']);
    const start = startFlight();
    expect(start.wave).toBe(0);
    expect(start.drones).toHaveLength(FLIGHT_HOME.sweep.count);
    expect(start.saucers).toHaveLength(0);

    const sweep = fly(start, 240, { plan: QUIET, until: (f) => f.wave !== 0 });
    expect(sweep.flight.wave).toBe(FORMATION);
    expect(sweep.flight.phase).toBe('flying');
    expect(sweep.flight.t).toBeLessThan(0.1);
    expect(sweep.flight.drones).toHaveLength(0);
    expect(sweep.flight.saucers).toHaveLength(FLIGHT_HOME.formation.columns * FLIGHT_HOME.formation.rows);
    expect(sweep.events).toContainEqual({ type: 'wave', wave: FORMATION });

    // The formation is stage 1's set-piece: its results card comes next.
    const all = fly(sweep.flight, 400, { plan: QUIET, until: (f) => f.phase !== 'flying' });
    expect(all.flight.phase).toBe('results');
    expect(all.flight.saucers.every(({ out }) => out)).toBe(true);
  });

  it('downed in the formation, Try again starts the formation over, not the sweep', () => {
    const downed: Flight = { ...formation(FLED), t: 9, phase: 'downed' };
    const again = tryAgain(downed);
    expect(again).toEqual(formation(FLED));
    expect(again.wave).toBe(FORMATION);
  });
});

describe('the formation', () => {
  it('comes in from the far end, then sits in a tidy grid, swaying', () => {
    const { formation: plan } = FLIGHT_HOME;
    expect(slotAt(plan, 0, 0).y).toBeGreaterThan(FLIGHT_HOME.field.depth);
    const sat = slotAt(plan, 0, plan.arrive);
    expect(sat.y).toBeCloseTo(plan.front);
    // Row by row, column by column, evenly spaced.
    const next = slotAt(plan, 1, plan.arrive);
    const behind = slotAt(plan, plan.columns, plan.arrive);
    expect(next.x - sat.x).toBeCloseTo(plan.gap.x);
    expect(behind.y - sat.y).toBeCloseTo(plan.gap.y);
    // It sways.
    expect(slotAt(plan, 0, plan.arrive + plan.sway.every / 4).x).not.toBeCloseTo(sat.x);
  });

  it('breaks off one ship at a time to dive at Danilo, slow, and back to its place', () => {
    let flight: Flight = { ...formation(SHIP_SKIPPED, HELD_FIRE), ship: { x: 4, y: 2 } };
    const divers = new Set<number>();
    let lowest = Infinity;
    for (let t = 0; t < 30; t += DT) {
      flight = stepFlight(HELD_FIRE, flight, STILL, DT).flight;
      const away = outOfPlace(HELD_FIRE, flight);
      expect(away.length).toBeLessThanOrEqual(1);
      for (const s of away) {
        divers.add(s);
        lowest = Math.min(lowest, saucerSeenAt(HELD_FIRE, flight, s).y);
      }
    }
    expect(divers.size).toBeGreaterThanOrEqual(3);
    // Down to just above Danilo's band, never into it.
    expect(lowest).toBeCloseTo(FLIGHT_HOME.formation.dive.low, 1);
    expect(lowest).toBeGreaterThan(FLIGHT_HOME.ship.band.y1);
  });

  it('the one that dives is a front ship, the columns taking turns, and it swoops over where Danilo is', () => {
    const { columns } = FLIGHT_HOME.formation;
    let flight: Flight = { ...formation(SHIP_SKIPPED, HELD_FIRE), ship: { x: 6, y: 2 } };
    const divers: number[] = [];
    for (let t = 0; t < 60; t += DT) {
      const before = flight.dive;
      flight = stepFlight(HELD_FIRE, flight, STILL, DT).flight;
      if (flight.dive && flight.dive !== before) {
        divers.push(flight.dive.saucer);
        expect(flight.dive.x).toBe(6);
      }
    }
    expect(divers.length).toBeGreaterThanOrEqual(columns);
    // Front ships, and every column has its turn.
    expect(divers.every((s) => s < columns)).toBe(true);
    expect(new Set(divers.slice(0, columns)).size).toBe(columns);
  });

  it('a column with its front ship knocked out sends the next one in it', () => {
    const start = formation(SHIP_SKIPPED, HELD_FIRE);
    const { columns } = FLIGHT_HOME.formation;
    const flight: Flight = {
      ...start,
      saucers: start.saucers.map((saucer, s) => (s === 0 ? { hits: 3, out: { t: 0, at: { x: 0, y: 30 } } } : saucer))
    };
    const dived = fly(flight, 20, { plan: HELD_FIRE, until: (f) => f.dive !== null }).flight;
    expect(dived.dive?.saucer).toBe(columns);
  });

  it('enough hits knock a saucer out, and its pilot pops out in one bubble', () => {
    const { toughness } = FLIGHT_HOME.formation;
    const flight = fly(formation(SHIP_SKIPPED, QUIET), 30, {
      plan: QUIET,
      until: (f) => f.saucers.some(({ out }) => out !== null)
    });
    const struck = flight.events.filter((event) => event.type === 'struck');
    const out = flight.events.filter((event) => event.type === 'knockedOut');
    expect(out).toHaveLength(1);
    if (out[0].type !== 'knockedOut') return;
    const s = out[0].saucer;
    expect(struck.filter((event) => event.type === 'struck' && event.saucer === s)).toHaveLength(toughness - 1);
    expect(flight.flight.saucers[s]).toMatchObject({ hits: toughness, out: { t: flight.flight.t } });
    expect(flight.flight.bubbles).toHaveLength(1);
    expect(flight.flight.bubbles[0].from).toEqual(out[0].at);
    // Knocked out, it's seen where it sputtered out.
    expect(saucerSeenAt(QUIET, flight.flight, s)).toEqual(out[0].at);
  });

  it('a hit or two only sputters it: it flies on', () => {
    const flight = fly(formation(SHIP_SKIPPED, QUIET), 30, {
      plan: QUIET,
      until: (f) => f.saucers.some(({ hits }) => hits > 0)
    }).flight;
    const s = flight.saucers.findIndex(({ hits }) => hits > 0);
    expect(flight.saucers[s]).toEqual({ hits: 1, out: null });
  });

  it('a knocked-out saucer takes no more shots, fires no more, never dives', () => {
    const allOut = formation(SHIP_SKIPPED, FLIGHT_HOME);
    const flight: Flight = {
      ...allOut,
      saucers: allOut.saucers.map((saucer, s) => (s === 0 ? saucer : { hits: 3, out: { t: 0, at: { x: 0, y: 30 } } }))
    };
    const { events, flight: after } = fly({ ...flight, ship: { x: 7, y: 2 } }, 6, { plan: FLIGHT_HOME });
    expect(events.some((event) => event.type === 'struck' && event.saucer !== 0)).toBe(false);
    expect(after.dive === null || after.dive.saucer === 0).toBe(true);
  });
});

describe('escape bubbles', () => {
  const released = (plan = QUIET) =>
    fly(formation(SHIP_SKIPPED, plan), 30, { plan, until: (f) => f.bubbles.length > 0 }).flight;

  it('drift off, outward and up the field, and are gone past its edge', () => {
    const flight = released();
    const [bubble] = flight.bubbles;
    const later = { ...flight, t: flight.t + 2 };
    const from = bubbleSeenAt(QUIET, flight, bubble);
    const to = bubbleSeenAt(QUIET, later, bubble);
    expect(to.y).toBeGreaterThan(from.y);
    expect(Math.abs(to.x)).toBeGreaterThan(Math.abs(from.x));
    const gone = fly(flight, 20, { plan: HELD_FIRE, until: (f) => f.bubbles.length === 0 }).flight;
    expect(gone.bubbles).toHaveLength(0);
  });

  it('wander on their own: two let go together never drift in step (#277)', () => {
    const flight = released();
    const a = { from: { x: 2, y: 12 }, t: flight.t };
    const b = { from: { x: 4.4, y: 12 }, t: flight.t };
    const gaps = [0.5, 1, 1.5, 2, 2.5, 3].map((dt) => {
      const later = { ...flight, t: flight.t + dt };
      const [p, q] = [bubbleSeenAt(QUIET, later, a), bubbleSeenAt(QUIET, later, b)];
      return { x: q.x - p.x, y: q.y - p.y };
    });
    // Saucers in formation keep their spacing; pilots in bubbles don't.
    const spread = (values: number[]) => Math.max(...values) - Math.min(...values);
    expect(spread(gaps.map(({ x }) => x)) + spread(gaps.map(({ y }) => y))).toBeGreaterThan(0.3);
    // Each starts where its saucer was.
    expect(bubbleSeenAt(QUIET, flight, a)).toEqual(a.from);
  });

  it('are smaller than the saucers they came out of', () => {
    expect(FLIGHT_HOME.bubble.radius).toBeLessThan(FLIGHT_HOME.formation.radius / 2);
  });

  it('a struck saucer chips; a knocked-out one bursts, holds the action still and scores', () => {
    const { events, flight } = fly(formation(SHIP_SKIPPED, QUIET), 30, {
      plan: QUIET,
      until: (f) => f.saucers.some(({ out }) => out !== null)
    });
    const chips = events.filter((event) => event.type === 'debris' && event.impact === 'chip');
    expect(chips).toHaveLength(FLIGHT_HOME.formation.toughness - 1);
    expect(events).toContainEqual(expect.objectContaining({ type: 'debris', enemy: 'saucer', impact: 'burst' }));
    expect(events).toContainEqual({ type: 'hitStop', seconds: FLIGHT_HOME.knockOut.hitStop.saucer });
    expect(flight.score).toBe(FLIGHT_HOME.knockOut.points.saucer);
  });

  it('shots pass through bubbles', () => {
    const flight = released();
    const at = bubbleSeenAt(QUIET, flight, flight.bubbles[0]);
    const onIt: Flight = { ...flight, shots: [shotAt(at.x, at.y - 0.1)] };
    const after = stepFlight(HELD_FIRE, onIt, STILL, DT).flight;
    expect(after.shots).toHaveLength(1);
    expect(after.bubbles).toHaveLength(1);
  });
});

describe('two kinds of shot', () => {
  /** Nothing fires: not even the blaster's first shot. */
  const quietFlight = { ...formation(SHIP_SKIPPED, HELD_FIRE), t: 1, reload: Infinity };

  it('the blaster stuns a soft one out of the air: both are gone', () => {
    const flight: Flight = { ...quietFlight, shots: [shotAt(3, 8)], incoming: [incomingAt('soft', 3, 8.2)] };
    const { flight: after, events } = stepFlight(HELD_FIRE, flight, STILL, DT);
    expect(after.incoming).toHaveLength(0);
    expect(after.shots).toHaveLength(0);
    expect(events).toContainEqual({ type: 'shotDown', at: expect.objectContaining({ x: 3 }) });
  });

  it.each(['spiky', 'crate', 'spanner'] as const)(
    'a %s one it can only dodge: the shot flies on through it',
    (kind) => {
      const flight: Flight = { ...quietFlight, shots: [shotAt(3, 8)], incoming: [incomingAt(kind, 3, 8.2)] };
      const after = stepFlight(HELD_FIRE, flight, STILL, DT).flight;
      expect(after.incoming).toHaveLength(1);
      expect(after.shots).toHaveLength(1);
    }
  );

  it.each(['soft', 'spiky', 'crate', 'spanner'] as const)('a %s one hurts Danilo', (kind) => {
    const on = (flight: Flight): Flight => ({ ...flight, incoming: [incomingAt(kind, flight.ship.x, flight.ship.y)] });
    const { flight, events } = stepFlight(HELD_FIRE, on(quietFlight), STILL, DT);
    expect(flight.hurt.hits).toBe(1);
    expect(flight.incoming).toHaveLength(0);
    expect(events).toContainEqual({ type: 'hit' });
  });

  it('the grid leans soft (and throws things); the diver fires spiky ones, at where Danilo is', () => {
    /** Fly the formation with Danilo's blaster off and `formation` changed, until `until`. */
    const watch = (change: Partial<FlightPlan['formation']>, until: (f: Flight) => boolean) => {
      const plan: FlightPlan = {
        ...FLIGHT_HOME,
        blaster: { ...FLIGHT_HOME.blaster, every: Infinity },
        formation: { ...FLIGHT_HOME.formation, ...change }
      };
      return fly({ ...formation(SHIP_SKIPPED, plan), ship: { x: 4, y: 2 } }, 30, { plan, until }).flight;
    };
    const noDivers = { dive: { ...FLIGHT_HOME.formation.dive, pattern: null } };
    const grid = watch(noDivers, (f) => f.incoming.length > 0);
    expect(grid.incoming.map(({ kind }) => kind)).not.toContain('spiky');

    const grounded = { attack: { ...FLIGHT_HOME.formation.attack, every: Infinity } };
    const spiky = watch(grounded, (f) => f.incoming.length > 0);
    expect(spiky.incoming.every(({ kind }) => kind === 'spiky')).toBe(true);
    // The middle of the diver's fan is aimed at him.
    const spike = spiky.incoming[Math.floor(spiky.incoming.length / 2)];
    expect(spike.vy).toBeLessThan(0);
    const along = (spiky.ship.y - spike.y) / spike.vy;
    expect(spike.x + spike.vx * along).toBeCloseTo(spiky.ship.x, 5);
  });
});

describe('the fled crew’s pods', () => {
  const podsSeen = (flight: Flight) => {
    const seen = new Set<number>();
    let now = flight;
    for (let t = 0; t < 30; t += DT) {
      now = stepFlight(HELD_FIRE, now, STILL, DT).flight;
      for (let i = 0; i < FLIGHT_HOME.pods.count; i++) if (podSeenAt(HELD_FIRE, now, i)) seen.add(i);
    }
    return seen;
  };

  it('drift by in the formation when the crew fled by pod, every one of them', () => {
    expect([...podsSeen(formation(FLED, HELD_FIRE))].sort()).toEqual([0, 1, 2, 3]);
  });

  it('never when they didn’t', () => {
    expect(podsSeen(formation(SHIP_SKIPPED, HELD_FIRE)).size).toBe(0);
  });

  it('only in their wave: not in the drone sweep', () => {
    expect(podsSeen(startFlight(FLED, HELD_FIRE)).size).toBe(0);
  });

  it('shots and bolts do nothing to them', () => {
    const flight = fly(formation(FLED, HELD_FIRE), 30, {
      plan: HELD_FIRE,
      until: (f) => podSeenAt(HELD_FIRE, f, 0) !== null
    }).flight;
    const at = podSeenAt(HELD_FIRE, flight, 0)!;
    const shot: Flight = {
      ...flight,
      shots: [shotAt(at.x, at.y - 0.1)],
      incoming: [incomingAt('spiky', at.x, at.y + 0.1)]
    };
    const after = stepFlight(HELD_FIRE, shot, STILL, DT).flight;
    expect(after.shots).toHaveLength(1);
    expect(after.incoming).toHaveLength(1);
    expect(podSeenAt(HELD_FIRE, after, 0)).not.toBeNull();
  });
});

describe('the field holds only so much', () => {
  it('never more soft shots, spiky shots or bubbles than the plan draws', () => {
    const { projectiles } = FLIGHT_HOME;
    const most = { soft: 2, spiky: 2, crate: 1, spanner: 1, bubbles: 1 };
    const plan: FlightPlan = {
      ...FLIGHT_HOME,
      most: { ...FLIGHT_HOME.most, bubbles: most.bubbles },
      projectiles: {
        ...projectiles,
        soft: { ...projectiles.soft, most: most.soft },
        spiky: { ...projectiles.spiky, most: most.spiky },
        crate: { ...projectiles.crate, most: most.crate },
        spanner: { ...projectiles.spanner, most: most.spanner }
      },
      formation: {
        ...FLIGHT_HOME.formation,
        toughness: 1,
        attack: { ...FLIGHT_HOME.formation.attack, every: 0.05 },
        dive: { ...FLIGHT_HOME.formation.dive, every: 0 }
      }
    };
    let now = formation(SHIP_SKIPPED, plan);
    for (let t = 0; t < 20 && now.phase !== 'cleared'; t += DT) {
      now = stepFlight(plan, now, STILL, DT).flight;
      if (now.phase === 'downed') now = tryAgain(now, plan);
      for (const kind of ['soft', 'spiky', 'crate', 'spanner'] as const)
        expect(now.incoming.filter((p) => p.kind === kind).length).toBeLessThanOrEqual(most[kind]);
      expect(now.bubbles.length).toBeLessThanOrEqual(most.bubbles);
    }
  });

  it('holds every pilot the blaster can knock out while the slowest bubble still drifts', () => {
    const { field, bubble, blaster, formation: grid, most } = FLIGHT_HOME;
    // The slowest bubble pops out mid-field, at the bottom of a dive; the fastest knockouts come a toughness of shots apart.
    const across = (field.width / 2 + bubble.gone) / bubble.drift.x;
    const up = (field.depth + bubble.gone - grid.dive.low) / bubble.drift.y;
    const drifting = Math.min(across, up);
    expect(most.bubbles).toBeGreaterThanOrEqual(Math.ceil(drifting / (grid.toughness * blaster.every)));
  });
});
