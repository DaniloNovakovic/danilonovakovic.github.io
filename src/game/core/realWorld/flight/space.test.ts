import { describe, expect, it } from 'vitest';
import { nextStage, SHIP_SKIPPED, startFlight, stepFlight, tryAgain, type Flight, type FlightEvent } from './flight';
import { FLIGHT_HOME, type ChunksPlan, type FlightPlan, type Vec } from './flightPlan';
import { holdFire } from './patterns';
import { launch } from './projectiles';
import { chunkAt, chunksOf, chunksSeen, dimAt, hazardOf, sightOf, spaceOf, stepHazard } from './space';
import { firstWave, runOf, stageStart, waveIn } from './stages';
import { DT, STILL } from './testPilot';

const WRECKS = stageStart(FLIGHT_HOME, 1);
const ESCORTS = stageStart(FLIGHT_HOME, 3);
const CHUNKS = chunksOf(FLIGHT_HOME, WRECKS) as ChunksPlan;
/** Nobody shoots, Danilo's blaster off: only the hazard can touch anything. */
const QUIET: FlightPlan = { ...holdFire(FLIGHT_HOME), blaster: { ...FLIGHT_HOME.blaster, every: Infinity } };

function fly(flight: Flight, seconds: number, plan: FlightPlan = QUIET) {
  let now = flight;
  const events: FlightEvent[] = [];
  for (let t = 0; t < seconds - 1e-9 && now.phase === 'flying'; t += DT) {
    const step = stepFlight(plan, now, STILL, DT);
    now = step.flight;
    events.push(...step.events);
  }
  return { flight: now, events };
}

/** The flight `stageT` seconds into the wreck field, Danilo at `ship`. */
const inTheWrecks = (stageT: number, ship: Vec, plan = QUIET): Flight => ({
  ...startFlight(SHIP_SKIPPED, plan, WRECKS),
  stageT,
  ship
});

describe('each stage’s space (#275), as data', () => {
  const spaces = FLIGHT_HOME.stages.map(({ space }) => space);

  it('one set of landmarks a stage: the mothership behind, the wrecks, the relay station and the Moon, the escorts', () => {
    expect(spaces.map(({ landmarks }) => landmarks.join('+'))).toEqual([
      'mothership',
      'wrecks',
      'relayStation+moon',
      'escorts'
    ]);
  });

  it('Earth is there from the start, small, and grows every stage', () => {
    const earth = spaces.map(({ earth }) => earth);
    expect(earth[0]).toBeGreaterThan(0);
    earth.slice(1).forEach((size, i) => expect(size).toBeGreaterThan(earth[i]));
  });

  it('a hazard only where decided: wreck chunks in stage 2, a light nebula in stage 4, none in 1 and 3', () => {
    expect(spaces.map(({ hazard }) => hazard?.kind ?? null)).toEqual([null, 'chunks', null, 'nebula']);
  });

  it('every wave reads its stage’s space', () => {
    runOf(FLIGHT_HOME).forEach(({ stage }, wave) => expect(spaceOf(FLIGHT_HOME, wave)).toBe(spaces[stage]));
  });
});

