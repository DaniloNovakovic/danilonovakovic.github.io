import { describe, expect, it } from 'vitest';
import { SHIP_SKIPPED, startFlight, stepFlight, type Flight, type FlightEvent, type FlightInput } from './flight';
import { diverAt, FLIGHT_HOME, slotAt, type FlightPlan, type Pattern, type PatternName, type Vec } from './flightPlan';
import { holdFire, lanesThrough, paceOf, volleyShots, windUpsSeen, type Volley } from './patterns';
import { firstWave, runOf, stageStart, waveIn } from './stages';

const DT = 1 / 60;
const PATTERNS = Object.keys(FLIGHT_HOME.fire.patterns) as PatternName[];
/** The blaster off: nothing gets knocked out, so everyone keeps firing. */
const UNARMED: FlightPlan = { ...FLIGHT_HOME, blaster: { ...FLIGHT_HOME.blaster, every: Infinity } };
const STILL: FlightInput = { keys: { x: 0, y: 0 }, drag: { x: 0, y: 0 }, fire: false, auto: false };
/** Weaving side to side, so the run isn't the same frame after frame. */
const weave = (t: number): FlightInput => ({ ...STILL, keys: { x: Math.sign(Math.sin(t * 1.3)) || 1, y: 0 } });

const volley = (pattern: PatternName, change: Partial<Volley> = {}): Volley => ({
  pattern,
  from: { x: 0, y: 14 },
  ship: { x: 0, y: 2 },
  key: 12345,
  speed: 1,
  ...change
});
const heading = ({ vx, vy }: { vx: number; vy: number }) => Math.atan2(vy, vx);
const speedOf = ({ vx, vy }: { vx: number; vy: number }) => Math.hypot(vx, vy);

