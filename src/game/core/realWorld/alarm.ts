import type { Point3 } from './aim';
import { wayTo } from './hearing';
import type { CellCenter, RealWorldRoom } from './labRoom';
import { turnTowards, walkToward, yawTowards, type Route } from './patrol';
import { isFighting, isOutOfIt, noticeRate, shortOf, startSearch, type Guard, type GuardPlan } from './stealth';

/**
 * Shots have consequences (#187). Every shot is a big noise. An alien that
 * saw Danilo shoot runs to the nearest alarm panel and raises **high alert**
 * there (stun it on the way, or hack the panel first, and it doesn't): faster
 * rounds, longer sight, no break-time hack, until it dies down after a quiet
 * minute.
 */
export const ALARM = {
  /** How far off a shot is heard: further than a can clattering down. */
  shotReach: 12,
  /** Running to the panel, it goes this much quicker than its round. */
  run: 1.6,
  /** Seconds at the panel, pressing, before the alarm goes off. */
  pressSeconds: 1,
  /** High alert dies down this long after the last incident. */
  highAlertSeconds: 60,
  /** On high alert, rounds go this much quicker, and everyone sees this much further. */
  pace: 1.25,
  sight: 1.25,
  /** Kneeling by a stunned one, shaking it this long before it comes to. */
  reviveSeconds: 5,
  /** Hurrying over to a body, this much quicker than its round. */
  hurry: 1.3
} as const;

/** An alarm panel on a wall: its face (what you aim at to hack it), and where an alien stands to press it. */
export interface AlarmPanel {
  id: string;
  face: Point3;
  stand: CellCenter;
}

export interface AlarmPlan {
  panels: readonly AlarmPanel[];
}

/** High alert, while it's on: seconds until it dies down, unless something else happens. */
export interface HighAlert {
  left: number;
}

const wayLength = (from: CellCenter, way: readonly CellCenter[]) => {
  let length = 0;
  let at = from;
  for (const point of way) {
    length += Math.hypot(point.x - at.x, point.z - at.z);
    at = point;
  }
  return length;
};

/**
 * `guard` saw Danilo shoot from `seen`: it drops everything and runs for the
 * nearest panel it can get to (hacked or not: it doesn't know). Unchanged if
 * it can't get to any.
 */
export function startRaise(
  room: RealWorldRoom,
  alarm: AlarmPlan,
  guard: Guard,
  seen: CellCenter,
  doorsOpen: boolean
): Guard {
  let panel = -1;
  let way: CellCenter[] = [];
  let shortest = Infinity;
  alarm.panels.forEach(({ stand }, i) => {
    const there = wayTo(room, guard.patrol, stand, doorsOpen);
    const length = there ? wayLength(guard.patrol, there) : Infinity;
    if (!there || length >= shortest) return;
    panel = i;
    way = there;
    shortest = length;
  });
  if (panel < 0) return guard;
  return {
    ...guard,
    state: 'raising',
    alert: 1,
    lookAt: { x: seen.x, z: seen.z },
    investigation: null,
    fight: 0,
    task: { kind: 'raise', panel, way, pressed: 0, seen: { x: seen.x, z: seen.z } }
  };
}

/**
 * One frame of a `raising` alien: run there, face the panel, press it. Once
 * it's pressed long enough, it goes searching where it saw Danilo shoot;
 * `raised` if the panel wasn't hacked.
 */
export function stepRaise(
  room: RealWorldRoom,
  alarm: AlarmPlan,
  route: Route,
  guard: Guard,
  hacked: readonly boolean[],
  doorsOpen: boolean,
  dt: number
): { guard: Guard; raised: boolean } {
  const { task, patrol } = guard;
  if (task?.kind !== 'raise') return { guard, raised: false };
  const pace = { speed: route.speed * ALARM.run, turnSpeed: route.turnSpeed * ALARM.run };
  const [next, ...rest] = task.way;
  if (next) {
    const walked = walkToward(patrol, next, pace, dt);
    const ran = walked ? { ...guard, patrol: walked } : { ...guard, task: { ...task, way: rest } };
    return { guard: ran, raised: false };
  }
  const { face } = alarm.panels[task.panel];
  const yaw = turnTowards(patrol.yaw, yawTowards(patrol.x, patrol.z, face.x, face.z), pace.turnSpeed * dt);
  const pressed = task.pressed + dt;
  if (pressed < ALARM.pressSeconds - 1e-9)
    return {
      guard: { ...guard, patrol: { ...patrol, yaw, moving: false }, task: { ...task, pressed } },
      raised: false
    };
  const done: Guard = { ...guard, patrol: { ...patrol, yaw, moving: false }, state: 'searching', task: null };
  return { guard: startSearch(room, done, task.seen, doorsOpen), raised: !hacked[task.panel] };
}