describe('wreck chunks (#275)', () => {
  const { field, ship } = FLIGHT_HOME;

  it('each comes on past the far end after its delay, drifts down the field, and round again', () => {
    CHUNKS.chunks.forEach((chunk, i) => {
      expect(chunkAt(FLIGHT_HOME, CHUNKS, i, chunk.delay - 0.1)).toBeNull();
      const first = chunkAt(FLIGHT_HOME, CHUNKS, i, chunk.delay)!;
      expect(first.y).toBeCloseTo(field.depth + CHUNKS.enter);
      const later = chunkAt(FLIGHT_HOME, CHUNKS, i, chunk.delay + 5)!;
      expect(later.y).toBeCloseTo(first.y - 5 * CHUNKS.speed);
      expect(Math.abs(later.x - chunk.x)).toBeLessThanOrEqual(chunk.wander + 1e-9);
      const round = (field.depth + 2 * CHUNKS.enter) / CHUNKS.speed;
      expect(chunkAt(FLIGHT_HOME, CHUNKS, i, chunk.delay + round + 5)!.y).toBeCloseTo(later.y);
    });
  });

  it('drift slowly: slower than anything shot at him', () => {
    expect(CHUNKS.speed).toBeLessThan(2);
  });

  it('only in the wreck field', () => {
    runOf(FLIGHT_HOME).forEach(({ stage }, wave) =>
      expect(chunksSeen(FLIGHT_HOME, { wave, stageT: 30 }).length > 0).toBe(stage === 1)
    );
  });

  it('never close the band: there’s always a lane at least 4 m wide for the ship, all stage long', () => {
    const { x0, x1, y0, y1 } = ship.band;
    let narrowest = Infinity;
    for (let stageT = 0; stageT < 400; stageT += 0.1) {
      // Where each chunk in the band's rows keeps the ship's middle out of.
      const blocked = chunksSeen(FLIGHT_HOME, { wave: WRECKS, stageT })
        .filter(({ at, radius }) => at.y + radius + ship.radius > y0 && at.y - radius - ship.radius < y1)
        .map(({ at, radius }) => [at.x - radius - ship.radius, at.x + radius + ship.radius])
        .sort((a, b) => a[0] - b[0]);
      let from = x0;
      let widest = 0;
      for (const [a, b] of blocked) {
        widest = Math.max(widest, a - from);
        from = Math.max(from, b);
      }
      narrowest = Math.min(narrowest, Math.max(widest, x1 - from));
    }
    expect(narrowest).toBeGreaterThanOrEqual(4);
  });

  it('none reaches Danilo’s band in the stage’s first few seconds: no hit out of nowhere', () => {
    for (let stageT = 0; stageT < 8; stageT += 0.1)
      for (const { at, radius } of chunksSeen(FLIGHT_HOME, { wave: WRECKS, stageT }))
        expect(at.y - radius).toBeGreaterThan(ship.band.y1 + ship.radius);
  });

  describe('block shots both ways, and can’t be destroyed', () => {
    // Chunk 0 well up the field, Danilo far below it.
    const stageT = 12;
    const [chunk] = chunksSeen(FLIGHT_HOME, { wave: WRECKS, stageT });
    const frame = { wave: WRECKS, stageT, dt: DT, ship: { x: 7, y: 1 } };

    it('Danilo’s shot that runs into one is stopped there; one beside it flies on', () => {
      const into = launch('stroke', { x: chunk.at.x, y: chunk.at.y - chunk.radius }, { x: 0, y: 18 });
      const past = launch('stroke', { x: chunk.at.x + chunk.radius + 1, y: chunk.at.y }, { x: 0, y: 18 });
      const events: FlightEvent[] = [];
      const out = stepHazard(FLIGHT_HOME, { ...frame, shots: [into, past], incoming: [], events });
      expect(out.shots).toEqual([past]);
      expect(events).toEqual([{ type: 'blocked', at: { x: into.x, y: into.y }, by: 'danilo' }]);
    });

    it('an enemy’s shot, soft or spiky or thrown, is stopped there too', () => {
      const shots = (['soft', 'spiky', 'crate'] as const).map((kind) =>
        launch(kind, { x: chunk.at.x, y: chunk.at.y + chunk.radius }, { x: 0, y: -5 })
      );
      const events: FlightEvent[] = [];
      const out = stepHazard(FLIGHT_HOME, { ...frame, shots: [], incoming: shots, events });
      expect(out.incoming).toEqual([]);
      expect(events.map((event) => event.type === 'blocked' && event.by)).toEqual(['enemy', 'enemy', 'enemy']);
    });

    it('in the flight, a chunk between Danilo and an enemy shot takes it: no hit', () => {
      const at = chunk.at;
      const below = { x: at.x, y: 2 };
      const flight = {
        ...inTheWrecks(stageT, below),
        incoming: [launch('spiky', { x: at.x, y: at.y + 3 }, { x: 0, y: -7 })]
      };
      const { flight: after, events } = fly(flight, 2.5);
      expect(events.some((event) => event.type === 'blocked')).toBe(true);
      expect(events.some((event) => event.type === 'hit')).toBe(false);
      expect(after.hurt.hits).toBe(0);
      // And without the chunk, the same shot lands.
      const open = fly({ ...flight, wave: 0, stageT: 0 }, 2.5);
      expect(open.events.some((event) => event.type === 'hit')).toBe(true);
    });

    it('shooting one does nothing to it: chunks have no state, only the stage clock moves them', () => {
      const shooting = holdFire(FLIGHT_HOME);
      const ship = { x: chunk.at.x, y: 1 };
      const { events } = fly(inTheWrecks(stageT, ship, shooting), 1, shooting);
      expect(events.some((event) => event.type === 'blocked' && event.by === 'danilo')).toBe(true);
      expect(chunksSeen(FLIGHT_HOME, { wave: WRECKS, stageT: stageT + 1 })).toHaveLength(
        chunksSeen(FLIGHT_HOME, { wave: WRECKS, stageT }).length
      );
    });
  });

  it('touching one is a hit (bumped), once in a hit’s grace however long he stays in it', () => {
    // Chunk 0 as it reaches the band: Danilo parked where it'll drift through him.
    const stageT = CHUNKS.chunks[0].delay + (FLIGHT_HOME.field.depth + CHUNKS.enter - 6) / CHUNKS.speed;
    const at = chunkAt(FLIGHT_HOME, CHUNKS, 0, stageT)!;
    const { flight, events } = fly(inTheWrecks(stageT, { x: at.x, y: 4 }), FLIGHT_HOME.ship.grace * 0.9);
    expect(events.some((event) => event.type === 'bumped')).toBe(true);
    expect(events.filter((event) => event.type === 'hit')).toHaveLength(1);
    expect(flight.hurt.hits).toBeGreaterThan(0.5);
  });
});

