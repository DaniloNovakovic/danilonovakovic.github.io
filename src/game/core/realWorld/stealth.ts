import type { CellCenter, Footprint, RealWorldRoom } from './labRoom';
import { distanceTo, footprintsOf, isSolidAt } from './labRoom';
import { clearAlong, hears, wayTo } from './hearing';
import {
  angleBetween,
  startPatrol,
  stepPatrol,
  turnTowards,
  walkToward,
  yawTowards,
  type Patrol,
  type Route
} from './patrol';
import type { Noise } from './throwables';

/**
 * Light and shadow (#145): the light strips throw pools of light, the dark
 * between them is where you hide. An alien sees you from far off in a pool,
 * and only right up close in the dark. Seeing you fills its alert meter,
 * quickly when you're near and lit; out of sight, the meter drains. Full is
 * caught.
 */
export const STEALTH = {
  /** How lit the darkest corner is, 0..1. */
  ambient: 0.15,
  /** Full light this close under a strip; none past `poolReach`. */
  poolCore: 1,
  poolReach: 2.3,
  /** Alert per second at the far edge of its sight, and right up close. */
  fillAtEdge: 0.6,
  fillUpClose: 2.2,
  /** Alert lost per second out of sight. */
  drain: 0.4,
  /** Past this, it stops and turns to look. */
  suspicious: 0.3,
  /** This close, it notices you whichever way it faces: you're in its way. */
  touch: 0.9,
  /** Furniture taller than this blocks a line of sight. */
  blocksSight: 1.5,
  /** Steps along a line of sight. */
  sightStep: 0.2
} as const;

export type GuardKind = 'researcher' | 'officer';

/**
 * How far each sees into full light (it scales down with the light), how
 * wide, and how quickly it makes up its mind: the officer is trained for it.
 */
export const SIGHT: Readonly<Record<GuardKind, { range: number; halfAngle: number; alertness: number }>> = {
  researcher: { range: 8, halfAngle: 0.75, alertness: 1 },
  officer: { range: 10, halfAngle: 0.65, alertness: 1.5 }
};

const smooth = (t: number) => t * t * (3 - 2 * t);

/** How lit (x, z) is, from `STEALTH.ambient` in the dark to 1 under a strip. */
export function lightAt(room: RealWorldRoom, x: number, z: number): number {
  let pool = 0;
  for (const strip of room.strips ?? []) {
    const d = Math.hypot(x - strip.x, z - strip.z);
    if (d >= STEALTH.poolReach) continue;
    const t = d <= STEALTH.poolCore ? 1 : 1 - (d - STEALTH.poolCore) / (STEALTH.poolReach - STEALTH.poolCore);
    pool = Math.max(pool, smooth(t));
  }
  return STEALTH.ambient + (1 - STEALTH.ambient) * pool;
}

/** How far `kind` sees someone standing in `light`. */
export const sightRange = (kind: GuardKind, light: number) => SIGHT[kind].range * light;

/** Nothing in between: no wall, no shut door, nothing tall. */
const tallByRoom = new WeakMap<RealWorldRoom, Footprint[]>();
/** The furniture nobody sees over, worked out once per room. */
function tallFootprints(room: RealWorldRoom) {
  let tall = tallByRoom.get(room);
  if (!tall) {
    tall = footprintsOf(room).filter((footprint) => footprint.top > STEALTH.blocksSight);
    tallByRoom.set(room, tall);
  }
  return tall;
}

export function hasLineOfSight(room: RealWorldRoom, doorsOpen: boolean, from: CellCenter, to: CellCenter): boolean {
  const tall = tallFootprints(room);
  return clearAlong(
    from,
    to,
    STEALTH.sightStep,
    (x, z) => isSolidAt(room.walls, x, z, doorsOpen) || tall.some((footprint) => distanceTo(footprint, x, z) === 0)
  );
}

/** Where an alien stands and which way it faces. */
export interface Eye {
  x: number;
  z: number;
  yaw: number;
}

