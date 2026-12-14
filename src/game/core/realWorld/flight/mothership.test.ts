import { describe, expect, it } from 'vitest';
import { launchAt } from './boss';
import { SHIP_SKIPPED, startFlight, stepFlight, tryAgain, type Flight, type FlightEvent } from './flight';
import { FLIGHT_HOME, type FlightPlan } from './flightPlan';
import { beamLook, beamsSeen, cycleAt, emitterAt, fromSegment, hangarAt, mothershipAt, turnedAway } from './mothership';
import { launch } from './projectiles';
import { hazardOf } from './space';
import { firstWave, runOf, stageOf } from './stages';
import { DT, flyRun, STILL } from './testPilot';
import { startArsenal } from './weapons';

const PLAN = FLIGHT_HOME;
const RULES = PLAN.mothership;
const FIGHT = firstWave(PLAN, 'mothership');
/** Holding the trigger off: only the shots a test lets go fly. */
const HOLD = { ...STILL, auto: false };
/** One cycle of its beams: showing, on, off. */
const PERIOD = RULES.beams.warn + RULES.beams.sweep + RULES.beams.rest;

/** The fight from its start, the ship where it's put, `t` seconds in (nothing stepped: a moment staged). */
const fightAt = (t: number, ship = { x: 0, y: 2 }, crewFled = false): Flight => ({
  ...startFlight({ ...SHIP_SKIPPED, crewFled }, PLAN, FIGHT),
  t,
  ship
});

/** Fly `seconds` with `input`, collecting every event. */
function fly(flight: Flight, seconds: number, input = HOLD, plan: FlightPlan = PLAN) {
  let now = flight;
  const events: FlightEvent[] = [];
  for (let t = 0; t < seconds - 1e-9 && now.phase === 'flying'; t += DT) {
    const step = stepFlight(plan, now, input, DT);
    now = step.flight;
    events.push(...step.events);
  }
  return { flight: now, events };
}

const typesOf = (events: readonly FlightEvent[]) => events.map(({ type }) => type);

/** A rest's start, well into the fight: no beams on. */
const RESTING = RULES.arrive + RULES.beams.warn + RULES.beams.sweep + 0.1;

/** One of Danilo's shots, just under `at`, flying straight up into it. */
const shotUnder = (at: { x: number; y: number }) =>
  launch('stroke', { x: at.x, y: at.y - 1.5 }, { x: 0, y: PLAN.blaster.speed });

describe('the mothership (#243), as data', () => {
  it('is stage 4’s set-piece after its escorts, the run’s last wave, a fight of its own', () => {
    const run = runOf(PLAN);
    expect(FIGHT).toBe(run.length - 1);
    expect(stageOf(PLAN, FIGHT)).toBe(3);
    expect(run[FIGHT].fight).toBe(true);
    expect(run.slice(0, FIGHT).every(({ fight }) => !fight)).toBe(true);
    // The escorts first.
    expect(run.filter(({ stage }) => stage === 3).map(({ kind }) => kind)).toEqual([
      'droneSweep',
      'formation',
      'searchlight',
      'mothership'
    ]);
  });

  it('parts the stage’s nebula: nothing veils the fight', () => {
    expect(hazardOf(PLAN, FIGHT - 1)?.kind).toBe('nebula');
    expect(hazardOf(PLAN, FIGHT)).toBeNull();
  });

  it('its emitters hang under its hull (a shot from below reaches one first), each in reach of Danilo’s band', () => {
    const { band } = PLAN.ship;
    /** The hull's underside at `x`, about its middle. */
    const underside = (x: number) =>
      Math.min(
        ...RULES.hull.map((part) =>
          Math.abs(x - part.x) < part.radius ? part.y - Math.sqrt(part.radius ** 2 - (x - part.x) ** 2) : Infinity
        )
      );
    for (const emitter of RULES.emitters) {
      expect(emitter.y - RULES.emitter.radius).toBeLessThan(underside(emitter.x));
      expect(Math.abs(emitter.x) + RULES.drift.reach).toBeLessThan(band.x1);
    }
  });
});

