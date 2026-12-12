import type { AutoDoor, CellCenter, Footprint, RealWorldRoom, Strip } from './labRoom';
import {
  autoDoorOpen,
  autoDoorsOf,
  distanceTo,
  footprintsOf,
  inAutoDoor,
  isSolidAt,
  seesThrough,
  stripsOn
} from './labRoom';
import { clearAlong } from './hearing';
import { angleBetween, yawTowards } from './patrol';

/**
 * Light and shadow (#145): the light strips throw pools of light, the dark
 * between them is where you hide. One visibility rule (#266) for both sides:
 * how far anyone makes someone out depends on how lit the one being seen
 * stands (`clarity`). It decides when an alien sees Danilo, and the renderer
 * draws each alien by it, as Danilo would see it: an alien in the dark is
 * drawn dark, made out only up close. Sight is mostly even; the aliens see a
 * little worse in the dark than a human does. An alien sees you from far off in a pool,
 * and only a few steps in the dark: stand right in front of one and it will
 * make you out, slowly. Seeing you fills its alert meter, quickly when you're
 * near and lit; out of sight, the meter drains. What it does about it (stop
 * and stare, come and look, search) is the guard's state machine's to decide
 * (`guardBehaviour.ts`, #267): this file is only what anyone can see.
 */
export const STEALTH = {
  /** How lit the darkest corner is, 0..1. */
  ambient: 0.15,
  /**
   * Full light this close to a strip's own rectangle (measured on the floor);
   * none past `poolReach`. Between, it fades off gradually: the further out
   * you stand, the less you're seen, not lit-or-not.
   */
  poolCore: 0.5,
  poolReach: 2.6,
  /**
   * At or under this light you're in the dark: whoever looks makes you out
   * only within its dark sight (`SIGHT`). The eye shows how far over it you stand.
   */
  darkLight: 0.3,
  /** Someone at the edge of sight fades in over this many metres, from not made out to clear. */
  edgeFade: 2,
  /** How much slower the meter fills on someone in the dark than in full light. */
  darkFill: 0.4,
  /** Alert per second at the far edge of its sight, and right up close. */
  fillAtEdge: 0.6,
  fillUpClose: 2.2,
  /** Alert lost per second out of sight. */
  drain: 0.4,
  /** This close, it notices you whichever way it faces: you're in its way. */
  touch: 0.9,
  /** Furniture taller than this blocks a line of sight. */
  blocksSight: 1.5,
  /** Steps along a line of sight. */
  sightStep: 0.2
} as const;

export type GuardKind = 'researcher' | 'officer';

/** Whoever watches for Danilo: an alien, or a camera on a wall (#188), which sees the same way. */
export type WatcherKind = GuardKind | 'camera';

/** Whoever looks: a watcher, or Danilo himself, looking at the aliens (#266). */
export type Viewer = WatcherKind | 'danilo';

/** How far one sees someone in full light (it scales down with the light), and however dark it is. */
export interface Sight {
  range: number;
  darkSight: number;
}

/** A watcher's sight: how wide, too, and how quickly it makes up its mind. */
export interface WatcherSight extends Sight {
  halfAngle: number;
  alertness: number;
}

/**
 * How far each sees into full light (it scales down with the light) and in
 * the dark, how wide, and how quickly it makes up its mind: the officer is
 * trained for it; a camera's narrow, and slow to make out what it's looking
 * at. Danilo sees about as far as they do (#266), a step further in the dark:
 * human night sight is good.
 */
export const SIGHT: Readonly<Record<WatcherKind, WatcherSight> & Record<'danilo', Sight>> = {
  researcher: { range: 8, darkSight: 3, halfAngle: 0.75, alertness: 1 },
  officer: { range: 10, darkSight: 3, halfAngle: 0.65, alertness: 1.5 },
  camera: { range: 10, darkSight: 3, halfAngle: 0.35, alertness: 2 },
  danilo: { range: 12, darkSight: 4 }
};

const smooth = (t: number) => t * t * (3 - 2 * t);

/** A light's panel (east–west), and how far round it its pool is full (`core`) and lit at all (`reach`). */
export interface LightShape {
  length: number;
  width: number;
  core: number;
  reach: number;
}

/** A light strip in the ceiling: a long, narrow panel lying east–west. */
export const STRIP = { length: 1.6, width: 0.35, core: STEALTH.poolCore, reach: STEALTH.poolReach } as const;