/** How fast `kind`, at `eye`, fills its alert on the player at `player`, per second; 0 if it can't see them. */
export function noticeRate(
  room: RealWorldRoom,
  doorsOpen: boolean,
  kind: GuardKind,
  eye: Eye,
  player: CellCenter
): number {
  const distance = Math.hypot(player.x - eye.x, player.z - eye.z);
  const { alertness } = SIGHT[kind];
  if (distance < STEALTH.touch)
    return hasLineOfSight(room, doorsOpen, eye, player) ? STEALTH.fillUpClose * alertness : 0;
  const range = sightRange(kind, lightAt(room, player.x, player.z));
  if (distance > range) return 0;
  const off = Math.abs(angleBetween(eye.yaw, yawTowards(eye.x, eye.z, player.x, player.z)));
  if (off > SIGHT[kind].halfAngle) return 0;
  if (!hasLineOfSight(room, doorsOpen, eye, player)) return 0;
  const closeness = 1 - distance / range;
  return (STEALTH.fillAtEdge + (STEALTH.fillUpClose - STEALTH.fillAtEdge) * closeness) * alertness;
}

/** An alien on the deck: who it is and its round. */
export interface GuardPlan {
  kind: GuardKind;
  route: Route;
}

/**
 * Walking its round; gone to look at a noise; stopped and turned to look
 * (something's there); caught you.
 */
export type GuardState = 'patrol' | 'investigating' | 'suspicious' | 'caught';

/** Off its round to see what made a noise: there, a look round, and back. */
export interface Investigation {
  /** Where the sound came from. */
  noise: CellCenter;
  phase: 'going' | 'looking' | 'returning';
  /** The points still to walk, there or back. */
  way: CellCenter[];
  /** Seconds spent looking round. */
  looked: number;
  /** Where it left its round, and which way it faced. */
  left: Eye;
}

export interface Guard {
  patrol: Patrol;
  /** 0..1; full is caught. */
  alert: number;
  state: GuardState;
  /** Where it last saw you. */
  lookAt: CellCenter | null;
  investigation: Investigation | null;
}

export const startGuard = (plan: GuardPlan): Guard => ({
  patrol: startPatrol(plan.route),
  alert: 0,
  state: 'patrol',
  lookAt: null,
  investigation: null
});

/**
 * Going to look at a noise, it hurries a little; it stops this short of it,
 * and looks round this long. Noises within `sameSpot` of the one it's after
 * are the same one.
 */
const INVESTIGATE = { hurry: 1.3, stopShort: 1, lookSeconds: 4.5, sweep: 0.9, sameSpot: 1.5 } as const;

function nextState(guard: Guard, alert: number, investigating: boolean): GuardState {
  if (alert >= 1) return 'caught';
  if (alert >= STEALTH.suspicious || (guard.state === 'suspicious' && alert > 0)) return 'suspicious';
  return investigating ? 'investigating' : 'patrol';
}

/** Short of the noise by `INVESTIGATE.stopShort`, along the last stretch of the way. */
function shortOf(way: CellCenter[], from: CellCenter): CellCenter[] {
  const end = way[way.length - 1];
  const before = way[way.length - 2] ?? from;
  const length = Math.hypot(end.x - before.x, end.z - before.z);
  if (length <= INVESTIGATE.stopShort) return way.length > 1 ? way.slice(0, -1) : [before];
  const keep = (length - INVESTIGATE.stopShort) / length;
  return [...way.slice(0, -1), { x: before.x + (end.x - before.x) * keep, z: before.z + (end.z - before.z) * keep }];
}

/** The noise it hears, if any (the last one, if more than one): it goes to look, from wherever it is. */
function hearNoise(room: RealWorldRoom, guard: Guard, noises: readonly Noise[], doorsOpen: boolean) {
  const { patrol } = guard;
  const heard = noises.filter((noise) => hears(room.walls, patrol, noise, doorsOpen)).pop();
  if (!heard) return guard.investigation;
  // A can still rattling where it's already headed (or looking) is the same noise, not a new one.
  const current = guard.investigation;
  if (
    current &&
    current.phase !== 'returning' &&
    Math.hypot(heard.x - current.noise.x, heard.z - current.noise.z) < INVESTIGATE.sameSpot
  )
    return current;
  const way = wayTo(room, patrol, heard, doorsOpen);
  if (!way) return guard.investigation;
  const left = guard.investigation?.left ?? { x: patrol.x, z: patrol.z, yaw: patrol.yaw };
  return { noise: { x: heard.x, z: heard.z }, phase: 'going', way: shortOf(way, patrol), looked: 0, left } as const;
}

