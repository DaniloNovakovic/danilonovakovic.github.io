import type { FlightEvent } from './flight';
import type { FlightPlan, PowerUpKind, PowerUpPlan, Vec } from './flightPlan';

/**
 * Power-ups (#242). A popped drone or a knocked-out saucer sometimes drops
 * one where it went: a cup of coffee (rapid fire), the drone buddy (the
 * second drone from the freight lift, circling Danilo and sweeping up enemy
 * shots), the wide stun (three shots abreast) or a hull patch (one hit
 * repaired). It drifts down the field and is picked up by touching it.
 *
 * Wired into `stepFlight` by one call. What the effects change there (how
 * often the blaster fires, how many shots abreast, the hit meter's repair,
 * the enemy shots the buddy swept up) comes back as values; `stepFlight` has
 * no branch for any of them.
 */

export type { PowerUpKind };
export const POWER_UP_KINDS: readonly PowerUpKind[] = ['coffee', 'buddy', 'wide', 'patch'];

/** A power-up drifting down: what it is, where it was let go, and how many seconds ago. */
export interface Drop {
  kind: PowerUpKind;
  from: Vec;
  age: number;
}

export interface PowerUps {
  /** The drops' random, where it has got to (`seededRandom`'s state, kept in the flight). */
  seed: number;
  /** The kinds still to come before all four have dropped (then the bag fills again). */
  bag: readonly PowerUpKind[];
  drops: readonly Drop[];
  /** Seconds left of each effect; 0, off. */
  left: Readonly<Record<PowerUpKind, number>>;
}

export type PowerUpEvent =
  | { type: 'dropped'; kind: PowerUpKind; at: Vec }
  | { type: 'pickedUp'; kind: PowerUpKind }
  | { type: 'swept'; at: Vec };

const OFF: Record<PowerUpKind, number> = { coffee: 0, buddy: 0, wide: 0, patch: 0 };

/** As a wave starts from scratch (a run, or a Try again): nothing dropped, nothing on. */
export const startPowerUps = ({ seed }: PowerUpPlan, wave: number): PowerUps => ({
  seed: (seed + wave) >>> 0,
  bag: POWER_UP_KINDS,
  drops: [],
  left: OFF
});

/** One draw of `seededRandom` (toon.ts), its state passed in and handed back. */
function draw(seed: number): { value: number; seed: number } {
  const next = (seed + 0x6d2b79f5) >>> 0;
  let t = Math.imul(next ^ (next >>> 15), next | 1);
  t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
  return { value: ((t ^ (t >>> 14)) >>> 0) / 4294967296, seed: next };
}

/** Where `drop` is seen: straight down the field from where it was let go. */
export function powerUpSeenAt({ powerUps }: FlightPlan, { from, age }: Drop): Vec {
  return { x: from.x, y: from.y - powerUps.fall * age };
}

/**
 * Where the drone buddy is seen, and sweeps from: circling Danilo, once
 * round every `every` seconds by the time it has left; null when it isn't with him.
 */
export function buddySeenAt(
  { powerUps: { buddy } }: FlightPlan,
  { ship, powerUps }: { ship: Vec; powerUps: Pick<PowerUps, 'left'> }
): Vec | null {
  const left = powerUps.left.buddy;
  if (left <= 0) return null;
  const angle = (2 * Math.PI * left) / buddy.every;
  return { x: ship.x + buddy.orbit * Math.cos(angle), y: ship.y + buddy.orbit * Math.sin(angle) };
}

/** Which ships drop power-ups, by the event that says they went. */
const DROPS_FROM: Partial<Record<FlightEvent['type'], keyof PowerUpPlan['chance']>> = {
  popped: 'drone',
  knockedOut: 'saucer',
  searchlightOut: 'searchlight'
};

/** What a frame of the flight lends the power-ups: the clock, Danilo, the enemy shots, and this frame's events so far. */
export interface PowerUpFrame<B extends Vec> {
  dt: number;
  ship: Vec;
  bolts: readonly B[];
  spikes: readonly B[];
  /** Ships that went this frame drop power-ups; the power-ups' own events go on the end. */
  events: Array<{ type: string; at?: Vec } | PowerUpEvent>;
}

/** What the effects make of the frame, for `stepFlight` to use as they are. */
export interface PowerUpStep<B extends Vec> {
  powerUps: PowerUps;
  /** Seconds between the blaster's shots. */
  every: number;
  /** How much each volley heats the blaster, when the fire button fires it (coffee runs hotter). */
  heat: number;
  /** Where each shot of a volley leaves, across from the nose. */
  muzzles: readonly number[];
  /** Hits the hull patch repairs this frame. */
  healing: number;
  /** The enemy shots the buddy didn't sweep up. */
  bolts: B[];
  spikes: B[];
}

const ONE_MUZZLE: readonly number[] = [0];

