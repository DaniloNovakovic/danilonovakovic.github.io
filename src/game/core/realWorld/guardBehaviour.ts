import { floorAround, hears, wayTo } from './hearing';
import type { CellCenter, RealWorldRoom } from './labRoom';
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
import { hasLineOfSight, lightAt, noticeRate, STEALTH, throughGlass, type Eye, type GuardKind } from './stealth';
import type { Noise } from './throwables';

/**
 * How a guard makes up its mind (#267): one explicit state machine per alien,
 * stepped by `dt`, built on the one visibility rule (`noticeRate`, through
 * `clarity`: it never sees through a wall or out of the dark further than
 * that allows) and on hearing (`hears`).
 *
 * ```
 *  patrol / dozing ── sees you, or hears a noise ──▶ suspicious (stop, turn, stare)
 *  suspicious ── sure, then loses you / turned to the noise ──▶ investigating (walk over)
 *  investigating ── there ──▶ searching (look round the spot, then the hiding spots near it)
 *  searching ── nothing found ──▶ returning (back to its round, wary for a while)
 *  any free guard ── the ship goes to alarm (answerAlarm) ──▶ hunting (to the spot) ──▶ searching
 *  hunting ── finds you ──▶ combat (stub, #269) ── loses you ──▶ searching
 *  any of these ── meter full ──▶ caught
 * ```
 *
 * The other states belong to the tasks and events round it, which hand the
 * guard back through `startSearch`: `raising` and `reviving` (`alarm.ts`),
 * `drawing` and `firing` (`shootBack.ts`), `stunned` (`blaster.ts`),
 * `fleeing` and `gone` (`hullBreach.ts`).
 *
 * Every change of state has a cue the player can read: the "?" or "!" over
 * its head (the renderer's), the head turn, and a call out loud (`callFor`).
 */

/** An alien on the deck: who it is and its round. */
export interface GuardPlan {
  kind: GuardKind;
  route: Route;
}

/** The machine's own states: what it does about what it sees and hears. */
export type MindState =
  | 'patrol'
  | 'dozing'
  | 'suspicious'
  | 'investigating'
  | 'searching'
  | 'hunting'
  | 'combat'
  | 'returning'
  | 'caught';

/**
 * Every state an alien can be in: the machine's own (`MindState`), and those
 * of the tasks and events round it. Stunned by the blaster; drawing on armed
 * Danilo, then firing (`shootBack`, #186); running to raise the alarm, or
 * shaking a stunned one awake (`alarm`, #187); fleeing for its escape pod on
 * a hull breach, then gone in it (#189).
 */
export type GuardState = MindState | 'stunned' | 'drawing' | 'firing' | 'raising' | 'reviving' | 'fleeing' | 'gone';

const MIND_STATES: ReadonlySet<GuardState> = new Set<MindState>([
  'patrol',
  'dozing',
  'suspicious',
  'investigating',
  'searching',
  'hunting',
  'combat',
  'returning',
  'caught'
]);

/** In one of the machine's own states: `stepGuard` steps it (its tasks and events step the rest). */
const inMind = (guard: Guard) => MIND_STATES.has(guard.state);

/**
 * What its attention is on: something it saw (Danilo, maybe), a noise, a clue
 * (the armoury standing open, a body that came to, where it lost him in a
 * fight), or the ship's alarm.
 */
export type Lead = 'sight' | 'noise' | 'clue' | 'alarm';

/**
 * What a `raising` or `reviving` alien is doing (#187): the way still to walk,
 * then pressing the alarm on `panel` (in the plan's order) for `pressed`
 * seconds, or shaking `body` (another alien, in `guards` order) for `shaken`.
 */
export type GuardTask =
  | { kind: 'raise'; panel: number; way: CellCenter[]; pressed: number; seen: CellCenter }
  | { kind: 'revive'; body: number; way: CellCenter[]; shaken: number };

/** A search under way: the spot it's looking round now, the hiding spots still to check. */
export interface Search {
  at: CellCenter;
  /** The hiding spots still to check, nearest first; null until it has looked round the first spot. */
  spots: CellCenter[] | null;
  /** Which way it faced when it got there: it looks round either side of it. Null on the way. */
  facing: number | null;
  /** Seconds spent looking round this spot. */
  looked: number;
}