/** One frame off its round: walk there, look round, walk back; null once it's back where it left off. */
function investigate(
  room: RealWorldRoom,
  route: Route,
  patrol: Patrol,
  investigation: Investigation,
  doorsOpen: boolean,
  dt: number
): { patrol: Patrol; investigation: Investigation | null } {
  const pace = { speed: route.speed * INVESTIGATE.hurry, turnSpeed: route.turnSpeed * INVESTIGATE.hurry };
  if (investigation.phase === 'looking') {
    const looked = investigation.looked + dt;
    const towards = yawTowards(patrol.x, patrol.z, investigation.noise.x, investigation.noise.z);
    const yaw = towards + Math.sin(looked * 1.4) * INVESTIGATE.sweep;
    const turned = { ...patrol, yaw: turnTowards(patrol.yaw, yaw, pace.turnSpeed * dt), moving: false };
    if (looked < INVESTIGATE.lookSeconds) return { patrol: turned, investigation: { ...investigation, looked } };
    const way = wayTo(room, patrol, investigation.left, doorsOpen) ?? [investigation.left];
    return { patrol: turned, investigation: { ...investigation, phase: 'returning', way } };
  }
  const [next, ...rest] = investigation.way;
  if (next) {
    const walked = walkToward(patrol, next, pace, dt);
    return { patrol: walked ?? patrol, investigation: walked ? investigation : { ...investigation, way: rest } };
  }
  if (investigation.phase === 'going') return { patrol, investigation: { ...investigation, phase: 'looking' } };
  // Back where it left off: face the way it was facing, then carry on.
  const yaw = turnTowards(patrol.yaw, investigation.left.yaw, route.turnSpeed * dt);
  const settled = Math.abs(angleBetween(yaw, investigation.left.yaw)) < 1e-3;
  return { patrol: { ...patrol, yaw, moving: false }, investigation: settled ? null : investigation };
}

/**
 * One frame: look for the player (null: not on this deck), fill or drain the
 * alert, listen for `noises`, and walk the round, go and look at a noise, or
 * stand and turn towards where it saw them. Caught stays caught.
 */
export function stepGuard(
  room: RealWorldRoom,
  plan: GuardPlan,
  guard: Guard,
  player: CellCenter | null,
  doorsOpen: boolean,
  dt: number,
  noises: readonly Noise[] = []
): Guard {
  if (guard.state === 'caught') return guard;
  const rate = player ? noticeRate(room, doorsOpen, plan.kind, guard.patrol, player) : 0;
  const alert = rate ? Math.min(1, guard.alert + rate * dt) : Math.max(0, guard.alert - STEALTH.drain * dt);
  const lookAt = rate && player ? { x: player.x, z: player.z } : guard.lookAt;
  const heard = hearNoise(room, guard, noises, doorsOpen);
  const state = nextState(guard, alert, !!heard);
  const { patrol } = guard;
  if (state === 'patrol')
    return { patrol: stepPatrol(plan.route, patrol, dt), alert, state, lookAt, investigation: null };
  if (state === 'investigating' && heard) {
    const next = investigate(room, plan.route, patrol, heard, doorsOpen, dt);
    return { ...next, alert, state: next.investigation ? state : 'patrol', lookAt };
  }
  const towards = lookAt ? yawTowards(patrol.x, patrol.z, lookAt.x, lookAt.z) : patrol.yaw;
  const turn = state === 'caught' ? Math.PI : plan.route.turnSpeed * dt;
  return {
    patrol: { ...patrol, yaw: turnTowards(patrol.yaw, towards, turn), moving: false },
    alert,
    state,
    lookAt,
    investigation: heard
  };
}