/** An emergency floor light (#214): a small lamp, and a pool of a step or so round it. */
export const FLOOR_LIGHT = { length: 0.6, width: 0.2, core: 0.25, reach: 1.3 } as const;

/** A strip's light shape: a ceiling strip's, or an emergency floor light's. What's drawn uses it too. */
export const lightShapeOf = (strip: Strip): LightShape => (strip.emergency ? FLOOR_LIGHT : STRIP);

/**
 * How much of one light's glow reaches `dx`, `dz` from its middle, 0..1:
 * full under the panel and a little round it, then fading off evenly on every
 * side. Measured from the panel's edge, not its middle, so the pool it throws
 * is the panel's shape, a soft rounded rectangle, not a disc.
 */
export function stripLight(dx: number, dz: number, shape: LightShape = STRIP): number {
  const out = Math.hypot(Math.max(0, Math.abs(dx) - shape.length / 2), Math.max(0, Math.abs(dz) - shape.width / 2));
  if (out >= shape.reach) return 0;
  if (out <= shape.core) return 1;
  return 1 - smooth((out - shape.core) / (shape.reach - shape.core));
}

/**
 * An emergency beacon (#268): a red lamp over a sliding door that comes on
 * with the ship's alarm. Its pool lights the doorway and a step or two
 * either side, so the ways between rooms are where the dark goes first.
 * Small and round: the corridors between the doors stay dark.
 */
export const BEACON: LightShape = { length: 0.4, width: 0.4, core: 1, reach: 2.6 };

/** Where a room's emergency beacons are: over each of its sliding doors (`P`). */
export const beaconsOf = (room: RealWorldRoom): readonly CellCenter[] => autoDoorsOf(room.walls);

const alarmRooms = new WeakMap<RealWorldRoom, RealWorldRoom>();
/**
 * `room` as it stands on alarm (#268): its emergency beacons on, lighting the
 * doorways for anyone looking (`lightAt`), not only as drawn. The same object
 * each time for the same room, so what's worked out once per room stays.
 */
export function underAlarm(room: RealWorldRoom): RealWorldRoom {
  if (room.alarmLit) return room;
  let lit = alarmRooms.get(room);
  if (!lit) alarmRooms.set(room, (lit = { ...room, alarmLit: true }));
  return lit;
}

/**
 * How lit (x, z) is, from `STEALTH.ambient` in the dark to 1 under a strip.
 * Where two pools overlap, their light adds up (never past full). A strip that
 * waits on a door (the armoury's) is dark while it's shut. On alarm
 * (`underAlarm`), the emergency beacons light the doorways too.
 */
export function lightAt(room: RealWorldRoom, x: number, z: number): number {
  let dark = 1;
  for (const strip of stripsOn(room)) dark *= 1 - stripLight(x - strip.x, z - strip.z, lightShapeOf(strip));
  if (room.alarmLit) for (const beacon of beaconsOf(room)) dark *= 1 - stripLight(x - beacon.x, z - beacon.z, BEACON);
  return STEALTH.ambient + (1 - STEALTH.ambient) * (1 - dark);
}

/**
 * How far `viewer` sees someone standing in `light`: never less than its
 * dark sight. `sight`: how much further than usual (the ship's alert, #265).
 */
export const sightRange = (viewer: Viewer, light: number, sight = 1) =>
  Math.max(SIGHT[viewer].darkSight, SIGHT[viewer].range * sight * light);

/**
 * The visibility rule (#266): how clearly `viewer` makes out someone
 * `distance` away standing in `light`, 0..1. Nothing past its sight range
 * for that light, fading in over `STEALTH.edgeFade`, clear inside that. The
 * same rule both ways: an alien looking for Danilo (`noticeRate`), and how
 * each alien is drawn for Danilo.
 */
export function clarity(viewer: Viewer, light: number, distance: number, sight = 1): number {
  const range = sightRange(viewer, light, sight);
  return distance >= range ? 0 : Math.min(1, (range - distance) / STEALTH.edgeFade);
}

/**
 * How exposed someone standing in `light` is, 0..1, as the eye on screen
 * shows it: 0 in the dark (anyone makes them out only within its dark sight),
 * 1 in full light (seen to the edge of anyone's range).
 */
export const exposure = (light: number) =>
  Math.min(1, Math.max(0, (light - STEALTH.darkLight) / (1 - STEALTH.darkLight)));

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

/**
 * What stops a look: a wall (not interior glass, which it sees straight
 * through), a shut door (`shut`: the sliding doors shut to this look), anything tall.
 */
