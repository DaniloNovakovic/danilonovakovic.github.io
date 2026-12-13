import { describe, expect, it } from 'vitest';
import {
  SHIP_SKIPPED,
  startFlight,
  stepFlight,
  tryAgain,
  type Flight,
  type FlightEvent,
  type FlightInput
} from './flight';
import { FLIGHT_HOME, slotAt, type FlightPlan, type WeaponName } from './flightPlan';
import { holdFire } from './patterns';
import { launch, type Projectile } from './projectiles';
import { levelOf, startArsenal, volley, WEAPONS, type Arsenal } from './weapons';
import { firstWave } from './stages';

const DT = 1 / 60;
const STILL: FlightInput = { keys: { x: 0, y: 0 }, drag: { x: 0, y: 0 }, fire: false, auto: false };
const FIRING: FlightInput = { ...STILL, fire: true };
/** Nothing shoots back. */
const QUIET: FlightPlan = holdFire(FLIGHT_HOME);
const FORMATION = firstWave(FLIGHT_HOME, 'formation');
const { weapons, blaster } = FLIGHT_HOME;

/** `flight` with `weapon` in his hands at `level` (and the stun blaster, as ever). */
function holding(flight: Flight, weapon: WeaponName, level: number, more: Partial<Arsenal> = {}): Flight {
  const arsenal: Arsenal = {
    ...flight.arsenal,
    held: weapon,
    levels: { ...flight.arsenal.levels, [weapon]: level },
    ...more
  };
  return { ...flight, arsenal };
}

function fly(flight: Flight, seconds: number, input = STILL, plan = QUIET) {
  let now = flight;
  const events: FlightEvent[] = [];
  for (let t = 0; t < seconds - 1e-9; t += DT) {
    const step = stepFlight(plan, now, input, DT);
    now = step.flight;
    events.push(...step.events);
  }
  return { flight: now, events };
}

const heading = ({ vx, vy }: Projectile) => Math.atan2(vx, vy);
const fired = (events: FlightEvent[]) => events.filter(({ type }) => type === 'fired');

describe.each(WEAPONS)('the %s', (weapon) => {
  describe.each([1, 2, 3])('at level %i', (level) => {
    const plan = weapons[weapon].levels[level - 1];

    it('fires its volley: each shot its kind, its way, at its speed, landing its damage', () => {
      const start = holding(startFlight(SHIP_SKIPPED, QUIET), weapon, level);
      const { flight, events } = fly(start, DT, FIRING);
      expect(fired(events)).toEqual([{ type: 'fired', weapon }]);
      expect(flight.shots).toHaveLength(plan.shots.length);
      const sway = weapons[weapon].sway?.[0] ?? 0;
      flight.shots.forEach((shot, i) => {
        expect(shot.kind).toBe(plan.shots[i].kind);
        expect(heading(shot)).toBeCloseTo(plan.shots[i].angle + sway, 9);
        expect(Math.hypot(shot.vx, shot.vy)).toBeCloseTo(plan.shots[i].speed * blaster.speed, 9);
        expect(shot.damage).toBeCloseTo(plan.damage, 9);
      });
    });

    it('fires again every `pace` times the blaster’s `every` (to the frame)', () => {
      const start = holding(startFlight(SHIP_SKIPPED, QUIET), weapon, level);
      const { events } = fly(start, 2, FIRING);
      // Each wait a whole number of frames (the trigger never fires twice in one).
      const frames = Math.ceil((plan.pace * blaster.every) / DT - 1e-6);
      expect(fired(events).length).toBe(1 + Math.floor((2 / DT - 1) / frames));
    });

    it('lands its damage on a saucer: struck that much', () => {
      const start = holding(startFlight(SHIP_SKIPPED, QUIET, FORMATION), weapon, level);
      const staged: Flight = { ...start, t: 20, nextDive: Infinity };
      const at = slotAt(QUIET.formation, 0, staged.t + DT);
      const shot = { ...launch(plan.shots[0].kind, { x: at.x, y: at.y - 0.05 }, { x: 0, y: 1 }), damage: plan.damage };
      const { flight } = stepFlight(QUIET, { ...staged, shots: [shot] }, STILL, DT);
      expect(flight.saucers[0].hits).toBeCloseTo(plan.damage, 9);
    });

    it('a hit takes it down a level, never below 1', () => {
      const start = holding(startFlight(SHIP_SKIPPED, QUIET), weapon, level);
      const bolt = launch('spiky', start.ship, { x: 0, y: -1 });
      const { flight, events } = stepFlight(QUIET, { ...start, incoming: [bolt] }, STILL, DT);
      expect(events).toContainEqual({ type: 'hit' });
      expect(flight.arsenal.levels[weapon]).toBe(Math.max(1, level - 1));
      if (level > 1) expect(events).toContainEqual({ type: 'levelLost', weapon, level: level - 1 });
      else expect(events.some(({ type }) => type === 'levelLost')).toBe(false);
    });
  });

  it('picked up again, it goes up a level, to 3 at most', () => {
    for (const [from, to] of [
      [1, 2],
      [2, 3],
      [3, 3]
    ]) {
      const start = holding(startFlight(SHIP_SKIPPED, QUIET), weapon, from, {
        drops: [{ weapon, from: { x: 0, y: 2 }, age: 0 }]
      });
      const { flight, events } = stepFlight(QUIET, start, STILL, DT);
      expect(flight.arsenal.levels[weapon]).toBe(to);
      expect(events).toContainEqual({ type: 'armed', weapon, level: to });
      expect(flight.arsenal.drops).toHaveLength(0);
    }
  });
});