export interface Guard {
  patrol: Patrol;
  /** The meter, 0..1: how sure it is it's seen someone. Full is caught. */
  alert: number;
  state: GuardState;
  /** Seconds in this state (for the machine's own states). */
  since: number;
  /** Where its attention is: where it last saw you, the noise, the clue, the alarm. */
  lookAt: CellCenter | null;
  /** What `lookAt` is; null on its round. */
  lead: Lead | null;
  /** The points still to walk: to look, to search, to hunt, or back to its round. */
  way: CellCenter[];
  search: Search | null;
  /** Where it left its round, and which way it faced: where `returning` takes it. */
  left: Eye | null;
  /** Seconds it stays wary after a search: it makes you out quicker. */
  wary: number;
  /** Blaster hits taken: enough for its kind and it's stunned. */
  hits: number;
  /** Seconds since it drew on Danilo, drawing or firing; 0 otherwise. */
  fight: number;
  /** Raising the alarm or reviving a body; null otherwise. */
  task: GuardTask | null;
  /** Woken from dozing (#209): it won't doze off again until the next Try again. */
  woken: boolean;
}

/** Past `meter` on a sighting it stops, turns and stares; past `sure`, once it loses you, it comes to look. */
export const SUSPICIOUS = {
  meter: 0.3,
  sure: 0.6,
  /** Turned to a noise, it listens this long before it walks over: the head turn comes first. */
  noiseBeat: 0.5,
  /** Within this of facing something (radians), it's facing it. */
  facing: 0.2,
  /** A noise it can't walk to: it stares that way this long, then goes back to its round. */
  noWayStare: 2.5
} as const;

/** Going to look, it hurries a little; it stops this short of the spot. Within `sameSpot`, a noise is the same one. */
export const INVESTIGATE = { hurry: 1.3, stopShort: 1, sameSpot: 1.5 } as const;

/**
 * A search: a long look round the spot (`lookSeconds`), then up to `spots`
 * hiding spots within `reach` metres' walk (dark corners, and anywhere out of
 * sight of the spot), at least `spread` apart and `nearest` from the spot,
 * each a shorter look (`spotSeconds`). Looking, it sweeps `sweep` radians
 * either side, `sweepRate` radians a second. A noise gets the look round
 * only: nobody was seen.
 */
export const SEARCH = {
  lookSeconds: 4.5,
  spotSeconds: 2.5,
  sweep: 0.9,
  sweepRate: 1.4,
  hurry: 1.15,
  reach: 6,
  spots: 3,
  spread: 2.5,
  nearest: 1.5
} as const;

/** Hunting (the ship on alarm), it runs; a new alarm spot within `sameSpot` of the one it's after is the same. */
const HUNT = { run: 1.5, sameSpot: 3 } as const;

/**
 * The combat stub (#269 fills it): a hunter that finds Danilo stands, turns on
 * him quicker than it would just staring, and makes him out quicker.
 */
const COMBAT = { fill: 1.5, turn: 2 } as const;

/** After a search it stays wary this long: it makes you out this much quicker. */
export const WARY = { seconds: 45, fill: 1.4 } as const;

/**
 * Through glass a look can't catch him (#214): the meter tops out here, and
 * that full look sends it round by the way through to where it saw him.
 */
const FULL_THROUGH_GLASS = 0.99;

