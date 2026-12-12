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
import { clearAlong, hears, wayTo } from './hearing';
import {
  angleBetween,
  atDozingPost,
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
 * between them is where you hide. One visibility rule (#266) for both sides:
 * how far anyone makes someone out depends on how lit the one being seen
 * stands (`clarity`). It decides when an alien sees Danilo, and the renderer
 * draws each alien by it, as Danilo would see it: an alien in the dark is
 * drawn dark, made out only up close. Sight is mostly even; the aliens see a
 * little worse in the dark than a human does. An alien sees you from far off in a pool,
 * and only a few steps in the dark: stand right in front of one and it will
 * make you out, slowly. Seeing you fills its alert meter, quickly when you're
 * near and lit; out of sight, the meter drains. Like the
 * stealth games it borrows from, it makes up its mind in stages: past
 * `suspicious` it stops and stares; past `searching` it walks to where it
 * last saw you and looks round; full is caught.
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
  /** Past this, it stops and turns to look. */
  suspicious: 0.3,
  /** Past this, once it loses sight of you, it goes to where it last saw you. */
  searching: 0.6,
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
 * How lit (x, z) is, from `STEALTH.ambient` in the dark to 1 under a strip.
 * Where two pools overlap, their light adds up (never past full). A strip that
 * waits on a door (the armoury's) is dark while it's shut.
 */
export function lightAt(room: RealWorldRoom, x: number, z: number): number {
  let dark = 1;
  for (const strip of stripsOn(room)) dark *= 1 - stripLight(x - strip.x, z - strip.z, lightShapeOf(strip));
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

/** Interior glass somewhere between the two. */
const throughGlass = (room: RealWorldRoom, from: CellCenter, to: CellCenter) =>
  !clearAlong(from, to, STEALTH.sightStep, (x, z) => seesThrough(room.walls, x, z));

/**
 * Through glass a look can't catch him (#214): the alert tops out here, and
 * that full look sends it round by the way through to where it saw him.
 */
const FULL_THROUGH_GLASS = 0.99;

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

/** An alien on the deck: who it is and its round. */
export interface GuardPlan {
  kind: GuardKind;
  route: Route;
}

/**
 * Walking its round; gone to look at a noise; stopped and turned to look
 * (something's there); gone to look where it last saw you; caught you;
 * stunned by the blaster, flopped over and out of it. Once Danilo is armed
 * (#186), a full "!" doesn't catch him: it's drawing on him (the alert-red
 * tell), then firing at him (`shootBack`). Saw him shoot (#187): running to
 * an alarm panel to raise the alarm. Found a stunned one: kneeling to shake
 * it awake (`alarm`). A hull breach (#189): fleeing for its escape pod, then
 * gone in it. Dozing at its post (#209): sees nothing until a noise wakes it.
 */
export type GuardState =
  | 'patrol'
  | 'dozing'
  | 'investigating'
  | 'suspicious'
  | 'searching'
  | 'caught'
  | 'stunned'
  | 'drawing'
  | 'firing'
  | 'raising'
  | 'reviving'
  | 'fleeing'
  | 'gone';

/**
 * What a `raising` or `reviving` alien is doing (#187): the way still to walk,
 * then pressing the alarm on `panel` (in the plan's order) for `pressed`
 * seconds, or shaking `body` (another alien, in `guards` order) for `shaken`.
 */
export type GuardTask =
  | { kind: 'raise'; panel: number; way: CellCenter[]; pressed: number; seen: CellCenter }
  | { kind: 'revive'; body: number; way: CellCenter[]; shaken: number };

/** Off its round to look at something (a noise, or where it last saw you): there, a look round, and back. */
export interface Investigation {
  /** What it's going to look at. */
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
  /** Blaster hits taken: enough for its kind and it's stunned. */
  hits: number;
  /** Seconds since it drew on Danilo, drawing or firing; 0 otherwise. */
  fight: number;
  /** Raising the alarm or reviving a body; null otherwise. */
  task: GuardTask | null;
  /** Woken from dozing (#209): it won't doze off again until the next Try again. */
  woken: boolean;
}

export function startGuard(plan: GuardPlan): Guard {
  const patrol = startPatrol(plan.route);
  return {
    patrol,
    alert: 0,
    state: atDozingPost(plan.route, patrol) ? 'dozing' : 'patrol',
    lookAt: null,
    investigation: null,
    hits: 0,
    fight: 0,
    task: null,
    woken: false
  };
}

/** Woken up for good (the ship above calm, #209): a dozing guard carries on its round, awake. */
export const wake = (guard: Guard): Guard =>
  guard.woken ? guard : { ...guard, woken: true, state: guard.state === 'dozing' ? 'patrol' : guard.state };

/** Dozing at its post: it sees nothing (no Danilo, no body, no open cage) and shows no cone. */
export const isDozing = (guard: Guard) => guard.state === 'dozing';

/** Caught you, stunned, or gone in an escape pod: it does nothing more (until the deck starts again, if caught). */
export const isOutOfIt = (guard: Guard) =>
  guard.state === 'caught' || guard.state === 'stunned' || guard.state === 'gone';

/** Drawing on Danilo or firing at him: `shootBack` steps it, not its round. */
export const isFighting = (guard: Guard) => guard.state === 'drawing' || guard.state === 'firing';

/**
 * Free to notice what Danilo's up to (him shooting, a body, the cage standing
 * open): not out of it, fighting, fleeing, on a task, or dozing.
 */
export const isFree = (guard: Guard) =>
  !isOutOfIt(guard) && !isFighting(guard) && !guard.task && guard.state !== 'fleeing' && !isDozing(guard);

/**
 * Going to look at a noise, it hurries a little; it stops this short of it,
 * and looks round this long. Noises within `sameSpot` of the one it's after
 * are the same one.
 */
const INVESTIGATE = { hurry: 1.3, stopShort: 1, lookSeconds: 4.5, sweep: 0.9, sameSpot: 1.5 } as const;

function nextState(guard: Guard, alert: number, investigating: boolean): GuardState {
  if (alert >= 1) return 'caught';
  // A search goes on until it's looked and is back on its round.
  if (alert >= STEALTH.searching || (guard.state === 'searching' && guard.investigation)) return 'searching';
  if (alert >= STEALTH.suspicious || (guard.state === 'suspicious' && alert > 0)) return 'suspicious';
  return investigating ? 'investigating' : 'patrol';
}

/** Off its round (or the look it's on) to look at `spot`; null if there's no way there. */
function goLook(room: RealWorldRoom, guard: Guard, spot: CellCenter, doorsOpen: boolean): Investigation | null {
  const { patrol } = guard;
  const way = wayTo(room, patrol, spot, doorsOpen);
  if (!way) return null;
  const left = guard.investigation?.left ?? { x: patrol.x, z: patrol.z, yaw: patrol.yaw };
  return { noise: { x: spot.x, z: spot.z }, phase: 'going', way: shortOf(way, patrol), looked: 0, left };
}

/**
 * It saw something wrong at `spot` (the armoury cage standing open): it starts
 * searching, off to look there as if it had seen you.
 */
export function startSearch(room: RealWorldRoom, guard: Guard, spot: CellCenter, doorsOpen: boolean): Guard {
  return {
    ...guard,
    alert: Math.max(guard.alert, STEALTH.searching),
    state: 'searching',
    lookAt: { x: spot.x, z: spot.z },
    investigation: goLook(room, guard, spot, doorsOpen) ?? guard.investigation
  };
}

/** Whether `investigation` is a look at `spot` (or near enough). */
const lookingAt = (investigation: Investigation | null, spot: CellCenter): investigation is Investigation =>
  !!investigation && Math.hypot(spot.x - investigation.noise.x, spot.z - investigation.noise.z) < INVESTIGATE.sameSpot;

/** Already headed to (or looking round) `spot`: a fresh look there would only start it over. */
const alreadyAt = (investigation: Investigation | null, spot: CellCenter) =>
  lookingAt(investigation, spot) && investigation.phase !== 'returning';

/** Short of the noise (or whatever it's going to) by `INVESTIGATE.stopShort`, along the last stretch of the way. */
export function shortOf(way: CellCenter[], from: CellCenter): CellCenter[] {
  const end = way[way.length - 1];
  const before = way[way.length - 2] ?? from;
  const length = Math.hypot(end.x - before.x, end.z - before.z);
  if (length <= INVESTIGATE.stopShort) return way.length > 1 ? way.slice(0, -1) : [before];
  const keep = (length - INVESTIGATE.stopShort) / length;
  return [...way.slice(0, -1), { x: before.x + (end.x - before.x) * keep, z: before.z + (end.z - before.z) * keep }];
}

/** The noise it hears, if any (the last one, if more than one): it goes to look, from wherever it is. */
function hearNoise(room: RealWorldRoom, guard: Guard, noises: readonly Noise[], doorsOpen: boolean) {
  const heard = noises.filter((noise) => hears(room.walls, guard.patrol, noise, doorsOpen)).pop();
  // A can still rattling where it's already headed (or looking) is the same noise, not a new one.
  if (!heard || alreadyAt(guard.investigation, heard)) return guard.investigation;
  return goLook(room, guard, heard, doorsOpen) ?? guard.investigation;
}

/**
 * Searching: the look it's on, if that's where it last saw you (even on its
 * way back: it's looked there); otherwise off to look there.
 */
function searchFor(room: RealWorldRoom, guard: Guard, lastSeen: CellCenter | null, doorsOpen: boolean) {
  if (!lastSeen || lookingAt(guard.investigation, lastSeen)) return guard.investigation;
  return goLook(room, guard, lastSeen, doorsOpen) ?? guard.investigation;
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

/** At its dozing post, on its round, and never woken: blind to everything. */
const isAsleep = (route: Route, guard: Guard) =>
  !guard.woken && (guard.state === 'patrol' || isDozing(guard)) && atDozingPost(route, guard.patrol);

/**
 * Woken for good: before, or asleep and it heard something just now (even a
 * noise it has no way to, which it can't go and look at).
 */
const wokenBy = (room: RealWorldRoom, route: Route, guard: Guard, noises: readonly Noise[], doorsOpen: boolean) =>
  guard.woken || (isAsleep(route, guard) && noises.some((noise) => hears(room.walls, guard.patrol, noise, doorsOpen)));

/** One frame of its round; back at (or still at) its dozing post and never woken, it nods off. */
function walkRound(route: Route, patrol: Patrol, woken: boolean, dt: number) {
  const walked = stepPatrol(route, patrol, dt);
  return { patrol: walked, state: !woken && atDozingPost(route, walked) ? ('dozing' as const) : ('patrol' as const) };
}

/**
 * One frame's look for the player (null: not on this deck): how fast it's
 * filling its alert, the alert now, where it last saw them, and whether it's
 * had a full look through glass (#214), which sends it round to them.
 */
function look(
  room: RealWorldRoom,
  plan: GuardPlan,
  guard: Guard,
  player: CellCenter | null,
  doorsOpen: boolean,
  dt: number,
  sight: number
) {
  const seen = player && !isAsleep(plan.route, guard) ? player : null;
  const rate = seen ? noticeRate(room, doorsOpen, plan.kind, guard.patrol, seen, sight) : 0;
  if (!seen || !rate)
    return { rate, alert: Math.max(0, guard.alert - STEALTH.drain * dt), lookAt: guard.lookAt, goesRound: false };
  const full = throughGlass(room, guard.patrol, seen) ? FULL_THROUGH_GLASS : 1;
  const alert = Math.min(full, guard.alert + rate * dt);
  return { rate, alert, lookAt: { x: seen.x, z: seen.z }, goesRound: full < 1 && alert >= full };
}

/**
 * One frame: look for the player (null: not on this deck), fill or drain the
 * alert, listen for `noises`, and walk the round, go and look at a noise, or
 * stand and turn towards where it saw them. Caught stays caught. `sight`: how
 * much further than usual it sees. At a dozing post it sees nothing, and the
 * first noise it hears wakes it for good: it goes to look like any other.
 */
export function stepGuard(
  room: RealWorldRoom,
  plan: GuardPlan,
  guard: Guard,
  player: CellCenter | null,
  doorsOpen: boolean,
  dt: number,
  noises: readonly Noise[] = [],
  sight = 1
): Guard {
  if (isOutOfIt(guard)) return guard;
  const { rate, alert, lookAt, goesRound } = look(room, plan, guard, player, doorsOpen, dt, sight);
  const heard = hearNoise(room, guard, noises, doorsOpen);
  const woken = wokenBy(room, plan.route, guard, noises, doorsOpen);
  const state = nextState(guard, alert, !!heard);
  const { patrol } = guard;
  const { hits } = guard;
  const fight = 0;
  const task = null;
  if (state === 'patrol')
    return {
      ...walkRound(plan.route, patrol, woken, dt),
      alert,
      lookAt,
      investigation: null,
      hits,
      fight,
      task,
      woken
    };
  // Searching and it's lost you, or it's had a full look through glass: off to where it last saw you (otherwise
  // it stands and stares while it can see you).
  const search = state === 'searching' && (!rate || goesRound) ? searchFor(room, guard, lookAt, doorsOpen) : null;
  const going = state === 'investigating' ? heard : search;
  if (going) {
    const next = investigate(room, plan.route, patrol, going, doorsOpen, dt);
    return { ...next, alert, state: next.investigation ? state : 'patrol', lookAt, hits, fight, task, woken };
  }
  const towards = lookAt ? yawTowards(patrol.x, patrol.z, lookAt.x, lookAt.z) : patrol.yaw;
  const turn = state === 'caught' ? Math.PI : plan.route.turnSpeed * dt;
  return {
    patrol: { ...patrol, yaw: turnTowards(patrol.yaw, towards, turn), moving: false },
    alert,
    state,
    lookAt,
    investigation: heard,
    hits,
    fight,
    task,
    woken
  };
}