describe('each weapon plays its own way', () => {
  it('the stun blaster: one straight shot, fanned into three from level 2', () => {
    const one = volley(FLIGHT_HOME, startArsenal(), { x: 0, y: 2 }, [0]);
    expect(one.map(heading)).toEqual([0]);
    const three = volley(
      FLIGHT_HOME,
      { ...startArsenal(), levels: { ...startArsenal().levels, stun: 2 } },
      { x: 0, y: 2 },
      [0]
    );
    expect(three).toHaveLength(3);
    expect(new Set(three.map(heading)).size).toBe(3);
  });

  it('the mop: a wide arc, gone before it’s halfway up the field, hitting harder than the blaster', () => {
    const level = weapons.mop.levels[0];
    const angles = level.shots.map(({ angle }) => angle);
    expect(Math.max(...angles) - Math.min(...angles)).toBeGreaterThan(1);
    expect(level.damage).toBeGreaterThan(weapons.stun.levels[0].damage);
    const start = holding(startFlight(SHIP_SKIPPED, QUIET), 'mop', 1);
    const first = fly(start, DT, FIRING).flight;
    const swipes = first.shots.filter(({ kind }) => kind === 'swipe');
    expect(swipes).toHaveLength(level.shots.length);
    const reach = FLIGHT_HOME.projectiles.swipe.life! * level.shots[0].speed * blaster.speed;
    expect(reach).toBeLessThan(FLIGHT_HOME.field.depth / 2);
    const later = fly({ ...first, reload: Infinity }, FLIGHT_HOME.projectiles.swipe.life! + DT).flight;
    expect(later.shots).toHaveLength(0);
  });

  it('the coffee drip: fast and weak, each volley turned a little differently (a spray)', () => {
    const level = weapons.drip.levels[0];
    expect(level.pace).toBeLessThan(weapons.stun.levels[0].pace);
    expect(level.damage).toBeLessThan(weapons.stun.levels[0].damage);
    const start = holding(startFlight(SHIP_SKIPPED, QUIET), 'drip', 1);
    const { flight } = fly(start, 1, FIRING);
    const turns = new Set(flight.shots.map((shot) => heading(shot).toFixed(6)));
    expect(turns.size).toBeGreaterThan(level.shots.length * 3);
  });

  it('the searchlight lance: a beam held on lands harder the longer it’s held, up to its most; let go, it starts again', () => {
    const { ramp, levels } = weapons.lance;
    const start = holding(startFlight(SHIP_SKIPPED, QUIET), 'lance', 1);
    const damageAfter = (seconds: number, flight = start) => {
      const held = fly(flight, seconds, FIRING).flight;
      const newest = held.shots.reduce((a, b) => (a.age <= b.age ? a : b));
      return { held, damage: newest.damage! };
    };
    const early = damageAfter(DT).damage;
    const second = damageAfter(1).damage;
    expect(early).toBeCloseTo(levels[0].damage, 9);
    expect(second).toBeGreaterThan(early * 1.8);
    const longHeld = { ...start.arsenal, held: 'lance' as const, steady: 60 };
    const [most] = volley(FLIGHT_HOME, longHeld, start.ship, [0]);
    expect(most.damage).toBeCloseTo(levels[0].damage * (1 + ramp!.most), 9);
    const letGo = fly(damageAfter(1).held, 0.1, STILL).flight;
    expect(letGo.arsenal.steady).toBe(0);
  });
});