describe('each pattern fires what its definition says', () => {
  it.each(PATTERNS)('%s: how many, when, what, how fast', (name) => {
    const { emitters } = FLIGHT_HOME.fire.patterns[name];
    const shots = volleyShots(FLIGHT_HOME, volley(name, { speed: 1.5 }));
    const expected = emitters.reduce((sum, e) => {
      const row = e.form === 'line' ? (e.count ?? 1) - (e.gap ?? 0) : (e.count ?? 1);
      return sum + row * (e.rounds ?? 1);
    }, 0);
    expect(shots).toHaveLength(expected);
    for (const e of emitters) {
      const kinds = typeof e.shot === 'string' ? [e.shot] : e.shot;
      const times = new Set(Array.from({ length: e.rounds ?? 1 }, (_, r) => (e.delay ?? 0) + r * (e.interval ?? 0)));
      const own = shots.filter(({ shot }) => kinds.includes(shot.kind as never));
      expect(own.length).toBeGreaterThan(0);
      for (const { at, shot } of own) {
        expect(times.has(at)).toBe(true);
        // Launched at the pace's speed (falling things gain speed later, not at launch).
        expect(speedOf(shot)).toBeCloseTo(e.speed * 1.5, 5);
        expect(shot.turn).toBe(e.turn ?? 0);
        expect(shot.homes).toBe(e.homes ?? 0);
      }
    }
  });

  it('an arc: `count` shots `spread` apart about its aim (at Danilo, or straight down)', () => {
    const fan = volleyShots(FLIGHT_HOME, volley('pinkFan', { ship: { x: 4, y: 2 } })).map(({ shot }) => shot);
    const { spread } = FLIGHT_HOME.fire.patterns.pinkFan.emitters[0];
    expect(heading(fan[1]) - heading(fan[0])).toBeCloseTo(spread!, 5);
    expect(heading(fan[2]) - heading(fan[1])).toBeCloseTo(spread!, 5);
    // The middle one flies at where Danilo is.
    expect(heading(fan[1])).toBeCloseTo(Math.atan2(2 - 14, 4 - 0), 5);
    const ring = volleyShots(FLIGHT_HOME, volley('pinkRing')).map(({ shot }) => heading(shot));
    expect(ring).toHaveLength(12);
    // All the way round, straight down in the middle of it.
    expect((ring[5] + ring[6]) / 2).toBeCloseTo(-Math.PI / 2, 5);
  });

  it('a sweep (the spiral) turns `spin` round to round, centred on its aim', () => {
    const { spin, rounds, interval } = FLIGHT_HOME.fire.patterns.spiral.emitters[0];
    const shots = volleyShots(FLIGHT_HOME, volley('spiral'));
    expect(shots.map(({ at }) => at)).toEqual(Array.from({ length: rounds! }, (_, r) => r * interval!));
    const angles = shots.map(({ shot }) => heading(shot));
    for (let r = 1; r < angles.length; r++) expect(angles[r] - angles[r - 1]).toBeCloseTo(spin!, 5);
    expect((angles[0] + angles.at(-1)!) / 2).toBeCloseTo(-Math.PI / 2, 5);
  });

  it('a wall: a row `spread` apart falling straight down, `gap` neighbours left out, never at an end', () => {
    const wall = FLIGHT_HOME.fire.patterns.softWall.emitters[0];
    const count = wall.count!;
    for (let key = 0; key < 40; key++) {
      const xs = volleyShots(FLIGHT_HOME, volley('softWall', { key })).map(({ shot }) => {
        expect(shot.vx).toBe(0);
        expect(shot.vy).toBeLessThan(0);
        return shot.x;
      });
      const slots = xs.map((x) => Math.round(x / wall.spread! + (count - 1) / 2));
      const missing = Array.from({ length: count }, (_, j) => j).filter((j) => !slots.includes(j));
      expect(missing).toHaveLength(wall.gap!);
      expect(missing.at(-1)! - missing[0]).toBe(wall.gap! - 1);
      expect(missing).not.toContain(0);
      expect(missing).not.toContain(count - 1);
    }
  });

  it('thrown things: one of its list a volley, a little off true, then they fall faster and faster', () => {
    const kinds = new Set<string>();
    for (let key = 0; key < 20; key++) {
      const [{ shot }] = volleyShots(FLIGHT_HOME, volley('junkToss', { key }));
      kinds.add(shot.kind);
      expect(Math.abs(heading(shot) + Math.PI / 2)).toBeLessThanOrEqual(
        FLIGHT_HOME.fire.patterns.junkToss.emitters[0].jitter! + 1e-9
      );
    }
    expect([...kinds].sort()).toEqual(['crate', 'spanner']);
  });

  it('the same volley always fires the same; another, differently', () => {
    expect(volleyShots(FLIGHT_HOME, volley('softWall'))).toEqual(volleyShots(FLIGHT_HOME, volley('softWall')));
    const gaps = new Set(
      Array.from({ length: 10 }, (_, key) =>
        volleyShots(FLIGHT_HOME, volley('softWall', { key }))
          .map(({ shot }) => shot.x.toFixed(2))
          .join()
      )
    );
    expect(gaps.size).toBeGreaterThan(1);
  });
});

/** Every difficulty: each stage's pace (#280), normal and gentle. */
const DIFFICULTIES = FLIGHT_HOME.stages.flatMap((_, stage) =>
  [false, true].map((gentle) => ({
    wave: stageStart(FLIGHT_HOME, stage),
    gentle,
    label: `stage ${stage + 1}${gentle ? ', gentle' : ''}`
  }))
);
const ACROSS = [-7, -3.5, 0, 2.5, 7];
/** The heights `pattern` is fired from in one wave (as its tuning has it). */
function heightsIn(plan: FlightPlan, pattern: PatternName): number[] {
  const { sweep, formation, searchlight, fire } = plan;
  const grid = Array.from({ length: formation.rows }, (_, row) => slotAt(formation, row * formation.columns, 60).y);
  const heights = [
    ...(sweep.attack.patterns.includes(pattern) ? sweep.rows : []),
    ...(formation.attack.patterns.includes(pattern) ? grid : []),
    ...(searchlight.attack.patterns.includes(pattern) ? [searchlight.y] : [])
  ];
  if (formation.dive.pattern === pattern) {
    const fires = formation.dive.fireAt + fire.patterns[pattern].telegraph;
    for (let row = 0; row < formation.rows; row++)
      heights.push(diverAt(formation, { saucer: row * formation.columns, from: 0, x: 0 }, fires).y);
  }
  return heights;
}