describe('its emitters take the shots; its hull doesn’t', () => {
  const t = RESTING;

  it('a shot on an emitter strikes it', () => {
    const at = emitterAt(PLAN, 1, t);
    const flight = { ...fightAt(t), shots: [shotUnder(at)] };
    const { flight: after, events } = fly(flight, 0.2);
    expect(after.mothership!.emitters[1]).toBe(1);
    expect(typesOf(events)).toContain('emitterStruck');
    // Struck, it's felt: pieces fly off it.
    expect(events).toContainEqual(expect.objectContaining({ type: 'debris', enemy: 'mothership', impact: 'chip' }));
  });

  it('a shot on the hull (the dome, the wings, the hangar) does nothing, and is spent', () => {
    const middle = mothershipAt(PLAN, t);
    const hangar = hangarAt(PLAN, t);
    // Between an inner emitter and an outer one, under the wing.
    const shots = [shotUnder(hangar), shotUnder({ x: middle.x + 3.3, y: middle.y - 1.1 })];
    const { flight: after, events } = fly({ ...fightAt(t), shots }, 0.4);
    expect(after.mothership!.emitters).toEqual(RULES.emitters.map(() => 0));
    expect(typesOf(events).filter((type) => type === 'deflected')).toHaveLength(2);
    expect(after.shots).toHaveLength(0);
    expect(after.score).toBe(0);
  });

  it('struck enough, an emitter goes dark, scores, and its beam goes with it', () => {
    const start = fightAt(t);
    const worn = { ...start, mothership: { ...start.mothership!, emitters: [RULES.emitter.toughness - 1, 0, 0, 0] } };
    const { flight: after, events } = fly({ ...worn, shots: [shotUnder(emitterAt(PLAN, 0, t))] }, 0.2);
    expect(typesOf(events)).toContain('emitterDark');
    expect(after.score).toBe(PLAN.knockOut.points.mothership);
    // Its beam: gone from its next turn (the even emitters' rounds).
    const next = { ...after, t: RULES.arrive + 2 * PERIOD + 0.1 };
    expect(beamsSeen(PLAN, next).map(({ emitter }) => emitter)).toEqual([2]);
    expect(after.stats.knockOuts).toBe(1);
  });

  it('every emitter dark: it gives up and turns away, its small wave out of the air, and then the story stop', () => {
    const start = fightAt(t);
    const last = RULES.emitters.map((_, i) => (i === 3 ? RULES.emitter.toughness - 1 : RULES.emitter.toughness));
    const diving = { t: t - 0.5, from: hangarAt(PLAN, t - 0.5), x: 0 };
    const worn = { ...start, mothership: { ...start.mothership!, emitters: last, launched: [diving] } };
    const { flight: turning, events } = fly({ ...worn, shots: [shotUnder(emitterAt(PLAN, 3, t))] }, 0.2);
    expect(typesOf(events)).toEqual(expect.arrayContaining(['emitterDark', 'emittersDark', 'launchPopped']));
    expect(turning.mothership!.out).not.toBeNull();
    expect(turning.mothership!.launched).toHaveLength(0);
    expect(turning.phase).toBe('flying');
    // It takes its time to turn away; then the story stop.
    const { flight: gone, events: after } = fly(turning, RULES.leaves + 0.5);
    expect(turnedAway(PLAN, gone)).toBe(true);
    expect(gone.phase).toBe('cleared');
    expect(typesOf(after)).toContain('cleared');
  });
});