describe('the stage clock (#275)', () => {
  it('runs on through a stage’s waves, and starts over at the next stage and at Try again', () => {
    let flight = startFlight(SHIP_SKIPPED, QUIET, WRECKS);
    flight = fly(flight, 2).flight;
    expect(flight.stageT).toBeCloseTo(2);
    // Its first wave done (every drone popped): the next wave, the clock running on.
    flight = fly({ ...flight, drones: flight.drones.map(() => 1) }, 0.5).flight;
    expect(flight.wave).toBe(WRECKS + 1);
    expect(flight.stageT).toBeCloseTo(2.5);
    expect(tryAgain({ ...flight, phase: 'downed' }, QUIET).stageT).toBe(0);
    expect(nextStage({ ...flight, phase: 'results' }, QUIET).stageT).toBe(0);
  });
});

describe('the light nebula (#275)', () => {
  const lightsIn = (wave: number) => waveIn(FLIGHT_HOME, wave).searchlight.cone.range;
  const escortLights = runOf(FLIGHT_HOME).findIndex(({ stage, kind }) => stage === 3 && kind === 'searchlight');

  it('only in stage 4, and parted for the mothership’s fight (#243)', () => {
    runOf(FLIGHT_HOME).forEach(({ stage, kind }, wave) =>
      expect(hazardOf(FLIGHT_HOME, wave)?.kind === 'nebula').toBe(stage === 3 && kind !== 'mothership')
    );
  });

  it('the searchlights’ cones see less far in it', () => {
    const nebula = hazardOf(FLIGHT_HOME, ESCORTS);
    if (nebula?.kind !== 'nebula') throw new Error('no nebula');
    expect(lightsIn(escortLights)).toBeCloseTo(FLIGHT_HOME.searchlight.cone.range * nebula.searchlights);
    expect(lightsIn(firstWave(FLIGHT_HOME, 'searchlight'))).toBe(FLIGHT_HOME.searchlight.cone.range);
  });

  it('low in the band, under a searchlight, its cone can’t reach him in the nebula; out of it, it can', () => {
    const parked = (wave: number, x: number) => ({
      ...startFlight(SHIP_SKIPPED, QUIET, wave),
      ship: { x, y: FLIGHT_HOME.ship.band.y0 }
    });
    const beamed = (events: FlightEvent[]) => events.some((event) => event.type === 'beamed');
    const nebula = fly(parked(escortLights, -2), 20);
    expect(nebula.flight.searchlights.every(({ alert }) => alert === 0)).toBe(true);
    expect(beamed(nebula.events)).toBe(false);
    expect(beamed(fly(parked(firstWave(FLIGHT_HOME, 'searchlight'), 0), 20).events)).toBe(true);
  });

  it('dims Danilo’s view past where he sees clearly, never hides it, and never his band', () => {
    const sight = sightOf(FLIGHT_HOME, ESCORTS)!;
    expect(sight.dim).toBeLessThanOrEqual(0.5);
    expect(sight.clear).toBeGreaterThan(FLIGHT_HOME.ship.band.y1 + 4);
    expect(dimAt(FLIGHT_HOME, ESCORTS, FLIGHT_HOME.ship.band.y1)).toBe(0);
    expect(dimAt(FLIGHT_HOME, ESCORTS, FLIGHT_HOME.field.depth)).toBeCloseTo(sight.dim);
    expect(dimAt(FLIGHT_HOME, ESCORTS, 100)).toBeCloseTo(sight.dim);
    expect(sightOf(FLIGHT_HOME, WRECKS)).toBeNull();
    expect(dimAt(FLIGHT_HOME, WRECKS, FLIGHT_HOME.field.depth)).toBe(0);
  });
});
