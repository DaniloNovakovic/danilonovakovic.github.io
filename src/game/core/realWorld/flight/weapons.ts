import type { FlightPlan, Vec, WeaponLevel, WeaponName } from './flightPlan';
import { powerUpSeenAt } from './powerUps';
import { launch, type Projectile } from './projectiles';

/**
 * Danilo's weapons (#278): the stun blaster he starts with, and the mop
 * sweep, the coffee drip and the searchlight lance he picks up on the way.
 * Each is data (`plan.weapons`: its volley at each level, its pace, heat and
 * damage, a spray's sway, a beam's ramp); this one trigger fires any of
 * them, onto the flight's one list of shots (`projectiles.ts`). A new weapon
 * is a new definition, not a new branch here.
 *
 * Kept through the run: a hit takes the held one down a level (never below
 * 1); Try again starts with what he had at the checkpoint. A knocked-out
 * ship drops one now and then (`plan.arsenal`): the stage's weapon on offer
 * (#280) until he has it, then the ones he has, in turn; picked up, it's
 * his, or a level up if it already was.
 */

/** The weapons in their slots, 1 to 4 (the keys, the chips). */
export const WEAPONS: readonly WeaponName[] = ['stun', 'mop', 'drip', 'lance'];
export type { WeaponName };

/** A weapon drifting down the field, as a power-up does: which, where it was let go, how many seconds ago. */
export interface WeaponDrop {
  weapon: WeaponName;
  from: Vec;
  age: number;
}

export interface Arsenal {
  /** The weapon in his hands. */
  held: WeaponName;
  /** Each weapon's level, 1 to 3; 0, not his yet. */
  levels: Readonly<Record<WeaponName, number>>;
  /** Volleys fired with the held weapon: where its sway has got to. */
  volleys: number;
  /** Seconds the trigger's been firing without a break: a beam's ramp. */
  steady: number;
  /** Knock-outs this wave (the first, then every `every`th, drops one), and drops so far (whose turn in `order`). */
  knockOuts: number;
  dealt: number;
  drops: readonly WeaponDrop[];
}

export type WeaponEvent =
  | { type: 'weaponDropped'; weapon: WeaponName; at: Vec }
  /** Picked up: his at `level` (1, a new one, in his hands), or a level up. */
  | { type: 'armed'; weapon: WeaponName; level: number }
  | { type: 'switched'; weapon: WeaponName }
  /** A hit took the held one down to `level`. */
  | { type: 'levelLost'; weapon: WeaponName; level: number };

/** What switches the weapon this frame: a slot picked (a number key, a chip), or the next or last one he has (Q/E, the wheel). */
export interface WeaponInput {
  pick?: WeaponName | null;
  cycle?: number;
}

/** As the run starts: the stun blaster at level 1, nothing else. */
export const startArsenal = (): Arsenal => ({
  held: 'stun',
  levels: { stun: 1, mop: 0, drip: 0, lance: 0 },
  volleys: 0,
  steady: 0,
  knockOuts: 0,
  dealt: 0,
  drops: []
});

/** `arsenal` as a wave starts from it (the next one, or a Try again): what he holds and has, nothing drifting, the count started again. */
export const arsenalForWave = (arsenal: Arsenal): Arsenal => ({
  ...arsenal,
  volleys: 0,
  steady: 0,
  knockOuts: 0,
  drops: []
});

/** The held weapon at its level. */
export function levelOf({ weapons }: FlightPlan, { held, levels }: Pick<Arsenal, 'held' | 'levels'>): WeaponLevel {
  const { levels: each } = weapons[held];
  return each[Math.min(each.length, Math.max(1, levels[held])) - 1];
}

/** The weapons he has, in slot order. */
export const owned = ({ levels }: Pick<Arsenal, 'levels'>) => WEAPONS.filter((weapon) => levels[weapon] > 0);

/** A weapon picked by its slot, or the next or last he has: in his hands, its sway and ramp from the start. */
export function switchWeapon(
  arsenal: Arsenal,
  { pick, cycle }: WeaponInput,
  events: { push(e: WeaponEvent): unknown }
) {
  let held = arsenal.held;
  if (pick && arsenal.levels[pick] > 0) held = pick;
  else if (cycle) {
    const have = owned(arsenal);
    held = have[(have.indexOf(held) + Math.sign(cycle) + have.length) % have.length];
  }
  if (held === arsenal.held) return arsenal;
  events.push({ type: 'switched', weapon: held });
  return { ...arsenal, held, volleys: 0, steady: 0 };
}

/**
 * The held weapon's next volley from `nose`: each shot of its level, turned
 * by its sway, at its speed, landing its damage (more, the longer a ramping
 * one's been held), once for each of `muzzles` (across from the nose: the
 * wide stun's three).
 */
export function volley(plan: FlightPlan, arsenal: Arsenal, nose: Vec, muzzles: readonly number[]): Projectile[] {
  const weapon = plan.weapons[arsenal.held];
  const level = levelOf(plan, arsenal);
  const sway = weapon.sway?.length ? weapon.sway[arsenal.volleys % weapon.sway.length] : 0;
  const ramp = weapon.ramp ? Math.min(weapon.ramp.most, weapon.ramp.per * arsenal.steady) : 0;
  const damage = level.damage * (1 + ramp);
  return muzzles.flatMap((across) =>
    level.shots.map((shot) => {
      const angle = shot.angle + sway;
      const speed = shot.speed * plan.blaster.speed;
      const from = { x: nose.x + across + (shot.dx ?? 0), y: nose.y };
      return { ...launch(shot.kind, from, { x: Math.sin(angle) * speed, y: Math.cos(angle) * speed }), damage };
    })
  );
}