/**
 * Where `pattern` is fired from, by whoever fires it, in any wave of the run
 * (#280): across the field, at each height they fire from (each row of the
 * sweep and of the grid, the searchlights' line, where a diver is as its
 * wind-up ends, from each row, and the big ships).
 */
function firedFrom(pattern: PatternName): Vec[] {
  const heights = new Set(runOf(FLIGHT_HOME).flatMap((_, wave) => heightsIn(waveIn(FLIGHT_HOME, wave), pattern)));
  for (const boss of Object.values(FLIGHT_HOME.bosses)) if (boss.attack.patterns.includes(pattern)) heights.add(boss.y);
  return ACROSS.flatMap((x) => [...heights].map((y) => ({ x, y })));
}
/** Where Danilo may be: anywhere in his band. */
const SHIP: Vec[] = ACROSS.flatMap((x) => [1, 2, 4, 6].map((y) => ({ x, y })));

describe('always a gap', () => {
  it.each(DIFFICULTIES)(
    'every pattern, from anywhere, at Danilo anywhere: $label',
    ({ wave, gentle }) => {
      const { speed } = paceOf(FLIGHT_HOME, wave, gentle);
      const closed: string[] = [];
      for (const pattern of PATTERNS)
        for (const from of firedFrom(pattern))
          for (const ship of SHIP)
            for (const key of [1, 2, 3]) {
              const lanes = lanesThrough(FLIGHT_HOME, { pattern, from, ship, key, speed });
              if (!lanes.some(({ x0, x1 }) => x1 - x0 >= FLIGHT_HOME.fire.lane))
                closed.push(`${pattern} from ${from.x},${from.y} at ${ship.x},${ship.y}`);
            }
      expect(closed).toEqual([]);
      // Every pattern from every height of every wave of the run (#280): a few seconds of flying shots each.
    },
    30_000
  );

  it('the checker finds a wall with no gap closed, and a gap where the wall left one', () => {
    const shut: Pattern = {
      telegraph: 1,
      emitters: [{ shot: 'soft', form: 'line', count: 12, spread: 1.6, speed: 3 }]
    };
    const plan: FlightPlan = {
      ...FLIGHT_HOME,
      fire: { ...FLIGHT_HOME.fire, patterns: { ...FLIGHT_HOME.fire.patterns, softWall: shut } }
    };
    expect(lanesThrough(plan, volley('softWall')).filter(({ x0, x1 }) => x1 - x0 >= FLIGHT_HOME.fire.lane)).toEqual([]);
    const open = lanesThrough(FLIGHT_HOME, volley('softWall'));
    expect(open.some(({ x0, x1 }) => x1 - x0 >= FLIGHT_HOME.fire.lane)).toBe(true);
  });
});

describe('the difficulty curve', () => {
  it("rises stage by stage (#280), each wave at its stage's pace; gentle means fewer shots, slower", () => {
    const paces = runOf(FLIGHT_HOME).map((_, wave) => paceOf(FLIGHT_HOME, wave, false));
    runOf(FLIGHT_HOME).forEach(({ stage }, wave) => expect(paces[wave]).toEqual(FLIGHT_HOME.stages[stage].pace));
    for (let wave = 1; wave < paces.length; wave++) {
      expect(paces[wave].density).toBeGreaterThanOrEqual(paces[wave - 1].density);
      expect(paces[wave].speed).toBeGreaterThanOrEqual(paces[wave - 1].speed);
    }
    paces.forEach((pace, wave) => {
      const gentle = paceOf(FLIGHT_HOME, wave, true);
      expect(gentle.density).toBeLessThan(pace.density);
      expect(gentle.speed).toBeLessThan(pace.speed);
    });
  });

  it('a gentle run of a wave fires fewer shots than a normal one, and slower', () => {
    const run = (gentle: boolean) => {
      let flight = startFlight(SHIP_SKIPPED, UNARMED, firstWave(FLIGHT_HOME, 'formation'), 0, gentle);
      let fired = 0;
      let fastest = 0;
      for (let t = 0; t < 40; t += DT) {
        flight = { ...stepFlight(UNARMED, flight, weave(t), DT).flight, hurt: { hits: 0, sinceHit: Infinity } };
        const fresh = flight.incoming.filter(({ age }) => age === 0);
        fired += fresh.length;
        fastest = Math.max(fastest, ...fresh.map(speedOf));
      }
      return { fired, fastest };
    };
    const normal = run(false);
    const gentle = run(true);
    expect(gentle.fired).toBeLessThan(normal.fired * 0.8);
    expect(gentle.fastest).toBeLessThan(normal.fastest);
  });
});

