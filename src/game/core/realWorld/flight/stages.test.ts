import { describe, expect, it } from 'vitest';
import { launchAt, startBoss } from './boss';
import { nextStage, SHIP_SKIPPED, startFlight, stepFlight, tryAgain, type Flight, type FlightEvent } from './flight';
import { storyStopOf } from './ending';
import { bossAt, FLIGHT_HOME, type FlightPlan } from './flightPlan';
import { holdFire } from './patterns';
import {
  armsAt,
  firstWave,
  mostOf,
  NO_STATS,
  runOf,
  stageOf,
  stageStart,
  tally,
  waveIn,
  type StageStats
} from './stages';
import { DT, flyRun, STILL } from './testPilot';

const QUIET = holdFire(FLIGHT_HOME);
const CARRIER = firstWave(FLIGHT_HOME, 'carrier');
const CORE = firstWave(FLIGHT_HOME, 'core');

describe('the run, as data (#280)', () => {
  it('is four stages, each ending on its set-piece: the formation, the carrier, the core, the mothership', () => {
    expect(FLIGHT_HOME.stages.map(({ name }) => name)).toEqual([
      'leavingTheShip',
      'wreckField',
      'relayStation',
      'mothership'
    ]);
    expect(FLIGHT_HOME.stages.map(({ waves }) => waves.at(-1)!.kind)).toEqual([
      'formation',
      'carrier',
      'core',
      'mothership'
    ]);
    const run = runOf(FLIGHT_HOME);
    expect(run).toHaveLength(FLIGHT_HOME.stages.reduce((n, { waves }) => n + waves.length, 0));
    expect(run.filter(({ first }) => first).map(({ stage }) => stage)).toEqual([0, 1, 2, 3]);
  });

  it('the carrier, launching drones, is stage 2’s mid-boss; the core has none', () => {
    expect(stageOf(FLIGHT_HOME, CARRIER)).toBe(1);
    expect(FLIGHT_HOME.bosses.carrier.launch).not.toBeNull();
    expect(stageOf(FLIGHT_HOME, CORE)).toBe(2);
    expect(FLIGHT_HOME.bosses.core.launch).toBeNull();
  });

  it('each of the first three stages offers a new weapon, each a different one; the last offers level-ups', () => {
    const offers = FLIGHT_HOME.stages.map(({ weapon }) => weapon);
    expect(offers.slice(0, 3).every((weapon) => weapon && weapon !== 'stun')).toBe(true);
    expect(new Set(offers.slice(0, 3)).size).toBe(3);
    expect(offers[3]).toBeNull();
  });

  it('a wave’s tuning is over the plan’s enemies for that wave alone, the same object each time', () => {
    const tuned = runOf(FLIGHT_HOME).findIndex(({ tune }) => tune?.sweep);
    const plan = waveIn(FLIGHT_HOME, tuned);
    expect(plan.sweep).toMatchObject(runOf(FLIGHT_HOME)[tuned].tune!.sweep!);
    expect(plan.formation).toEqual(FLIGHT_HOME.formation);
    expect(waveIn(FLIGHT_HOME, tuned)).toBe(plan);
    expect(waveIn(FLIGHT_HOME, 0)).toBe(FLIGHT_HOME);
    // The view keeps ready the most any wave flies.
    expect(mostOf(FLIGHT_HOME).drones).toBe(
      Math.max(...runOf(FLIGHT_HOME).map((_, w) => waveIn(FLIGHT_HOME, w).sweep.count))
    );
  });

  it('a dev start at a stage has the weapons the earlier stages offered, at level 1', () => {
    expect(armsAt(FLIGHT_HOME, 0).levels).toEqual({ stun: 1, mop: 0, drip: 0, lance: 0 });
    expect(armsAt(FLIGHT_HOME, 2).levels).toEqual({ stun: 1, mop: 1, drip: 0, lance: 1 });
    expect(armsAt(FLIGHT_HOME, 3).levels).toEqual({ stun: 1, mop: 1, drip: 1, lance: 1 });
  });
});

/** Each results card a run showed: its stage and stats. */
const cardsOf = (events: readonly FlightEvent[]) => events.flatMap((e) => (e.type === 'stageCleared' ? [e] : []));