export function startGuard(plan: GuardPlan): Guard {
  const patrol = startPatrol(plan.route);
  return {
    patrol,
    alert: 0,
    state: atDozingPost(plan.route, patrol) ? 'dozing' : 'patrol',
    since: 0,
    lookAt: null,
    lead: null,
    way: [],
    search: null,
    left: null,
    wary: 0,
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
 * open, the alarm): not out of it, fighting, in combat, fleeing, on a task, or dozing.
 */
export const isFree = (guard: Guard) =>
  !isOutOfIt(guard) &&
  !isFighting(guard) &&
  !guard.task &&
  guard.state !== 'fleeing' &&
  guard.state !== 'combat' &&
  !isDozing(guard);

/** Off its round, it remembers where it left it (once: a second distraction doesn't move it). */
const leftFrom = (guard: Guard): Eye => guard.left ?? { x: guard.patrol.x, z: guard.patrol.z, yaw: guard.patrol.yaw };

/** Into `state`, its clock started over. */
const enter = (guard: Guard, state: MindState, change: Partial<Guard> = {}): Guard => ({
  ...guard,
  ...change,
  state,
  since: 0
});

/** Short of the spot (or whatever it's going to) by `INVESTIGATE.stopShort`, along the last stretch of the way. */
export function shortOf(way: CellCenter[], from: CellCenter): CellCenter[] {
  const end = way[way.length - 1];
  const before = way[way.length - 2] ?? from;
  const length = Math.hypot(end.x - before.x, end.z - before.z);
  if (length <= INVESTIGATE.stopShort) return way.length > 1 ? way.slice(0, -1) : [before];
  const keep = (length - INVESTIGATE.stopShort) / length;
  return [...way.slice(0, -1), { x: before.x + (end.x - before.x) * keep, z: before.z + (end.z - before.z) * keep }];
}

const near = (a: CellCenter | null, b: CellCenter, within: number) => !!a && Math.hypot(a.x - b.x, a.z - b.z) < within;

const spot = ({ x, z }: CellCenter): CellCenter => ({ x, z });

/** A search starting at `at`: the long look round there first. */
const searchAt = (at: CellCenter): Search => ({ at: spot(at), spots: null, facing: null, looked: 0 });

/**
 * It saw something wrong at `at` (the armoury cage standing open, where it
 * lost Danilo in a fight, where a body lay, where it pressed the alarm): it
 * searches there, the spot first, then the hiding spots round it. Unreachable,
 * it looks from where it stands.
 */
export function startSearch(room: RealWorldRoom, guard: Guard, at: CellCenter, doorsOpen: boolean): Guard {
  const way = wayTo(room, guard.patrol, at, doorsOpen);
  return enter(guard, 'searching', {
    alert: Math.max(guard.alert, SUSPICIOUS.sure),
    lookAt: spot(at),
    lead: 'clue',
    way: way ? shortOf(way, guard.patrol) : [],
    search: searchAt(at),
    left: leftFrom(guard),
    task: null
  });
}

/**
 * The ship went to alarm (#265), last known at `at`: a free guard hunts there,
 * then searches round it. Not one staring at Danilo already, nor one already
 * after the same spot; unchanged too if it has no way there. #269 builds on it.
 */
export function answerAlarm(room: RealWorldRoom, guard: Guard, at: CellCenter, doorsOpen: boolean): Guard {
  if (!isFree(guard) || (guard.state === 'suspicious' && guard.lead === 'sight')) return guard;
  const after = guard.state === 'hunting' || guard.state === 'searching' || guard.state === 'investigating';
  if (after && near(guard.lookAt, at, HUNT.sameSpot)) return guard;
  const way = wayTo(room, guard.patrol, at, doorsOpen);
  if (!way) return guard;
  return enter(guard, 'hunting', {
    lookAt: spot(at),
    lead: 'alarm',
    way: shortOf(way, guard.patrol),
    search: null,
    left: leftFrom(guard),
    woken: true
  });
}

/**
 * Called off to a break (#202): one off its round to look or search drops it
 * and walks to its spot; one staring at Danilo keeps staring.
 */
export function offToBreak(guard: Guard): Guard {
  const roaming =
    guard.state === 'investigating' ||
    guard.state === 'searching' ||
    guard.state === 'hunting' ||
    guard.state === 'returning';
  const cleared = { ...guard, way: [], search: null, left: null };
  return roaming ? enter(cleared, 'patrol', { lead: null, lookAt: null }) : cleared;
}

// ---------------------------------------------------------------- senses

/** At its dozing post, on its round, and never woken: blind to everything. */
const isAsleep = (route: Route, guard: Guard) =>
  !guard.woken && (guard.state === 'patrol' || isDozing(guard)) && atDozingPost(route, guard.patrol);

/** How much quicker than plain sight it makes you out: wary after a search, sure of you in combat. */
const fillBoost = (guard: Guard) => (guard.state === 'combat' ? COMBAT.fill : 1) * (guard.wary > 0 ? WARY.fill : 1);

/** What it took in this frame. */
interface Senses {
  /** Its meter now. */
  alert: number;
  /** Where it sees Danilo, if it does. */
  seen: CellCenter | null;
  /** A full look through glass (#214): it can't catch him from there, it goes round. */
  goesRound: boolean;
  /** The noise it hears (the last one, if more than one), if any. */
  heard: Noise | null;
}

/**
 * One frame's look for the player (null: not on this deck) and listen for
 * `noises`. Asleep, it sees nothing, but hears. Seeing him fills the meter
 * (quicker wary, or in combat); out of sight it drains.
 */
function sense(
  room: RealWorldRoom,
  plan: GuardPlan,
  guard: Guard,
  player: CellCenter | null,
  noises: readonly Noise[],
  doorsOpen: boolean,
  dt: number,
  sight: number
): Senses {
  const heard = noises.filter((noise) => hears(room.walls, guard.patrol, noise, doorsOpen)).pop() ?? null;
  const looking = player && !isAsleep(plan.route, guard) ? player : null;
  const rate = looking ? noticeRate(room, doorsOpen, plan.kind, guard.patrol, looking, sight) : 0;
  if (!looking || !rate)
    return { alert: Math.max(0, guard.alert - STEALTH.drain * dt), seen: null, goesRound: false, heard };
  const full = throughGlass(room, guard.patrol, looking) ? FULL_THROUGH_GLASS : 1;
  const alert = Math.min(full, guard.alert + rate * fillBoost(guard) * dt);
  return { alert, seen: spot(looking), goesRound: full < 1 && alert >= full, heard };
}

// ---------------------------------------------------------------- transitions

/** States that drop what they're doing for a noise: on its round, or off it looking for something it didn't see. */
const HEEDS_NOISE: ReadonlySet<GuardState> = new Set([
  'patrol',
  'dozing',
  'returning',
  'investigating',
  'searching',
  'hunting'
]);

/** A noise it should turn to: one it's not already after (a can still rattling where it's headed is the same one). */
function freshNoise(guard: Guard, heard: Noise | null): Noise | null {
  if (!heard) return null;
  const after = guard.lead === 'noise' || guard.lead === 'clue' || guard.state === 'searching';
  return after && near(guard.lookAt, heard, INVESTIGATE.sameSpot) ? null : heard;
}

/** Saw something past the mark: it stops and stares (a hunter that finds him engages). */
function spotted(guard: Guard, seen: CellCenter): Guard {
  const change = { lookAt: seen, lead: 'sight' as const, way: [], search: null, left: leftFrom(guard) };
  return enter(guard, guard.state === 'hunting' ? 'combat' : 'suspicious', change);
}

/** Heard a noise: it stops and turns to it first (woken, if it was asleep). */
const heardIt = (guard: Guard, noise: Noise): Guard =>
  enter(guard, 'suspicious', {
    lookAt: spot(noise),
    lead: 'noise',
    way: [],
    search: null,
    left: leftFrom(guard),
    woken: true
  });

/** Off to look at `lookAt`: the walk there. Null if there's no way. */
function goLook(room: RealWorldRoom, guard: Guard, doorsOpen: boolean): Guard | null {
  const way = guard.lookAt && wayTo(room, guard.patrol, guard.lookAt, doorsOpen);
  return way ? enter(guard, 'investigating', { way: shortOf(way, guard.patrol) }) : null;
}

/** Back to where it left its round: the walk back. */
function goBack(room: RealWorldRoom, guard: Guard, doorsOpen: boolean): Guard {
  const { left } = guard;
  if (!left) return enter(guard, 'patrol', { lead: null, lookAt: null, way: [], search: null });
  return enter(guard, 'returning', { way: wayTo(room, guard.patrol, left, doorsOpen) ?? [left], search: null });
}

/** Facing `lookAt`, near enough. */
const facingLook = ({ patrol, lookAt }: Guard) =>
  !!lookAt &&
  Math.abs(angleBetween(patrol.yaw, yawTowards(patrol.x, patrol.z, lookAt.x, lookAt.z))) < SUSPICIOUS.facing;

/** Suspicious of a noise: turned to it and listened a beat, it walks over; with no way there, back to its round. */
function decideNoise(room: RealWorldRoom, guard: Guard, doorsOpen: boolean): Guard {
  if (guard.since < SUSPICIOUS.noiseBeat || !facingLook(guard)) return guard;
  const going = goLook(room, guard, doorsOpen);
  if (going) return going;
  return guard.since >= SUSPICIOUS.noWayStare ? goBack(room, guard, doorsOpen) : guard;
}

/**
 * Suspicious of something it saw: it stares while it sees you. A full look
 * through glass, or sure and then lost, it comes to look; calmed right down,
 * back to its round.
 */
function decideSight(room: RealWorldRoom, guard: Guard, senses: Senses, doorsOpen: boolean): Guard {
  if (senses.seen) {
    const watching = { ...guard, lookAt: senses.seen };
    return senses.goesRound ? (goLook(room, watching, doorsOpen) ?? watching) : watching;
  }
  if (guard.alert >= SUSPICIOUS.sure) return goLook(room, guard, doorsOpen) ?? guard;
  return guard.alert <= 0 ? goBack(room, guard, doorsOpen) : guard;
}

function decideSuspicious(room: RealWorldRoom, guard: Guard, senses: Senses, doorsOpen: boolean): Guard {
  if (guard.lead === 'sight') return decideSight(room, guard, senses, doorsOpen);
  if (senses.seen && guard.alert >= SUSPICIOUS.meter) return spotted(guard, senses.seen);
  const noise = freshNoise(guard, senses.heard);
  if (noise) return heardIt(guard, noise);
  return decideNoise(room, guard, doorsOpen);
}

/** Combat (stub, #269): facing him while it sees him; lose him, and it searches where it last saw him. */
function decideCombat(room: RealWorldRoom, guard: Guard, senses: Senses, doorsOpen: boolean): Guard {
  if (senses.seen) return { ...guard, lookAt: senses.seen };
  const searching = guard.lookAt ? startSearch(room, guard, guard.lookAt, doorsOpen) : guard;
  return { ...searching, alert: guard.alert, lead: 'sight' };
}

/** What it sees and hears changes its state: the transitions. The state's own frame (`act`) comes after. */
function decide(room: RealWorldRoom, guard: Guard, senses: Senses, doorsOpen: boolean): Guard {
  const now = { ...guard, alert: senses.alert };
  if (senses.alert >= 1) return enter(now, 'caught', { lookAt: senses.seen ?? guard.lookAt, way: [], search: null });
  if (now.state === 'suspicious') return decideSuspicious(room, now, senses, doorsOpen);
  if (now.state === 'combat') return decideCombat(room, now, senses, doorsOpen);
  if (senses.seen && senses.alert >= SUSPICIOUS.meter) return spotted(now, senses.seen);
  const noise = HEEDS_NOISE.has(now.state) ? freshNoise(now, senses.heard) : null;
  return noise ? heardIt(now, noise) : now;
}

// ---------------------------------------------------------------- each state's frame

/** Walk the next stretch of `way` at `pace`; true in `arrived` once there's none left. */
function walkWay(guard: Guard, pace: Pick<Route, 'speed' | 'turnSpeed'>, dt: number) {
  const [next, ...rest] = guard.way;
  if (!next) return { guard: { ...guard, patrol: { ...guard.patrol, moving: false } }, arrived: true };
  const walked = walkToward(guard.patrol, next, pace, dt);
  return { guard: walked ? { ...guard, patrol: walked } : { ...guard, way: rest }, arrived: false };
}

const paced = (route: Route, by: number) => ({ speed: route.speed * by, turnSpeed: route.turnSpeed * by });

/** Stood still, turning towards `lookAt` at `turn` radians a second (instantly: `Infinity`). */
function turnToLook(guard: Guard, turn: number, dt: number): Guard {
  const { patrol, lookAt } = guard;
  const towards = lookAt ? yawTowards(patrol.x, patrol.z, lookAt.x, lookAt.z) : patrol.yaw;
  return { ...guard, patrol: { ...patrol, yaw: turnTowards(patrol.yaw, towards, turn * dt), moving: false } };
}

/** One frame of its round; back at (or still at) its dozing post and never woken, it nods off. */
function walkRound(route: Route, guard: Guard, dt: number): Guard {
  const patrol = stepPatrol(route, guard.patrol, dt);
  const dozes = !guard.woken && atDozingPost(route, patrol);
  const state = dozes ? 'dozing' : 'patrol';
  return state === guard.state ? { ...guard, patrol } : enter({ ...guard, patrol }, state);
}

/** Investigating: walk over; there, it searches the spot (a noise: the look round only). */
function actInvestigating(guard: Guard, route: Route, dt: number): Guard {
  const { guard: walked, arrived } = walkWay(guard, paced(route, INVESTIGATE.hurry), dt);
  if (!arrived || !guard.lookAt) return walked;
  return enter(walked, 'searching', { search: searchAt(guard.lookAt) });
}

/** Hunting: run to the alarm's spot; there, it searches round it. */
function actHunting(guard: Guard, route: Route, dt: number): Guard {
  const { guard: walked, arrived } = walkWay(guard, paced(route, HUNT.run), dt);
  if (!arrived || !guard.lookAt) return walked;
  return enter(walked, 'searching', { search: searchAt(guard.lookAt) });
}

/** Returning: walk back to where it left its round, face the way it faced, and carry on. */
function actReturning(guard: Guard, route: Route, dt: number): Guard {
  const { guard: walked, arrived } = walkWay(guard, route, dt);
  const { left } = guard;
  if (!arrived || !left) return arrived ? enter(walked, 'patrol', { lead: null, lookAt: null }) : walked;
  const yaw = turnTowards(walked.patrol.yaw, left.yaw, route.turnSpeed * dt);
  const patrol = { ...walked.patrol, yaw };
  if (Math.abs(angleBetween(yaw, left.yaw)) >= 1e-3) return { ...walked, patrol };
  return enter({ ...walked, patrol }, 'patrol', { lead: null, lookAt: null, left: null });
}

/**
 * Hiding spots round `at` for a search: the floor within `SEARCH.reach`
 * metres' walk that's dark or out of sight of `at`, the darkest first, spread
 * out, then in the order it'd walk them from `at`. Where Danilo really is
 * plays no part: it searches where someone could hide, not where he is.
 */
export function hidingSpots(room: RealWorldRoom, at: CellCenter, doorsOpen: boolean): CellCenter[] {
  const scored = floorAround(room, at, SEARCH.reach, doorsOpen)
    .filter((point) => !near(point, at, SEARCH.nearest))
    .map((point) => {
      const hidden = !hasLineOfSight(room, doorsOpen, at, point);
      const dark = 1 - lightAt(room, point.x, point.z);
      return { point, score: dark + (hidden ? 1 : 0), hides: hidden || dark >= 1 - STEALTH.darkLight };
    })
    .filter(({ hides }) => hides)
    .sort((a, b) => b.score - a.score);
  const picked: CellCenter[] = [];
  for (const { point } of scored) {
    if (picked.length >= SEARCH.spots) break;
    if (picked.every((other) => !near(other, point, SEARCH.spread))) picked.push(point);
  }
  return nearestFirst(picked, at);
}

/** `points` in the order someone at `from` would walk them, always to the nearest next. */
function nearestFirst(points: CellCenter[], from: CellCenter): CellCenter[] {
  const left = [...points];
  const order: CellCenter[] = [];
  let at = from;
  while (left.length) {
    let best = 0;
    left.forEach((point, i) => {
      if (Math.hypot(point.x - at.x, point.z - at.z) < Math.hypot(left[best].x - at.x, left[best].z - at.z)) best = i;
    });
    at = left.splice(best, 1)[0];
    order.push(at);
  }
  return order;
}

/** The next hiding spot it can walk to, and the way there; done when there's none left. */
function nextSpot(room: RealWorldRoom, guard: Guard, spots: CellCenter[], doorsOpen: boolean): Guard {
  for (let i = 0; i < spots.length; i++) {
    const way = wayTo(room, guard.patrol, spots[i], doorsOpen);
    if (!way) continue;
    const search: Search = { at: spots[i], spots: spots.slice(i + 1), facing: null, looked: 0 };
    return { ...guard, way: shortOf(way, guard.patrol), search };
  }
  // Nothing found: back to its round, wary for a while.
  return goBack(room, { ...guard, wary: WARY.seconds }, doorsOpen);
}

/** Looking round where it stands, either side of the way it faced getting there. */
function lookRound(guard: Guard, search: Search, route: Route, dt: number): Guard {
  const { patrol } = guard;
  const facing =
    search.facing ??
    (near(patrol, search.at, 0.3) ? patrol.yaw : yawTowards(patrol.x, patrol.z, search.at.x, search.at.z));
  const looked = search.looked + dt;
  const yaw = facing + Math.sin(looked * SEARCH.sweepRate) * SEARCH.sweep;
  const turned = { ...patrol, yaw: turnTowards(patrol.yaw, yaw, route.turnSpeed * SEARCH.hurry * dt), moving: false };
  return { ...guard, patrol: turned, search: { ...search, facing, looked } };
}

/**
 * Searching: walk to the spot, look round it; then on to each hiding spot
 * near it, a shorter look round each; then back to its round.
 */
function actSearching(room: RealWorldRoom, guard: Guard, route: Route, doorsOpen: boolean, dt: number): Guard {
  const { search } = guard;
  if (!search) return goBack(room, guard, doorsOpen);
  const { guard: walked, arrived } = walkWay(guard, paced(route, SEARCH.hurry), dt);
  if (!arrived) return walked;
  const looking = lookRound(walked, search, route, dt);
  const lookFor = search.spots === null ? SEARCH.lookSeconds : SEARCH.spotSeconds;
  if (looking.search!.looked < lookFor - 1e-9) return looking;
  const spots = search.spots ?? (guard.lead === 'noise' ? [] : hidingSpots(room, search.at, doorsOpen));
  return nextSpot(room, looking, spots, doorsOpen);
}

/** The state's own frame: walk, look, turn. */
function act(room: RealWorldRoom, route: Route, guard: Guard, doorsOpen: boolean, dt: number): Guard {
  switch (guard.state) {
    case 'patrol':
    case 'dozing':
      return walkRound(route, guard, dt);
    case 'suspicious':
      return turnToLook(guard, route.turnSpeed, dt);
    case 'investigating':
      return actInvestigating(guard, route, dt);
    case 'searching':
      return actSearching(room, guard, route, doorsOpen, dt);
    case 'hunting':
      return actHunting(guard, route, dt);
    case 'combat':
      return turnToLook(guard, route.turnSpeed * COMBAT.turn, dt);
    case 'returning':
      return actReturning(guard, route, dt);
    default:
      return turnToLook(guard, Infinity, dt);
  }
}

/**
 * One frame of the machine: look for the player (null: not on this deck) and
 * listen for `noises`, change state on what it took in, then do the state's
 * frame. `sight`: how much further than usual it sees (the ship's alert).
 * `plan`'s route is the round it walks now (an errand on a break, paced by the
 * ship's alert). Caught, stunned or gone, it does nothing.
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
  if (isOutOfIt(guard) || !inMind(guard)) return guard;
  const aged = { ...guard, since: guard.since + dt, wary: Math.max(0, guard.wary - dt) };
  const senses = sense(room, plan, aged, player, noises, doorsOpen, dt, sight);
  return act(room, plan.route, decide(room, aged, senses, doorsOpen), doorsOpen, dt);
}

// ---------------------------------------------------------------- cues

/**
 * What it calls out on going into `guard`'s state from `from`: the cue you
 * read with the "?" or "!" over its head and the head turn. Null where
 * nothing's worth saying (back on its round, nodding off, stunned).
 */
export function callFor(from: GuardState, guard: Guard): string | null {
  const { state, lead } = guard;
  if (state === from) return null;
  if (state === 'suspicious') return from === 'dozing' ? 'Wha—?' : lead === 'noise' ? 'Hm?' : 'Who’s there?';
  return CALLS[state] ?? null;
}

const CALLS: Partial<Record<GuardState, string>> = {
  investigating: 'I’ll take a look.',
  searching: 'Where are you…',
  hunting: 'On my way!',
  combat: 'There!',
  returning: 'Must’ve been nothing.',
  caught: 'Got you!',
  raising: 'Intruder!',
  reviving: 'Man down!',
  drawing: 'Freeze!',
  fleeing: 'Hull breach!'
};