/** Fly `plan` from the start of `wave`, never downed, collecting each frame's events and fresh shots. */
function flyLog(plan: FlightPlan, wave: number, seconds: number) {
  let flight: Flight = startFlight(SHIP_SKIPPED, plan, wave);
  const frames: Array<{ t: number; events: FlightEvent[]; fresh: number; flight: Flight }> = [];
  for (let t = 0; t < seconds; t += DT) {
    const step = stepFlight(plan, flight, weave(t), DT);
    flight = { ...step.flight, hurt: { hits: 0, sinceHit: Infinity } };
    frames.push({
      t: flight.t,
      events: step.events,
      fresh: flight.incoming.filter(({ age }) => age === 0).length,
      flight
    });
  }
  return frames;
}

describe('seeded runs repeat', () => {
  it('the same run fires the same shots, frame for frame', () => {
    for (const wave of [0, 1, 2]) {
      const shots = () => flyLog(UNARMED, wave, 20).map(({ flight }) => flight.incoming);
      expect(shots()).toEqual(shots());
    }
  });

  it('another seed, another run', () => {
    const reseeded: FlightPlan = { ...UNARMED, fire: { ...UNARMED.fire, seed: UNARMED.fire.seed + 1 } };
    const wave = firstWave(FLIGHT_HOME, 'formation');
    const last = (plan: FlightPlan) => flyLog(plan, wave, 30).map(({ flight }) => flight.incoming);
    expect(last(reseeded)).not.toEqual(last(UNARMED));
  });
});