describe('a scripted run of the whole flight (#280)', () => {
  // Shot at and downed now and then: the real plan, the scripted pilot (`testPilot.ts`).
  const seen = new Set<number>();
  const run = flyRun(FLIGHT_HOME, { watch: (flight) => void seen.add(flight.wave) });
  /** Each stage's events, from its last start (a Try again starts it over) to its card. */
  const attempts: FlightEvent[][] = [];
  {
    let attempt: FlightEvent[] = [];
    for (const event of run.events) {
      if (event.type === 'downed') attempt = [];
      else attempt.push(event);
      if (event.type === 'stageCleared') {
        attempts.push(attempt);
        attempt = [];
      }
    }
  }

  it('passes through every stage, every wave in order, to the story stop: Earth in view (#244)', () => {
    expect(run.flight.phase).toBe('cleared');
    expect(storyStopOf(FLIGHT_HOME, run.flight)).toBe('earthInView');
    expect(run.events.filter(({ type }) => type === 'storyStop')).toEqual([{ type: 'storyStop', stop: 'earthInView' }]);
    expect(cardsOf(run.events).map(({ stage }) => stage)).toEqual([0, 1, 2]);
    // Each wave of the run came on, the last one last.
    expect(seen).toEqual(new Set(runOf(FLIGHT_HOME).map((_, wave) => wave)));
    console.info(`scripted run: ${Math.round(run.seconds)} s flown, ${run.downs} Try agains`);
    expect(run.flight.wave).toBe(runOf(FLIGHT_HOME).length - 1);
    expect(run.events.filter(({ type }) => type === 'bossOut')).toHaveLength(2);
    // The run's last fight: the mothership's emitters all shot out (#243).
    expect(run.events.filter(({ type }) => type === 'emittersDark')).toHaveLength(1);
  });

  it('each results card counts that stage’s knock-outs, hits and weapons found (since its last start)', () => {
    const cards = cardsOf(run.events);
    cards.forEach((card, i) => {
      const expected = tally(NO_STATS, attempts[i]);
      expect(card.stats).toEqual(expected);
      expect(card.stats.knockOuts).toBeGreaterThan(0);
    });
    // No score on the card: stats only.
    expect(Object.keys(cards[0].stats).sort()).toEqual(['hits', 'knockOuts', 'weaponsFound']);
  });

  it('finds each stage’s weapon on offer', () => {
    expect(run.flight.arsenal.levels.mop).toBeGreaterThan(0);
    expect(run.flight.arsenal.levels.lance).toBeGreaterThan(0);
    expect(run.flight.arsenal.levels.drip).toBeGreaterThan(0);
  });
});

describe('between stages (#280)', () => {
  /** Stage 1's formation with every saucer but one out, the last on its way out. */
  const lastOfStage = (plan: FlightPlan): Flight => {
    const wave = firstWave(plan, 'formation');
    const start = startFlight(SHIP_SKIPPED, plan, wave);
    return { ...start, saucers: start.saucers.map(() => ({ hits: 9, out: { t: 0, at: { x: 0, y: 30 } } })) };
  };

  it('a stage done, its results card holds still: stats only, the run waiting', () => {
    const { flight, events } = stepFlight(QUIET, lastOfStage(QUIET), STILL, DT);
    expect(flight.phase).toBe('results');
    expect(events).toContainEqual({ type: 'stageCleared', stage: 0, stats: flight.stats });
    expect(stepFlight(QUIET, flight, STILL, DT).flight).toBe(flight);
  });

  it('flying on starts the next stage from its start: a checkpoint, with the score and weapons he has', () => {
    const done: Flight = {
      ...stepFlight(QUIET, lastOfStage(QUIET), STILL, DT).flight,
      score: 4200,
      stats: { knockOuts: 30, hits: 2, weaponsFound: 1 }
    };
    const armed = { ...done, arsenal: { ...done.arsenal, levels: { ...done.arsenal.levels, mop: 2 } } };
    const next = nextStage(armed, QUIET);
    expect(next.phase).toBe('flying');
    expect(next.wave).toBe(stageStart(QUIET, 1));
    expect(next.score).toBe(4200);
    expect(next.arsenal.levels.mop).toBe(2);
    expect(next.stats).toEqual(NO_STATS);
    expect(next.checkpoint).toEqual({ wave: stageStart(QUIET, 1), score: 4200, arsenal: next.arsenal });
    // Anything but a results card, as it was.
    const flying = startFlight();
    expect(nextStage(flying)).toBe(flying);
  });

  it('downed later in a stage, Try again goes back to its start (the checkpoint), not the wave', () => {
    const begun = nextStage(stepFlight(QUIET, lastOfStage(QUIET), STILL, DT).flight, QUIET);
    const atCarrier: Flight = {
      ...startFlight(SHIP_SKIPPED, QUIET, CARRIER, 9999),
      checkpoint: begun.checkpoint,
      stats: { knockOuts: 5, hits: 3, weaponsFound: 0 },
      phase: 'downed'
    };
    const again = tryAgain(atCarrier, QUIET);
    // All but how far home: Earth stays as near as it got (#317).
    expect(again).toEqual({ ...begun, homeward: atCarrier.homeward });
    expect(again.wave).toBe(stageStart(QUIET, 1));
  });

  it('counts knock-outs (a launched drone too), hits and weapons picked up', () => {
    const events: FlightEvent[] = [
      { type: 'popped', drone: 0, at: { x: 0, y: 0 } },
      { type: 'launchPopped', at: { x: 0, y: 0 } },
      { type: 'bossOut', boss: 'carrier', at: { x: 0, y: 0 } },
      { type: 'hit' },
      { type: 'armed', weapon: 'mop', level: 1 },
      { type: 'struck', saucer: 1, at: { x: 0, y: 0 } }
    ];
    const stats: StageStats = tally(NO_STATS, events);
    expect(stats).toEqual({ knockOuts: 3, hits: 1, weaponsFound: 1 });
  });
});