/** The ships that drop a weapon as they go, by the event that says so. */
const KNOCK_OUTS = new Set(['popped', 'knockedOut', 'searchlightOut', 'bossOut', 'launchPopped']);

/** What a frame of the flight lends the arsenal: the clock, Danilo, whether the trigger fired, whether he was hit, and this frame's events so far. */
export interface ArsenalFrame {
  /** The weapon the stage has on offer (#280); null, none: drops are level-ups. */
  offer: WeaponName | null;
  dt: number;
  ship: Vec;
  firing: boolean;
  hit: boolean;
  events: Array<{ type: string; at?: Vec } | WeaponEvent>;
}

/** A drop picked up: a new weapon his, in his hands, at level 1; one he has, a level up (3 at most). */
function pickUp(plan: FlightPlan, arsenal: Arsenal, weapon: WeaponName, events: ArsenalFrame['events']): Arsenal {
  const was = arsenal.levels[weapon];
  const level = Math.min(plan.weapons[weapon].levels.length, was + 1);
  events.push({ type: 'armed', weapon, level });
  const levels = { ...arsenal.levels, [weapon]: level };
  return was ? { ...arsenal, levels } : { ...arsenal, levels, held: weapon, volleys: 0, steady: 0 };
}

/** Drops drift on: gone past Danilo's end; those touching the ship picked up. */
function drift(plan: FlightPlan, arsenal: Arsenal, { dt, ship, events }: ArsenalFrame) {
  let next = arsenal;
  const drops: WeaponDrop[] = [];
  for (const drop of arsenal.drops) {
    const aged = { ...drop, age: drop.age + dt };
    const at = powerUpSeenAt(plan, aged);
    if (at.y < plan.powerUps.gone) continue;
    if (Math.hypot(at.x - ship.x, at.y - ship.y) < plan.ship.radius + plan.powerUps.radius)
      next = pickUp(plan, next, drop.weapon, events);
    else drops.push(aged);
  }
  return { ...next, drops };
}

/**
 * Which weapon drops next: the stage's on offer while he hasn't got it (and
 * none is drifting down already); otherwise the next of those he has, in
 * turn. `dealt`: how many turns of those have gone, after it.
 */
function nextDrop(arsenal: Arsenal, drops: readonly WeaponDrop[], offer: WeaponName | null, dealt: number) {
  const offered = offer && arsenal.levels[offer] === 0 && !drops.some(({ weapon }) => weapon === offer);
  if (offered) return { weapon: offer, dealt };
  const have = owned(arsenal);
  return { weapon: have[dealt % have.length], dealt: dealt + 1 };
}

/** Each knock-out this frame counts; the first of the wave, and every `every`th after, drops a weapon (`nextDrop`) where it went. */
function deal(plan: FlightPlan, arsenal: Arsenal, { offer, events }: ArsenalFrame): Arsenal {
  const { every } = plan.arsenal;
  let { knockOuts, dealt } = arsenal;
  const drops = [...arsenal.drops];
  for (const event of events.slice()) {
    if (!KNOCK_OUTS.has(event.type) || !('at' in event) || !event.at) continue;
    knockOuts += 1;
    const due = knockOuts === 1 || (knockOuts - 1) % every === 0;
    if (!due || drops.length >= plan.most.drops) continue;
    const next = nextDrop(arsenal, drops, offer, dealt);
    const { weapon } = next;
    dealt = next.dealt;
    drops.push({ weapon, from: { ...event.at }, age: 0 });
    events.push({ type: 'weaponDropped', weapon, at: { ...event.at } });
  }
  return { ...arsenal, knockOuts, dealt, drops };
}

/** A hit takes the held weapon down a level, never below 1. */
function loseLevel(arsenal: Arsenal, events: ArsenalFrame['events']): Arsenal {
  const level = arsenal.levels[arsenal.held];
  if (level <= 1) return arsenal;
  events.push({ type: 'levelLost', weapon: arsenal.held, level: level - 1 });
  return { ...arsenal, levels: { ...arsenal.levels, [arsenal.held]: level - 1 } };
}

/**
 * One frame of the arsenal: a beam's ramp builds while the trigger fires
 * (and is gone when it stops); drops drift down (gone past Danilo's end) and
 * those touching the ship are picked up; each knock-out counts, and the
 * first of the wave and every `every`th after drops a weapon (`nextDrop`)
 * (one drop per ship, never more than the view draws); a hit takes the held
 * weapon down a level, never below 1.
 */
export function stepArsenal(plan: FlightPlan, arsenal: Arsenal, frame: ArsenalFrame) {
  const ramped = { ...arsenal, steady: frame.firing ? arsenal.steady + frame.dt : 0 };
  const dealt = deal(plan, drift(plan, ramped, frame), frame);
  return frame.hit ? loseLevel(dealt, frame.events) : dealt;
}