describe('every volley is telegraphed', () => {
  /** One searchlight saucer, firing on its beat (it never breaks off to dive). */
  const ONE: FlightPlan = { ...UNARMED, searchlight: { ...UNARMED.searchlight, count: 1 } };
  const FORMATION = firstWave(FLIGHT_HOME, 'searchlight');

  it('a wind-up, then its first shot exactly `telegraph` later; never a shot without one', () => {
    const frames = flyLog(ONE, FORMATION, 60);
    const windUps = frames.flatMap(({ t, events }) =>
      events.flatMap((e) => (e.type === 'windUp' ? [{ t, pattern: e.pattern }] : []))
    );
    expect(windUps.length).toBeGreaterThanOrEqual(3);
    const end = frames.at(-1)!.t;
    for (const { t, pattern } of windUps) {
      const { telegraph } = FLIGHT_HOME.fire.patterns[pattern];
      if (t + telegraph >= end) continue;
      const first = frames.find((frame) => frame.t > t && frame.fresh > 0)!;
      expect(first.t - t).toBeCloseTo(telegraph, 1);
    }
    for (const frame of frames.filter(({ fresh }) => fresh > 0)) {
      const before = windUps.filter(({ t }) => t <= frame.t).at(-1);
      expect(before).toBeDefined();
    }
  });

  it('what the view shows winding up is what fires: progress 0 to 1 over the wind-up, then the shots', () => {
    const frames = flyLog(ONE, FORMATION, 30);
    const seen = frames.map(({ flight }) => windUpsSeen(ONE, flight, flight.ship));
    const firstWind = seen.findIndex((list) => list.length > 0);
    const fired = frames.findIndex(({ fresh }) => fresh > 0);
    expect(firstWind).toBeGreaterThanOrEqual(0);
    expect(fired).toBeGreaterThan(firstWind);
    const progress = seen.slice(firstWind, fired).map((list) => list[0]?.progress ?? 1);
    expect(progress[0]).toBeLessThan(0.05);
    expect(progress.at(-1)!).toBeGreaterThan(0.9);
    for (let i = 1; i < progress.length; i++) expect(progress[i]).toBeGreaterThan(progress[i - 1]);
  });

  it('a wall shows its row, its gap open, while it winds up: where the shots then come', () => {
    const walls: FlightPlan = {
      ...ONE,
      searchlight: { ...ONE.searchlight, attack: { every: 5, patterns: ['softWall'] } }
    };
    const frames = flyLog(walls, FORMATION, 15);
    const index = frames.findIndex(({ flight }) =>
      windUpsSeen(walls, flight, flight.ship).some(({ wall }) => wall.length)
    );
    expect(index).toBeGreaterThanOrEqual(0);
    const { flight } = frames[index];
    const [{ wall }] = windUpsSeen(walls, flight, flight.ship);
    const { count, gap } = FLIGHT_HOME.fire.patterns.softWall.emitters[0];
    expect(wall).toHaveLength(count! - gap!);
    const fired = frames.slice(index).find(({ fresh }) => fresh > 0)!;
    const row = fired.flight.incoming.filter(({ age }) => age === 0);
    // The saucer has swayed on a little since: the same row, shifted the same for every shot.
    const shift = row[0].x - wall[0].x;
    expect(row.map(({ x }) => x - shift)).toEqual(wall.map(({ x }) => expect.closeTo(x, 5)));
  });

  it('holdFire: nobody winds up or fires', () => {
    const frames = flyLog(holdFire(UNARMED), FORMATION, 30);
    expect(frames.some(({ events }) => events.some(({ type }) => type === 'windUp'))).toBe(false);
    expect(frames.some(({ fresh }) => fresh > 0)).toBe(false);
  });
});

describe('the roster', () => {
  const kindsIn = (plan: FlightPlan, wave: number) =>
    new Set(flyLog(plan, wave, 40).flatMap(({ flight }) => flight.incoming.map(({ kind }) => kind)));

  it('machines lean spiky: the drones fire only spiky shots', () => {
    expect([...kindsIn(UNARMED, 0)]).toEqual(['spiky']);
  });

  it('crewed ships lean soft: the grid fires soft shots and throws things, the searchlights fire soft', () => {
    const grid: FlightPlan = {
      ...UNARMED,
      formation: { ...UNARMED.formation, dive: { ...UNARMED.formation.dive, pattern: null } }
    };
    expect([...kindsIn(grid, 1)].sort()).toEqual(['crate', 'soft', 'spanner']);
    expect([...kindsIn(UNARMED, firstWave(FLIGHT_HOME, 'searchlight'))]).toEqual(['soft']);
  });

  it('the big ships (#280) fire both: the carrier and the core', () => {
    expect([...kindsIn(UNARMED, firstWave(FLIGHT_HOME, 'carrier'))].sort()).toEqual(['soft', 'spiky']);
    expect([...kindsIn(UNARMED, firstWave(FLIGHT_HOME, 'core'))].sort()).toEqual(['soft', 'spiky']);
  });

  it('every pattern is someone’s, in some wave of the run', () => {
    const used = new Set(
      runOf(FLIGHT_HOME).flatMap((_, wave) => {
        const { sweep, formation, searchlight } = waveIn(FLIGHT_HOME, wave);
        return [...sweep.attack.patterns, ...formation.attack.patterns, ...searchlight.attack.patterns];
      })
    );
    used.add(FLIGHT_HOME.formation.dive.pattern!);
    for (const { attack } of Object.values(FLIGHT_HOME.bosses)) attack.patterns.forEach((name) => used.add(name));
    expect([...used].sort()).toEqual([...PATTERNS].sort());
  });
});