function sightBlocker(room: RealWorldRoom, doorsOpen: boolean, shut: readonly AutoDoor[]) {
  const tall = tallFootprints(room);
  return (x: number, z: number) =>
    (isSolidAt(room.walls, x, z, doorsOpen) && !seesThrough(room.walls, x, z)) ||
    tall.some((footprint) => distanceTo(footprint, x, z) === 0) ||
    shut.some((door) => inAutoDoor(door, x, z));
}

/** The sliding doors (`P`) shut to a look: open only while someone in `near` is up at one. */
const shutTo = (room: RealWorldRoom, near: readonly CellCenter[]) =>
  autoDoorsOf(room.walls).filter((door) => !autoDoorOpen(door, near));

/** Nothing in between: no wall, no shut door, nothing tall. A sliding door is open only while one of the two is up at it. */
export function hasLineOfSight(room: RealWorldRoom, doorsOpen: boolean, from: CellCenter, to: CellCenter): boolean {
  return clearAlong(from, to, STEALTH.sightStep, sightBlocker(room, doorsOpen, shutTo(room, [from, to])));
}

/**
 * A shot's way from one to the other: a line of sight that isn't through
 * interior glass either (a bolt stops at the glass it's seen through).
 */
export function hasLineOfFire(room: RealWorldRoom, doorsOpen: boolean, from: CellCenter, to: CellCenter): boolean {
  return hasLineOfSight(room, doorsOpen, from, to) && !throughGlass(room, from, to);
}

/** Interior glass somewhere between the two: seen through it, but not reached through it. */
export const throughGlass = (room: RealWorldRoom, from: CellCenter, to: CellCenter) =>
  !clearAlong(from, to, STEALTH.sightStep, (x, z) => seesThrough(room.walls, x, z));

/**
 * The shape of `kind`'s sight, for its cone: how far it sees along each of
 * `rays` + 1 directions across its view (left edge to right edge), out to its
 * range in full light or the first wall, shut door or tall thing in the way.
 * `near`: whoever else is about, for the sliding doors. `sight`: how much
 * further than usual it sees.
 */
export function sightFan(
  room: RealWorldRoom,
  doorsOpen: boolean,
  kind: WatcherKind,
  eye: Eye,
  near: readonly CellCenter[],
  rays: number,
  sight = 1
): number[] {
  const { halfAngle } = SIGHT[kind];
  const range = SIGHT[kind].range * sight;
  const blocked = sightBlocker(room, doorsOpen, shutTo(room, [eye, ...near]));
  const reach: number[] = [];
  for (let i = 0; i <= rays; i++) {
    const yaw = eye.yaw - halfAngle + (2 * halfAngle * i) / rays;
    const dx = -Math.sin(yaw);
    const dz = -Math.cos(yaw);
    let along = STEALTH.sightStep;
    while (along < range && !blocked(eye.x + dx * along, eye.z + dz * along)) along += STEALTH.sightStep;
    reach.push(Math.min(range, along));
  }
  return reach;
}

/** Where an alien stands and which way it faces. */
export interface Eye {
  x: number;
  z: number;
  yaw: number;
}

/**
 * How fast `kind`, at `eye`, fills its alert on the player at `player`, per
 * second; 0 if it can't see them. `sight`: how much further than usual it sees.
 */
export function noticeRate(
  room: RealWorldRoom,
  doorsOpen: boolean,
  kind: WatcherKind,
  eye: Eye,
  player: CellCenter,
  sight = 1
): number {
  const distance = Math.hypot(player.x - eye.x, player.z - eye.z);
  const { alertness } = SIGHT[kind];
  if (distance < STEALTH.touch)
    return hasLineOfSight(room, doorsOpen, eye, player) ? STEALTH.fillUpClose * alertness : 0;
  const light = lightAt(room, player.x, player.z);
  if (!clarity(kind, light, distance, sight)) return 0;
  const range = sightRange(kind, light, sight);
  const off = Math.abs(angleBetween(eye.yaw, yawTowards(eye.x, eye.z, player.x, player.z)));
  if (off > SIGHT[kind].halfAngle) return 0;
  if (!hasLineOfSight(room, doorsOpen, eye, player)) return 0;
  const closeness = 1 - distance / range;
  // In the dark it's a shape it has to make out: it takes longer.
  const dim = STEALTH.darkFill + (1 - STEALTH.darkFill) * light;
  return (STEALTH.fillAtEdge + (STEALTH.fillUpClose - STEALTH.fillAtEdge) * closeness) * alertness * dim;
}