describe('its tractor beams', () => {
  it('go round a cycle once it’s in: showing where they’ll come, on, off', () => {
    expect(cycleAt(PLAN, RULES.arrive / 2).phase).toBe('coming');
    expect(cycleAt(PLAN, RULES.arrive + 0.1).phase).toBe('warn');
    expect(cycleAt(PLAN, RULES.arrive + RULES.beams.warn + 0.1).phase).toBe('beams');
    expect(cycleAt(PLAN, RESTING).phase).toBe('rest');
    expect(cycleAt(PLAN, RULES.arrive + PERIOD + 0.1)).toMatchObject({ phase: 'warn', round: 1 });
    expect(beamsSeen(PLAN, fightAt(RESTING))).toEqual([]);
    expect(beamsSeen(PLAN, fightAt(RULES.arrive / 2))).toEqual([]);
    // Showing, straight down and harmless; on, they hit.
    const showing = beamsSeen(PLAN, fightAt(RULES.arrive + 0.1));
    expect(showing.map(({ emitter }) => emitter)).toEqual([0, 2]);
    expect(showing.every(({ on, from, to }) => !on && Math.abs(from.x - to.x) < 1e-9)).toBe(true);
    expect(beamsSeen(PLAN, fightAt(RULES.arrive + RULES.beams.warn + 0.1)).every(({ on }) => on)).toBe(true);
  });

  it('take turns, every other emitter’s a time round, so a resting emitter hangs over each lane to shoot', () => {
    const round = (k: number, flight = fightAt(0)) =>
      beamsSeen(PLAN, { ...flight, t: RULES.arrive + k * PERIOD + 0.1 }).map(({ emitter }) => emitter);
    expect([round(0), round(1), round(2)]).toEqual([
      [0, 2],
      [1, 3],
      [0, 2]
    ]);
    // Only the odd ones lit: they beam every time round.
    const start = fightAt(0);
    const odd = { ...start, mothership: { ...start.mothership!, emitters: [30, 0, 30, 0] } };
    expect([round(0, odd), round(1, odd)]).toEqual([
      [1, 3],
      [1, 3]
    ]);
  });

  it('a beam that touches Danilo is a hit, and pulls him up the field', () => {
    const t = RULES.arrive + RULES.beams.warn + 0.5;
    const [beam] = beamsSeen(PLAN, fightAt(t));
    const y = 2;
    const x = beam.from.x + ((beam.to.x - beam.from.x) * (beam.from.y - y)) / (beam.from.y - beam.to.y);
    const { flight: after, events } = fly(fightAt(t - DT, { x, y }), 0.6);
    expect(typesOf(events)).toEqual(expect.arrayContaining(['tractored', 'hit']));
    expect(after.hurt.hits).toBeGreaterThan(0);
    expect(after.ship.y).toBeGreaterThan(y + 1);
  });

  it('a beam showing where it’ll come doesn’t hit', () => {
    const t = RULES.arrive + 0.1;
    const [beam] = beamsSeen(PLAN, fightAt(t));
    const { events } = fly(fightAt(t, { x: beam.from.x, y: 2 }), 0.3);
    expect(typesOf(events)).not.toContain('tractored');
  });

  it('always leave a lane: at every moment, at every row of his band, a gap at least `fire.lane` wide that no beam crosses', () => {
    const { band, radius } = PLAN.ship;
    const reach = RULES.beams.width / 2 + radius;
    for (let t = RULES.arrive; t < RULES.arrive + 2 * PERIOD; t += 0.05) {
      const beams = beamsSeen(PLAN, fightAt(t)).filter(({ on }) => on);
      for (let y = band.y0; y <= band.y1; y += 0.5) {
        let widest = 0;
        let run = 0;
        for (let x = band.x0; x <= band.x1; x += 0.05) {
          const clear = beams.every(({ from, to }) => fromSegment({ x, y }, from, to) >= reach);
          run = clear ? run + 0.05 : 0;
          widest = Math.max(widest, run);
        }
        expect(widest).toBeGreaterThanOrEqual(PLAN.fire.lane);
      }
    }
  });

  it('never sweep across his band faster than he flies: a lane can be kept', () => {
    const { band, speed } = PLAN.ship;
    let fastest = 0;
    const xAt = (t: number) => {
      const [beam] = beamsSeen(PLAN, fightAt(t));
      return beam.from.x + ((beam.to.x - beam.from.x) * (beam.from.y - band.y0)) / (beam.from.y - beam.to.y);
    };
    const on = RULES.arrive + RULES.beams.warn;
    for (let t = on; t < on + RULES.beams.sweep - 0.02; t += 0.01)
      fastest = Math.max(fastest, Math.abs(xAt(t + 0.01) - xAt(t)) / 0.01);
    expect(fastest).toBeGreaterThan(0);
    expect(fastest).toBeLessThan(speed * 0.8);
    // And they sweep back and forth, the other way first every other time round.
    expect(Math.sign(beamLook(PLAN, on + 1))).toBe(-Math.sign(beamLook(PLAN, on + PERIOD + 1)));
  });
});

