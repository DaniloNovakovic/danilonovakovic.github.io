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
 * Light and shadow (#145, #291): each light fills the space round it, bright
 * close by and falling off with distance; walls stop it. How visible someone
 * is follows that light smoothly (`visibilityAt`, 0..1): mostly somewhat
 * visible, fully hidden only where no light reaches. One visibility rule
 * (#266) for both sides: how far anyone makes someone out depends on how
 * visible the one being seen stands (`clarity`). It decides when an alien sees Danilo, and the renderer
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
   * past it the light falls off, halving about every `poolFalloff` metres
   * at first, a long dim tail out to `poolReach`, where it's gone. The
   * further out you stand, the less you're seen, not lit-or-not.
   */
  poolCore: 0.5,
  poolFalloff: 1,
  poolReach: 3.5,
  /**
   * At or under this light you're truly in the dark (visibility 0): whoever
   * looks makes you out only within its dark sight (`SIGHT`). Just over
   * ambient, so it's only where no light reaches at all.
   */
  darkLight: 0.18,
  /** Under this visibility a spot is dim enough to hide in, for a search's hiding spots. */
  dim: 0.15,
  /**
   * Crouched (#304), Danilo is this much as visible as he'd be standing
   * there: a dim spot hides him where standing wouldn't, but full light still
   * shows him across a room.
   */
  crouched: 0.5,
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

/**
 * A light's panel (east–west); how far round it it's full (`core`); how
 * quickly it falls off past that (`falloff`: about where it's halved); and
 * how far it lights at all (`reach`).
 */
export interface LightShape {
  length: number;
  width: number;
  core: number;
  falloff: number;
  reach: number;
}

/** A light strip in the ceiling: a long, narrow panel lying east–west. */
export const STRIP = {
  length: 1.6,
  width: 0.35,
  core: STEALTH.poolCore,
  falloff: STEALTH.poolFalloff,
  reach: STEALTH.poolReach
} as const;

/** An emergency floor light (#214): a small lamp, and a pool of a step or so round it. */
export const FLOOR_LIGHT = { length: 0.6, width: 0.2, core: 0.25, falloff: 0.35, reach: 1.3 } as const;

/** A strip's light shape: a ceiling strip's, or an emergency floor light's. What's drawn uses it too. */
export const lightShapeOf = (strip: Strip): LightShape => (strip.emergency ? FLOOR_LIGHT : STRIP);

/**
 * How much of one light's glow reaches `dx`, `dz` from its middle, 0..1
 * (walls aside: `lightAt` stops it at them): full under the panel and a
 * little round it, then falling off as real light does, quickly at first,
 * then a long dim tail, eased to nothing at its reach. Measured from the
 * panel's edge, not its middle, so it's the panel's shape, a soft rounded
 * rectangle, not a disc.
 */
export function stripLight(dx: number, dz: number, shape: LightShape = STRIP): number {
  const out = Math.hypot(Math.max(0, Math.abs(dx) - shape.length / 2), Math.max(0, Math.abs(dz) - shape.width / 2));
  if (out >= shape.reach) return 0;
  if (out <= shape.core) return 1;
  const past = out - shape.core;
  const fall = past / shape.falloff;
  const fade = 1 - (past / (shape.reach - shape.core)) ** 2;
  return (fade * fade) / (1 + fall * fall);
}

/**
 * An emergency beacon (#268): a red lamp over a sliding door that comes on
 * with the ship's alarm. Its pool lights the doorway and a step or two
 * either side, so the ways between rooms are where the dark goes first.
 * Small and round: the corridors between the doors stay dark.
 */
export const BEACON: LightShape = { length: 0.4, width: 0.4, core: 1, falloff: 0.8, reach: 2.6 };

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

/** What stops light: a wall or a shut door, not interior glass. */
const stopsLight = (walls: RealWorldRoom['walls']) => (x: number, z: number) =>
  isSolidAt(walls, x, z) && !seesThrough(walls, x, z);

/** One light's glow at (x, z): none if a wall stands between it and there. */
function glowAt(room: RealWorldRoom, light: CellCenter, shape: LightShape, x: number, z: number): number {
  const glow = stripLight(x - light.x, z - light.z, shape);
  return glow > 0 && clearAlong(light, { x, z }, LIGHT_STEP, stopsLight(room.walls)) ? glow : 0;
}

/** Steps along a light's way to a spot, looking for a wall in it. */
const LIGHT_STEP = 0.25;

/**
 * How lit (x, z) is, from `STEALTH.ambient` in the dark to 1 under a strip.
 * Each light falls off with distance and stops at walls (not glass); where
 * two overlap, their light adds up (never past full). A strip that waits on
 * a door (the armoury's) is dark while it's shut, and one on a cut breaker
 * circuit (#263) is off. On alarm (`underAlarm`), the emergency beacons
 * light the doorways too.
 */
export function lightAt(room: RealWorldRoom, x: number, z: number): number {
  let dark = 1;
  for (const strip of stripsOn(room)) dark *= 1 - glowAt(room, strip, lightShapeOf(strip), x, z);
  if (room.alarmLit) for (const beacon of beaconsOf(room)) dark *= 1 - glowAt(room, beacon, BEACON, x, z);
  return STEALTH.ambient + (1 - STEALTH.ambient) * (1 - dark);
}

/**
 * How visible someone standing in `light` is, 0..1: 0 only in the true
 * dark (at or under `STEALTH.darkLight`), where anyone makes them out only
 * within its dark sight; 1 in full light, seen to the edge of anyone's range.
 * In between it shades smoothly: a little light shows a shape only a little,
 * and it counts for more the brighter it gets. The eye on screen shows it.
 */
export function visibility(light: number): number {
  const over = Math.min(1, Math.max(0, (light - STEALTH.darkLight) / (1 - STEALTH.darkLight)));
  return over * over * (3 - 2 * over);
}

/**
 * The one visibility value (#291) everyone who looks reads: aliens, cameras,
 * the eye on screen, and Danilo looking at the aliens.
 */
export const visibilityAt = (room: RealWorldRoom, x: number, z: number) => visibility(lightAt(room, x, z));

/** Someone looked for: where they stand, and whether they're crouched (#304). */
export interface Seen extends CellCenter {
  crouched?: boolean;
}

/**
 * How visible `seen` is, 0..1: the light where they stand (`visibilityAt`),
 * less if they're crouched (`STEALTH.crouched`). What every watcher reads
 * of Danilo (`noticeRate`), and the eye on screen.
 */
export const visibilityOf = (room: RealWorldRoom, seen: Seen) =>
  visibilityAt(room, seen.x, seen.z) * (seen.crouched ? STEALTH.crouched : 1);

/**
 * How far `viewer` sees someone as `visible` as that (0..1): its dark
 * sight in the true dark, its full range in full light, and in between in
 * step with it. `sight`: how much further than usual (the ship's alert, #265).
 */
export function sightRange(viewer: Viewer, visible: number, sight = 1): number {
  const { range, darkSight } = SIGHT[viewer];
  return darkSight + Math.max(0, range * sight - darkSight) * visible;
}

/**
 * The visibility rule (#266): how clearly `viewer` makes out someone
 * `distance` away as `visible` as that, 0..1. Nothing past its sight range
 * for it, fading in over `STEALTH.edgeFade`, clear inside that. The same
 * rule both ways: an alien looking for Danilo (`noticeRate`), and how each
 * alien is drawn for Danilo.
 */
export function clarity(viewer: Viewer, visible: number, distance: number, sight = 1): number {
  const range = sightRange(viewer, visible, sight);
  return distance >= range ? 0 : Math.min(1, (range - distance) / STEALTH.edgeFade);
}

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
  player: Seen,
  sight = 1
): number {
  const distance = Math.hypot(player.x - eye.x, player.z - eye.z);
  const { alertness } = SIGHT[kind];
  if (distance < STEALTH.touch)
    return hasLineOfSight(room, doorsOpen, eye, player) ? STEALTH.fillUpClose * alertness : 0;
  const visible = visibilityOf(room, player);
  if (!clarity(kind, visible, distance, sight)) return 0;
  const range = sightRange(kind, visible, sight);
  const off = Math.abs(angleBetween(eye.yaw, yawTowards(eye.x, eye.z, player.x, player.z)));
  if (off > SIGHT[kind].halfAngle) return 0;
  if (!hasLineOfSight(room, doorsOpen, eye, player)) return 0;
  const closeness = 1 - distance / range;
  // In the dark it's a shape it has to make out: it takes longer.
  const dim = STEALTH.darkFill + (1 - STEALTH.darkFill) * visible;
  return (STEALTH.fillAtEdge + (STEALTH.fillUpClose - STEALTH.fillAtEdge) * closeness) * alertness * dim;
}
