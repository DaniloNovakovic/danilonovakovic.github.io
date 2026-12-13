import type { FlightPlan, ProjectileKind, Vec } from './flightPlan';

/**
 * Everything that flies (#279): the one projectile system the flight's
 * shots go through, Danilo's and the enemies' alike. A projectile is plain
 * data: what kind it is (its rule in `plan.projectiles`: size, whether
 * Danilo's shots stun it, whether it falls, how many may fly), where, how
 * fast, how old, and whether it's still turning after Danilo. The flight
 * keeps one list of each side's (`Flight.shots`, `Flight.incoming`); this
 * flies them, launches them and says what they meet. Enemy patterns
 * (`patterns.ts`) launch onto the incoming list; weapons (#278) launch onto
 * Danilo's. Neither needs a list or a step of its own.
 */
export interface Projectile extends Vec {
  kind: ProjectileKind;
  vx: number;
  vy: number;
  /** Seconds since it was launched. */
  age: number;
  /** It turns after Danilo up to `turn` radians a second, for `homes` seconds more; 0, it flies straight. */
  turn: number;
  homes: number;
  /** How hard it lands (Danilo's, #278: his weapon's damage); unset, 1. */
  damage?: number;
}

/** A fresh projectile of `kind` from `from` at `velocity` (metres a second; `y` up the field); turning after Danilo, with `homing`. */
export function launch(
  kind: ProjectileKind,
  from: Vec,
  velocity: Vec,
  homing: { turn: number; homes: number } = { turn: 0, homes: 0 }
): Projectile {
  return { kind, x: from.x, y: from.y, vx: velocity.x, vy: velocity.y, age: 0, ...homing };
}

/** Past Danilo's end, well out to either side (where the sweep's drones turn), or past the far end, it's gone. */
const GONE = { below: -1, side: 3 };

/** Turn (`vx`, `vy`) toward `to` by at most `most` radians, keeping its speed. */
function turnToward({ x, y, vx, vy }: Projectile, to: Vec, most: number): Vec {
  const heading = Math.atan2(vy, vx);
  const want = Math.atan2(to.y - y, to.x - x);
  const off = Math.atan2(Math.sin(want - heading), Math.cos(want - heading));
  const angle = heading + Math.max(-most, Math.min(most, off));
  const speed = Math.hypot(vx, vy);
  return { x: Math.cos(angle) * speed, y: Math.sin(angle) * speed };
}

/**
 * `list` flown `dt` seconds on: each one moves, a falling one falls faster,
 * a homing one turns after `ship` while it still homes; anything that's left
 * the field, or outlived its `life`, is gone.
 */
export function flyProjectiles(
  { field, projectiles: rules }: FlightPlan,
  list: readonly Projectile[],
  ship: Vec,
  dt: number
): Projectile[] {
  const flown: Projectile[] = [];
  for (const p of list) {
    const homing = p.homes > 0 && p.turn > 0;
    const velocity = homing ? turnToward(p, ship, p.turn * dt) : { x: p.vx, y: p.vy };
    const vy = velocity.y - rules[p.kind].fall * dt;
    const next: Projectile = {
      ...p,
      x: p.x + velocity.x * dt,
      y: p.y + vy * dt,
      vx: velocity.x,
      vy,
      age: p.age + dt,
      homes: Math.max(0, p.homes - dt)
    };
    const spent = next.age > (rules[p.kind].life ?? Infinity);
    const onField =
      !spent && next.y >= GONE.below && next.y <= field.depth && Math.abs(next.x) <= field.width / 2 + GONE.side;
    if (onField) flown.push(next);
  }
  return flown;
}

/**
 * Put `more` onto `list` while there's room for each kind (`most`): what
 * doesn't fit doesn't fly. Returns how many did.
 */
export function addProjectiles(plan: FlightPlan, list: Projectile[], more: readonly Projectile[]) {
  let added = 0;
  for (const p of more) {
    const flying = list.reduce((n, each) => n + (each.kind === p.kind ? 1 : 0), 0);
    if (flying >= plan.projectiles[p.kind].most) continue;
    list.push(p);
    added += 1;
  }
  return added;
}

/**
 * Whether `p`, flown `dt` seconds this frame, passed within `reach` of `at`
 * on the way: its whole path this frame counts, so a fast shot can't skip
 * over something between two frames.
 */
export function meets(p: Projectile, at: Vec, reach: number, dt: number) {
  const fromX = p.x - p.vx * dt;
  const fromY = p.y - p.vy * dt;
  const dx = p.x - fromX;
  const dy = p.y - fromY;
  const length = dx * dx + dy * dy;
  const along = length > 0 ? Math.max(0, Math.min(1, ((at.x - fromX) * dx + (at.y - fromY) * dy) / length)) : 1;
  return Math.hypot(at.x - (fromX + dx * along), at.y - (fromY + dy * along)) < reach;
}