describe('the arsenal (#278)', () => {
  it('starts with the stun blaster alone, at level 1', () => {
    const { arsenal } = startFlight();
    expect(arsenal.held).toBe('stun');
    expect(arsenal.levels).toEqual({ stun: 1, mop: 0, drip: 0, lance: 0 });
    expect(levelOf(FLIGHT_HOME, arsenal)).toBe(weapons.stun.levels[0]);
  });

  it('a new weapon picked up is his at level 1, in his hands', () => {
    const start = startFlight(SHIP_SKIPPED, QUIET);
    const dropped = {
      ...start,
      arsenal: { ...start.arsenal, drops: [{ weapon: 'mop' as const, from: start.ship, age: 0 }] }
    };
    const { flight, events } = stepFlight(QUIET, dropped, STILL, DT);
    expect(flight.arsenal.held).toBe('mop');
    expect(flight.arsenal.levels.mop).toBe(1);
    expect(events).toContainEqual({ type: 'armed', weapon: 'mop', level: 1 });
  });

  it("the first knock-out of a wave drops the stage's weapon on offer, then every `every`th drops one he has", () => {
    const plan = { ...QUIET, arsenal: { ...QUIET.arsenal, every: 3 } };
    // The sweep, the blaster on by itself, the ship parked out of the drops' way.
    const start = { ...startFlight(SHIP_SKIPPED, plan), ship: { x: -7, y: 1 } };
    const { events } = fly(start, 60, { ...STILL, auto: true }, plan);
    const knockOuts = events.filter(({ type }) => type === 'popped').length;
    const dropped = events.flatMap((e) => (e.type === 'weaponDropped' ? [e.weapon] : []));
    expect(knockOuts).toBeGreaterThanOrEqual(7);
    // The ship parked out of the way, the offer (stage 1's mop) is never picked up: it's offered again once it's gone by.
    expect(dropped[0]).toBe(plan.stages[0].weapon);
    expect(dropped.slice(0, 3).filter((weapon) => weapon !== 'mop')).toEqual(
      dropped
        .slice(0, 3)
        .filter((weapon) => weapon !== 'mop')
        .map(() => 'stun')
    );
  });

  it('switches by slot (only to one he has) or to the next or last he has, round and round', () => {
    const start = holding(startFlight(SHIP_SKIPPED, QUIET), 'stun', 1, {
      levels: { stun: 1, mop: 0, drip: 2, lance: 1 }
    });
    const step = (flight: Flight, input: Partial<FlightInput>) => stepFlight(QUIET, flight, { ...STILL, ...input }, DT);
    expect(step(start, { pick: 'mop' }).flight.arsenal.held).toBe('stun');
    const picked = step(start, { pick: 'drip' });
    expect(picked.flight.arsenal.held).toBe('drip');
    expect(picked.events).toContainEqual({ type: 'switched', weapon: 'drip' });
    expect(step(start, { cycle: 1 }).flight.arsenal.held).toBe('drip');
    expect(step(start, { cycle: -1 }).flight.arsenal.held).toBe('lance');
    const last = holding(start, 'lance', 1);
    expect(step(last, { cycle: 1 }).flight.arsenal.held).toBe('stun');
  });

  it('kept from wave to wave; Try again starts with what he had at the checkpoint', () => {
    const start = holding(startFlight(SHIP_SKIPPED, QUIET, FORMATION), 'mop', 2);
    const began = { ...start, checkpoint: { ...start.checkpoint, arsenal: start.arsenal } };
    const lost = holding(began, 'mop', 1, { levels: { ...began.arsenal.levels, mop: 1, lance: 1 } });
    const again = tryAgain({ ...lost, phase: 'downed' }, QUIET);
    expect(again.arsenal.held).toBe('mop');
    expect(again.arsenal.levels).toEqual(began.arsenal.levels);
  });

  it('coffee speeds up whatever weapon he holds', () => {
    const { coffee } = FLIGHT_HOME.powerUps;
    const mop = holding(startFlight(SHIP_SKIPPED, QUIET), 'mop', 1);
    const boosted = { ...mop, powerUps: { ...mop.powerUps, left: { ...mop.powerUps.left, coffee: 30 } } };
    const pace = weapons.mop.levels[0].pace * blaster.every;
    expect(fired(fly(boosted, 2, FIRING).events).length).toBe(1 + Math.floor(2 / (pace * coffee.pace) - 1e-6));
    expect(fired(fly(mop, 2, FIRING).events).length).toBe(1 + Math.floor(2 / pace - 1e-6));
  });
});