/** Raised, or something else happened on high alert: the quiet minute starts over. */
export const raiseHighAlert = (): HighAlert => ({ left: ALARM.highAlertSeconds });

/** `dt` seconds on: high alert dies down once its quiet minute is up. */
export function stepHighAlert(highAlert: HighAlert | null, dt: number): HighAlert | null {
  if (!highAlert) return null;
  const left = highAlert.left - dt;
  return left > 0 ? { left } : null;
}

/** Free to notice a body: on its round or looking about, not out of it, fighting, fleeing, or on a task. */
const isFree = (guard: Guard) => !isOutOfIt(guard) && !isFighting(guard) && !guard.task && guard.state !== 'fleeing';

/**
 * A free alien that sees a stunned one nobody's seeing to goes over to it
 * (orange: it's found a body) to shake it awake. No alarm for a body. Writes
 * the finders into `guards`.
 */
export function spotBodies(
  room: RealWorldRoom,
  plans: readonly GuardPlan[],
  guards: Guard[],
  doorsOpen: boolean,
  sight: number
): void {
  guards.forEach((body, j) => {
    if (body.state !== 'stunned') return;
    if (guards.some(({ task }) => task?.kind === 'revive' && task.body === j)) return;
    const finder = guards.findIndex(
      (guard, i) => isFree(guard) && !!noticeRate(room, doorsOpen, plans[i].kind, guard.patrol, body.patrol, sight)
    );
    if (finder < 0) return;
    const guard = guards[finder];
    const way = wayTo(room, guard.patrol, body.patrol, doorsOpen);
    if (!way) return;
    guards[finder] = {
      ...guard,
      state: 'reviving',
      lookAt: { x: body.patrol.x, z: body.patrol.z },
      investigation: null,
      task: { kind: 'revive', body: j, way: shortOf(way, guard.patrol), shaken: 0 }
    };
  });
}

/**
 * One frame of a `reviving` alien: over to the body, then kneeling, shaking
 * it. It still keeps an eye out: `rate` is how fast it's making Danilo out
 * (0: it can't see him). Full, it's caught him, and the body waits.
 */
export function stepRevive(route: Route, guard: Guard, body: Guard, rate: number, dt: number): Guard {
  const { task, patrol } = guard;
  if (task?.kind !== 'revive') return guard;
  const alert = rate ? Math.min(1, guard.alert + rate * dt) : guard.alert;
  if (alert >= 1) return { ...guard, alert, state: 'caught', task: null, patrol: { ...patrol, moving: false } };
  const pace = { speed: route.speed * ALARM.hurry, turnSpeed: route.turnSpeed * ALARM.hurry };
  const [next, ...rest] = task.way;
  if (next) {
    const walked = walkToward(patrol, next, pace, dt);
    return walked ? { ...guard, alert, patrol: walked } : { ...guard, alert, task: { ...task, way: rest } };
  }
  const towards = yawTowards(patrol.x, patrol.z, body.patrol.x, body.patrol.z);
  const yaw = turnTowards(patrol.yaw, towards, pace.turnSpeed * dt);
  return { ...guard, alert, patrol: { ...patrol, yaw, moving: false }, task: { ...task, shaken: task.shaken + dt } };
}

/**
 * Each body shaken long enough comes to, its hits forgotten; it and the one
 * that woke it both search round where it lay. Writes them into `guards`.
 */
export function wakeBodies(room: RealWorldRoom, guards: Guard[], doorsOpen: boolean): void {
  guards.forEach((guard, i) => {
    const { task } = guard;
    if (task?.kind !== 'revive' || task.shaken < ALARM.reviveSeconds - 1e-9) return;
    const body = guards[task.body];
    const spot = { x: body.patrol.x, z: body.patrol.z };
    const woken: Guard = { ...body, state: 'searching', hits: 0, alert: 0, task: null };
    guards[task.body] = startSearch(room, woken, spot, doorsOpen);
    guards[i] = startSearch(room, { ...guard, state: 'searching', task: null }, spot, doorsOpen);
  });
}

/** How far a `raising` alien has got pressing its panel, or a `reviving` one shaking its body, 0..1; 0 otherwise. */
export function taskProgress({ task }: Guard): number {
  if (task?.kind === 'raise') return Math.min(1, task.pressed / ALARM.pressSeconds);
  if (task?.kind === 'revive') return Math.min(1, task.shaken / ALARM.reviveSeconds);
  return 0;
}