type Events = PowerUpFrame<Vec>['events'];

/** Drops drift on: gone past Danilo's end; those touching the ship picked up, their effect on in full (a patch adds one more hit to mend). */
function pickUp(
  plan: FlightPlan,
  drops: readonly Drop[],
  ship: Vec,
  left: Record<PowerUpKind, number>,
  events: Events,
  dt: number
) {
  const { powerUps: rules } = plan;
  const kept: Drop[] = [];
  for (const drop of drops) {
    const aged = { ...drop, age: drop.age + dt };
    const at = powerUpSeenAt(plan, aged);
    if (at.y < rules.gone) continue;
    if (Math.hypot(at.x - ship.x, at.y - ship.y) >= plan.ship.radius + rules.radius) {
      kept.push(aged);
      continue;
    }
    events.push({ type: 'pickedUp', kind: drop.kind });
    left[drop.kind] = drop.kind === 'patch' ? left.patch + rules.patch.seconds : rules[drop.kind].seconds;
  }
  return kept;
}

/** Whether a ship that went from `from` drops one: one at a time, never more than the view draws, and at its chance. */
function letsGo(plan: FlightPlan, drops: readonly Drop[], from: keyof PowerUpPlan['chance'], seed: number) {
  const { powerUps: rules, most } = plan;
  if (drops.length >= most.drops || drops.some(({ age }) => age < rules.spacing)) return { dropping: false, seed };
  const chance = draw(seed);
  return { dropping: chance.value < rules.chance[from], seed: chance.seed };
}

/** Each ship that went this frame may drop one where it went; its kind dealt from the bag (all four again once it's empty). */
function deal(plan: FlightPlan, powerUps: Pick<PowerUps, 'seed' | 'bag'>, drops: Drop[], events: Events) {
  let { seed, bag } = powerUps;
  for (const event of events.slice()) {
    const from = DROPS_FROM[event.type as FlightEvent['type']];
    if (!from || !('at' in event) || !event.at) continue;
    const roll = letsGo(plan, drops, from, seed);
    seed = roll.seed;
    if (!roll.dropping) continue;
    const pick = draw(seed);
    seed = pick.seed;
    const pool = bag.length ? bag : POWER_UP_KINDS;
    const kind = pool[Math.floor(pick.value * pool.length)];
    bag = pool.filter((each) => each !== kind);
    drops.push({ kind, from: { ...event.at }, age: 0 });
    events.push({ type: 'dropped', kind, at: { ...event.at } });
  }
  return { seed, bag };
}

/** The enemy shots in `list` (each `radius` big) the buddy, if it's out, doesn't touch; those it does are swept up. */
function sweep<B extends Vec>(plan: FlightPlan, buddy: Vec | null, list: readonly B[], radius: number, events: Events) {
  if (!buddy) return [...list];
  return list.filter((bolt) => {
    if (Math.hypot(bolt.x - buddy.x, bolt.y - buddy.y) >= plan.powerUps.buddy.radius + radius) return true;
    events.push({ type: 'swept', at: { x: bolt.x, y: bolt.y } });
    return false;
  });
}

/**
 * One frame of the power-ups: the effects wear down, drops drift down (gone
 * past Danilo's end), any touching the ship are picked up, and a ship that
 * went this frame may drop one (one at a time, never more than the view
 * draws). Then the effects: the blaster's pace and spread, the patch's
 * repair, and the buddy sweeping up the enemy shots it touches.
 */
export function stepPowerUps<B extends Vec>(
  plan: FlightPlan,
  powerUps: PowerUps,
  { dt, ship, events, ...shots }: PowerUpFrame<B>
): PowerUpStep<B> {
  const { powerUps: rules } = plan;
  const was = powerUps.left;
  const left = { ...was };
  for (const kind of POWER_UP_KINDS) left[kind] = Math.max(0, was[kind] - dt);
  // Each patch repairs one hit: so long as it's on, `dt / seconds` of one a frame.
  const healing = (was.patch - left.patch) / rules.patch.seconds;
  const drops = pickUp(plan, powerUps.drops, ship, left, events, dt);
  const { seed, bag } = deal(plan, powerUps, drops, events);
  const buddy = buddySeenAt(plan, { ship, powerUps: { left } });
  const { spread } = rules.wide;
  return {
    powerUps: { seed, bag, drops, left },
    every: left.coffee > 0 ? rules.coffee.every : plan.blaster.every,
    heat: left.coffee > 0 ? rules.coffee.heat : plan.blaster.heat.perShot,
    muzzles: left.wide > 0 ? [-spread, 0, spread] : ONE_MUZZLE,
    healing,
    bolts: sweep(plan, buddy, shots.bolts, plan.bolt.radius, events),
    spikes: sweep(plan, buddy, shots.spikes, plan.spike.radius, events)
  };
}