describe('the carrier (#280, the mid-boss)', () => {
  const { carrier } = QUIET.bosses;
  const launch = carrier.launch!;
  /** The carrier wave, the blaster off, Danilo parked at `x`. */
  const at = (x: number, plan: FlightPlan = { ...QUIET, blaster: { ...QUIET.blaster, every: Infinity } }) => ({
    plan,
    flight: { ...startFlight(SHIP_SKIPPED, plan, CARRIER), ship: { x, y: 2 } }
  });
  function fly({ plan, flight }: { plan: FlightPlan; flight: Flight }, seconds: number) {
    let now = flight;
    const events: FlightEvent[] = [];
    for (let t = 0; t < seconds && now.phase === 'flying'; t += DT) {
      const step = stepFlight(plan, now, STILL, DT);
      now = step.flight;
      events.push(...step.events);
    }
    return { flight: now, events };
  }

  it('comes in, then launches a drone on its beat, never more than `most` out', () => {
    const start = at(7);
    expect(start.flight.boss).toEqual(startBoss(start.plan, 'carrier'));
    const early = fly(start, carrier.arrive + launch.every - 0.1);
    expect(early.events.filter(({ type }) => type === 'launched')).toHaveLength(0);
    const later = fly(start, carrier.arrive + launch.every * (launch.most + 3));
    expect(later.events.filter(({ type }) => type === 'launched').length).toBeGreaterThan(0);
    expect(later.flight.boss!.launched.length).toBeLessThanOrEqual(launch.most);
  });

  it('a launched drone dives at where Danilo was: reaching him, it’s a hit, and gone', () => {
    const { flight, events } = fly(at(0), carrier.arrive + launch.every + 8);
    expect(events).toContainEqual(expect.objectContaining({ type: 'rammed' }));
    expect(events.some(({ type }) => type === 'hit')).toBe(true);
    expect(flight.hurt.hits).toBeGreaterThan(0);
  });

  it('a launched drone is gone past Danilo’s end', () => {
    const boss = startBoss(QUIET, 'carrier');
    const from = bossAt(carrier, 10);
    expect(launchAt(QUIET, carrier, { t: 10, from, x: 0 }, 10)).toEqual(from);
    expect(launchAt(QUIET, carrier, { t: 10, from, x: 0 }, 10 + 30 / launch.speed)).toBeNull();
    expect(boss.launched).toEqual([]);
  });

  it('takes its toughness of hits; knocked out, its drones go with it and its pilot bubbles off: the stage is done', () => {
    const start = at(0);
    const launched = fly(start, carrier.arrive + launch.every + 0.5).flight;
    expect(launched.boss!.launched.length).toBeGreaterThan(0);
    const nearly: Flight = { ...launched, boss: { ...launched.boss!, hits: carrier.toughness - 0.5 } };
    const shooting = { ...start.plan, blaster: QUIET.blaster };
    const { flight, events } = fly(
      { plan: shooting, flight: { ...nearly, reload: 0, ship: { x: bossAt(carrier, nearly.t).x, y: 2 } } },
      3
    );
    expect(events).toContainEqual(expect.objectContaining({ type: 'bossOut', boss: 'carrier' }));
    expect(events.filter(({ type }) => type === 'launchPopped').length).toBeGreaterThan(0);
    expect(events).toContainEqual(expect.objectContaining({ type: 'stageCleared', stage: 1 }));
    expect(flight.phase).toBe('results');
    expect(flight.bubbles.length).toBeGreaterThan(0);
  });
});