describe('between beams: its small waves, and the hangar scooping', () => {
  it('launches a small wave out of the hangar in each rest, at where Danilo is', () => {
    const start = fightAt(RESTING - 0.2, { x: 3, y: 2 });
    const { flight: after, events } = fly(start, RULES.launch.gap * RULES.launch.count + 0.1);
    expect(typesOf(events).filter((type) => type === 'launched')).toHaveLength(RULES.launch.count);
    const xs = after.mothership!.launched.map(({ x }) => x);
    expect(xs).toEqual(
      [3 - RULES.launch.spread, 3, 3 + RULES.launch.spread].map((x) => Math.min(x, PLAN.ship.band.x1))
    );
    // None while the beams are on.
    const beaming = fly(fightAt(RULES.arrive + RULES.beams.warn + 0.1), RULES.beams.sweep - 0.5).events;
    expect(typesOf(beaming)).not.toContain('launched');
  });

  it('its ships are crewed: one popped lets its pilot out in a bubble, which the hangar scoops back in', () => {
    const t = RESTING;
    const start = fightAt(t, { x: 6, y: 2 });
    const diving = { t: t - 0.3, from: hangarAt(PLAN, t - 0.3), x: 0 };
    const at = launchAt(PLAN, RULES, diving, t)!;
    const staged = { ...start, mothership: { ...start.mothership!, launched: [diving] }, shots: [shotUnder(at)] };
    const { flight: popped, events } = fly(staged, 0.1);
    expect(typesOf(events)).toContain('launchPopped');
    const { flight: after, events: later } = fly(popped, 4);
    expect([...events, ...later]).toContainEqual(expect.objectContaining({ type: 'scooped', what: 'bubble' }));
    expect(after.bubbles).toHaveLength(0);
    expect(after.mothership!.scooping).toHaveLength(0);
  });

  it('a launched ship that reaches Danilo is a hit', () => {
    const t = RESTING;
    const start = fightAt(t, { x: 0, y: 2 });
    const diving = { t: t - 2.5, from: hangarAt(PLAN, t - 2.5), x: 0 };
    const staged = { ...start, mothership: { ...start.mothership!, launched: [diving] } };
    const { events } = fly(staged, 1.5);
    expect(typesOf(events)).toEqual(expect.arrayContaining(['rammed', 'hit']));
  });

  it('scoops in the fled crew’s pods as they drift across, if they fled; none drift by otherwise', () => {
    // Danilo out of harm's way all along (a grace that never ends), to watch.
    const plan = { ...PLAN, ship: { ...PLAN.ship, grace: Infinity } };
    const watching = (crewFled: boolean) => ({
      ...fightAt(0, { x: -6, y: 1 }, crewFled),
      hurt: { hits: 0, sinceHit: 0 }
    });
    const seconds = RULES.pods.start + (PLAN.pods.count - 1) * RULES.pods.gap + RULES.pods.seconds;
    const fled = fly(watching(true), seconds, HOLD, plan);
    expect(fled.flight.phase).toBe('flying');
    const scooped = fled.events.filter((event) => event.type === 'scooped' && event.what === 'pod');
    expect(scooped).toHaveLength(PLAN.pods.count);
    expect(fled.flight.mothership!.pods).toHaveLength(PLAN.pods.count);
    const stayed = fly(watching(false), seconds, HOLD, plan);
    expect(stayed.events.some((event) => event.type === 'scooped' && event.what === 'pod')).toBe(false);
  });
});

describe('downed in the fight', () => {
  it('Try again starts the fight over, from its start, with the score and weapons he had as it began', () => {
    const arsenal = { ...startArsenal(), levels: { stun: 2, mop: 1, drip: 1, lance: 1 } };
    // The escorts' last moment: the searchlights all out.
    const escorts = startFlight(SHIP_SKIPPED, PLAN, FIGHT - 1, 1234, false, arsenal);
    const done = {
      ...escorts,
      searchlights: escorts.searchlights.map((light) => ({ ...light, out: { t: 0, at: { x: 0, y: 0 } } }))
    };
    const { flight: fight, events } = stepFlight(PLAN, done, HOLD, DT);
    expect(events).toContainEqual({ type: 'wave', wave: FIGHT });
    expect(fight.checkpoint).toMatchObject({ wave: FIGHT, score: 1234 });
    // Worn down, scored, then downed.
    const worn: Flight = {
      ...fight,
      t: 40,
      score: 9999,
      mothership: { ...fight.mothership!, emitters: [30, 30, 0, 0] },
      phase: 'downed'
    };
    const again = tryAgain(worn, PLAN);
    expect(again.phase).toBe('flying');
    expect(again.wave).toBe(FIGHT);
    expect(again.t).toBe(0);
    expect(again.score).toBe(1234);
    expect(again.arsenal.levels).toEqual(arsenal.levels);
    expect(again.mothership!.emitters).toEqual(RULES.emitters.map(() => 0));
  });
});

describe('a scripted pilot fights it out (#243)', () => {
  it('shoots every emitter dark, and the run’s story stop comes once it’s turned away', () => {
    const arsenal = { ...startArsenal(), levels: { stun: 1, mop: 1, drip: 1, lance: 1 } };
    const start = startFlight({ ...SHIP_SKIPPED, crewFled: true }, PLAN, FIGHT, 0, false, arsenal);
    const seen = new Set<string>();
    const run = flyRun(PLAN, { start, most: 600, watch: (_, events) => events.forEach(({ type }) => seen.add(type)) });
    console.info(`the mothership: ${Math.round(run.seconds)} s, ${run.downs} Try agains`);
    expect(run.flight.phase).toBe('cleared');
    for (const type of ['emitterDark', 'emittersDark', 'deflected', 'launched', 'scooped', 'beamsOn'])
      expect(seen).toContain(type);
  });
});
