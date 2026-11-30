import { aimMiss, type Point3, type View } from './aim';
import {
  ALARM,
  raiseHighAlert,
  spotBodies,
  startRaise,
  stepHighAlert,
  stepRaise,
  stepRevive,
  wakeBodies,
  type AlarmPlan,
  type HighAlert
} from './alarm';
import { aimedGuard, hit, pullTrigger, startCharge, stepCharge, type Charge } from './blaster';
import { callBreak, stepBreak, type BreakTime, type BreakTimePlan } from './breakTime';
import { isInside, type Area, type CellCenter, type RealWorldRoom } from './labRoom';
import { startPatrol, stepPatrol, type Patrol, type Route } from './patrol';
import { draw, isDowned, startHurt, stepFight, stepHurt, type Hurt } from './shootBack';
import {
  isFighting,
  isOutOfIt,
  noticeRate,
  startGuard,
  startSearch,
  stepGuard,
  type Guard,
  type GuardPlan
} from './stealth';
import type { Noise } from './throwables';

/**
 * The run across the ship deck (#145), from the storeroom to the story stop
 * (for now, the blaster in its cage): the cleaning drone that opens the storeroom's door, the aliens on
 * their rounds, the checkpoints, getting caught, and getting there.
 */

/** Where you start again when caught: the latest one reached, never one of a lower rank. */
export interface Checkpoint {
  id: string;
  rank: number;
  /** Walk in here to reach it; none: reached by what you do there (taking the blaster). */
  area?: Area;
  spawn: CellCenter;
}

export interface DronePlan {
  docks: readonly CellCenter[];
  /** The service door's inside face; it opens for a drone this close. */
  door: CellCenter;
  /** Out through the door: where the round starts. */
  corridor: CellCenter;
  beat: Route;
}

/** The cliffhanger cards: which one ends this stretch picks its text. */
export type StoryStopId = 'armed';

/**
 * Where this stretch of the story ends for now: walk into `area` (with the
 * blaster in hand, if it's `armed`) and the card `id` comes up.
 */
export interface StoryStop {
  id: StoryStopId;
  area: Area;
  armed?: boolean;
}

/** The armoury cage in the security post: the release button on the desk, the blaster inside. */
export interface CagePlan {
  /** In front of it: an alien that sees it standing open comes to look. */
  front: CellCenter;
  /** The release button on the officer's desk. */
  button: Point3;
  /** The blaster on its pegs inside. */
  blaster: Point3;
  /** The checkpoint taking it sets. */
  checkpoint: string;
}

/** An alarm panel, by its plan `id`: hacked, pressing it does nothing. */
export type AlarmSwitch = `alarm:${string}`;

/** Something on the deck worked by hand: the cage's release button, the blaster in it, the PA panel, an alarm panel. */
export type DeckSwitch = 'release' | 'blaster' | 'pa' | AlarmSwitch;

/** Whether `what` is an alarm panel. */
export const isAlarmSwitch = (what: DeckSwitch | null): what is AlarmSwitch => !!what?.startsWith('alarm:');

export interface EscapePlan {
  room: RealWorldRoom;
  guards: readonly GuardPlan[];
  checkpoints: readonly Checkpoint[];
  drones: DronePlan;
  /** The end of this stretch. Each slice of the story moves it on. */
  storyStop: StoryStop;
  cage: CagePlan;
  breakTime: BreakTimePlan;
  alarm: AlarmPlan;
}

/** The drone you woke: which dock it came from, rolling out of the storeroom or out on its round. */
export interface Drone {
  dock: number;
  phase: 'rolling' | 'cleaning';
  patrol: Patrol;
}

export interface Escape {
  guards: Guard[];
  /** Null while both drones are asleep. */
  drone: Drone | null;
  /** The storeroom door: once a drone opens it, it stays open. */
  doorOpen: boolean;
  /** The armoury cage, swung open by the button on the desk. */
  cageOpen: boolean;
  /** Which aliens (in `guards` order) have seen it standing open: each searches once. */
  cageSeen: readonly boolean[];
  /** The blaster is in Danilo's hand. */
  armed: boolean;
  /** The blaster's heat. */
  charge: Charge;
  /** How many aliens Danilo has stunned, quietly counted: never shown in OB4. */
  stuns: number;
  /** Called over the PA: the aliens are off to the break room, or on their way back. */
  breakTime: BreakTime | null;
  /** Danilo's hit meter: armed aliens shoot back. */
  hurt: Hurt;
  /** Raised at an alarm panel by an alien that saw Danilo shoot; null while the ship is calm. */
  highAlert: HighAlert | null;
  /** Which alarm panels (in the plan's order) Danilo has hacked: pressing one does nothing. */
  panelsHacked: readonly boolean[];
  checkpoint: number;
  /** Caught unarmed, or downed armed: everything holds still behind the sting card until `retry`. */
  caught: boolean;
  /** Reached the plan's story stop: the end of this stretch, for now. */
  storyStop: StoryStopId | null;
}

/** A drone opens the door from this close. */
const DOOR_REACH = 1.1;
/** A drone's pause in front of the door while it slides open. */
const DOOR_WAIT = 1.2;
const DRONE_SPEED = 0.9;

export const startEscape = (plan: EscapePlan): Escape => ({
  guards: plan.guards.map(startGuard),
  drone: null,
  doorOpen: false,
  cageOpen: false,
  cageSeen: plan.guards.map(() => false),
  armed: false,
  charge: startCharge(),
  stuns: 0,
  breakTime: null,
  hurt: startHurt(),
  highAlert: null,
  panelsHacked: plan.alarm.panels.map(() => false),
  checkpoint: 0,
  caught: false,
  storyStop: null
});

/**
 * Dev only, for playtests and browser checks (`?armed=1`): the deck as the
 * hack way leaves it, the service door opened by a drone, then break called
 * over the PA (its routes go through the door), the cage open, the blaster in hand.
 */
export function startArmed(plan: EscapePlan): Escape {
  const opened: Escape = { ...startEscape(plan), doorOpen: true };
  return (['pa', 'release', 'blaster'] as const).reduce((escape, what) => operate(plan, escape, what), opened);
}

/** A woken drone's way out: off the dock, to the door, through it. */
function rollOut(plan: DronePlan, dock: number): Route {
  const from = plan.docks[dock];
  const { door, corridor } = plan;
  return {
    mode: 'once',
    speed: DRONE_SPEED,
    turnSpeed: 2.4,
    posts: [
      { x: from.x, z: from.z },
      { x: from.x, z: door.z },
      { x: door.x + DOOR_REACH * 0.9, z: door.z, wait: DOOR_WAIT },
      corridor
    ]
  };
}

/** Wake a sleeping drone: it rolls off for the door. Only one goes; the other sleeps on. */
export function wakeDrone(plan: EscapePlan, escape: Escape, dock: number): Escape {
  if (escape.drone || !plan.drones.docks[dock]) return escape;
  return { ...escape, drone: { dock, phase: 'rolling', patrol: startPatrol(rollOut(plan.drones, dock)) } };
}

function stepDrone(plan: DronePlan, drone: Drone, dt: number): Drone {
  if (drone.phase === 'cleaning') return { ...drone, patrol: stepPatrol(plan.beat, drone.patrol, dt) };
  const patrol = stepPatrol(rollOut(plan, drone.dock), drone.patrol, dt);
  return patrol.done ? { ...drone, phase: 'cleaning', patrol: startPatrol(plan.beat) } : { ...drone, patrol };
}

/** The sleeping drone under the crosshair and within reach, if any. */
export function aimedDock(plan: EscapePlan, escape: Escape, view: View): number | null {
  if (escape.drone) return null;
  let best: number | null = null;
  let bestMiss = 0.6;
  plan.drones.docks.forEach((dock, index) => {
    const aim = aimMiss(view, { x: dock.x, y: 0.45, z: dock.z }, 3.2);
    if (aim && aim.miss < bestMiss) {
      best = index;
      bestMiss = aim.miss;
    }
  });
  return best;
}

/** How far the look ray may pass from a switch and still be on it, and how far you reach. */
const SWITCH_SLACK = 0.5;
const SWITCH_REACH = 2.2;

/** The switch under the crosshair and within reach that still does something, if any. */
export function aimedSwitch(plan: EscapePlan, escape: Escape, view: View): DeckSwitch | null {
  const at = (point: Point3) => {
    const aim = aimMiss(view, point, SWITCH_REACH);
    return !!aim && aim.miss < SWITCH_SLACK;
  };
  if (!escape.cageOpen && at(plan.cage.button)) return 'release';
  if (escape.cageOpen && !escape.armed && at(plan.cage.blaster)) return 'blaster';
  // On high alert, the break-time hack doesn't work.
  if (!escape.breakTime && !escape.highAlert && at(plan.breakTime.panel)) return 'pa';
  const panel = plan.alarm.panels.findIndex(({ face }, i) => !escape.panelsHacked[i] && at(face));
  return panel < 0 ? null : `alarm:${plan.alarm.panels[panel].id}`;
}

/**
 * Work `what`: the release button swings the cage open; taking the blaster
 * puts it in hand and sets the checkpoint after it; the PA panel calls break
 * time; an alarm panel is hacked.
 */
export function operate(plan: EscapePlan, escape: Escape, what: DeckSwitch): Escape {
  if (isAlarmSwitch(what)) {
    const id = what.slice('alarm:'.length);
    const panelsHacked = plan.alarm.panels.map(({ id: each }, i) => escape.panelsHacked[i] || each === id);
    return { ...escape, panelsHacked };
  }
  switch (what) {
    case 'release':
      return { ...escape, cageOpen: true };
    case 'blaster': {
      const checkpoint = plan.checkpoints.findIndex(({ id }) => id === plan.cage.checkpoint);
      return { ...escape, armed: true, checkpoint: checkpoint < 0 ? escape.checkpoint : checkpoint };
    }
    case 'pa':
      if (escape.highAlert) return escape;
      return { ...escape, ...callBreak(plan.room, plan.guards, escape.guards, plan.breakTime, escape.doorOpen) };
  }
}

/**
 * Pull the trigger, looking along `view` (room-local): the alien under the
 * crosshair takes a hit; one still standing draws on Danilo. Any other alien
 * that sees him shoot runs for an alarm panel. `hit` is which one (in `guards`
 * order), or null for a miss; `noise` is the shot's bang, for the aliens to hear next frame.
 */
export function shoot(
  plan: EscapePlan,
  escape: Escape,
  view: View
): { escape: Escape; fired: boolean; hit: number | null; noise: Noise | null } {
  const charge = escape.armed ? pullTrigger(escape.charge) : null;
  if (!charge) return { escape, fired: false, hit: null, noise: null };
  const noise: Noise = { x: view.x, z: view.z, reach: ALARM.shotReach };
  const target = aimedGuard(plan.room, escape.doorOpen, escape.guards, view);
  const guards = escape.guards.slice();
  if (target !== null) {
    const struck = hit(plan.guards[target].kind, guards[target]);
    // Hit and still standing: it turns on Danilo (a fight already on carries on).
    guards[target] = struck.state === 'stunned' || isFighting(struck) ? struck : draw(struck, view);
  }
  guards.forEach((guard, i) => {
    if (i === target || isOutOfIt(guard) || isFighting(guard) || guard.task) return;
    if (!noticeRate(plan.room, escape.doorOpen, plan.guards[i].kind, guard.patrol, view, sightOf(escape))) return;
    guards[i] = startRaise(plan.room, plan.alarm, guard, view, escape.doorOpen);
  });
  const stuns = escape.stuns + (target !== null && guards[target].state === 'stunned' ? 1 : 0);
  // On high alert, a shot is another incident: the quiet minute starts over.
  const highAlert = escape.highAlert && raiseHighAlert();
  return { escape: { ...escape, charge, guards, stuns, highAlert }, fired: true, hit: target, noise };
}

/** How much further than usual the aliens see: further on high alert. */
export const sightOf = (escape: Escape) => (escape.highAlert ? ALARM.sight : 1);

/** On high alert, a round (or an errand) walked quicker. */
function paced(escape: Escape, plan: GuardPlan): GuardPlan {
  if (!escape.highAlert) return plan;
  const { speed, turnSpeed } = plan.route;
  return { ...plan, route: { ...plan.route, speed: speed * ALARM.pace, turnSpeed: turnSpeed * ALARM.pace } };
}

/** The checkpoint to start again from after passing `player`. */
export function checkpointAt(plan: EscapePlan, current: number, player: CellCenter): number {
  const index = plan.checkpoints.findIndex(({ area }) => !!area && isInside(area, player.x, player.z));
  if (index < 0 || index === current) return current;
  return plan.checkpoints[index].rank >= plan.checkpoints[current].rank ? index : current;
}

/**
 * One frame on the deck: the drone rolls (and opens the door), the aliens look
 * for `player` (null: not on the deck yet) and listen for `noises` (things
 * Danilo threw clattering down), checkpoints are passed, and either
 * one of them has caught you or you've reached the story stop. Then it all
 * holds still (until `retry`, if caught).
 */
export function stepEscape(
  plan: EscapePlan,
  escape: Escape,
  player: CellCenter | null,
  dt: number,
  noises: readonly Noise[] = []
): Escape {
  if (escape.caught || escape.storyStop) return escape;
  const drone = escape.drone && stepDrone(plan.drones, escape.drone, dt);
  const { door } = plan.drones;
  const doorOpen =
    escape.doorOpen || (!!drone && Math.hypot(drone.patrol.x - door.x, drone.patrol.z - door.z) <= DOOR_REACH);
  let shots = 0;
  let raised = false;
  const stepped = escape.guards.map((_, i) => {
    const alien = stepAlien(plan, escape, i, player, doorOpen, dt, noises);
    if (alien.fired) shots++;
    raised ||= alien.raised;
    return alien.guard;
  });
  const { guards, breakTime } = escape.breakTime
    ? stepBreak(plan.room, stepped, escape.breakTime, doorOpen, dt)
    : { guards: stepped, breakTime: null };
  // A body found: the finder goes over to shake it awake; one shaken long enough comes to.
  spotBodies(plan.room, plan.guards, guards, doorOpen, sightOf(escape));
  wakeBodies(plan.room, guards, doorOpen);
  const cageSeen = escape.cageOpen
    ? spotOpenCage(plan, guards, escape.cageSeen, doorOpen, sightOf(escape))
    : escape.cageSeen;
  const hurt = stepHurt(escape.hurt, shots, dt);
  const caught = isDowned(hurt) || guards.some((guard) => guard.state === 'caught');
  const checkpoint = player && !caught ? checkpointAt(plan, escape.checkpoint, player) : escape.checkpoint;
  const { storyStop: stop } = plan;
  const reached = !caught && !!player && (!stop.armed || escape.armed) && isInside(stop.area, player.x, player.z);
  return {
    ...escape,
    guards,
    drone,
    doorOpen,
    breakTime,
    cageSeen,
    charge: stepCharge(escape.charge, dt),
    hurt,
    highAlert: raised ? raiseHighAlert() : stepHighAlert(escape.highAlert, dt),
    checkpoint,
    caught,
    storyStop: reached ? stop.id : null
  };
}

/** Armed, a full "!" doesn't catch Danilo: the alien draws on him instead. */
const drawIfArmed = (escape: Escape, guard: Guard) => (escape.armed && guard.state === 'caught' ? draw(guard) : guard);

/**
 * One frame of alien `i`: on its round (or its errand, on a break), on a task
 * (raising the alarm, reviving a body), or, once it's drawn on Danilo, the
 * fight. `fired`: a shot that hits him; `raised`: it pressed an alarm panel that works.
 */
function stepAlien(
  plan: EscapePlan,
  escape: Escape,
  i: number,
  player: CellCenter | null,
  doorsOpen: boolean,
  dt: number,
  noises: readonly Noise[]
): { guard: Guard; fired: boolean; raised: boolean } {
  const guard = escape.guards[i];
  const sight = sightOf(escape);
  if (isFighting(guard))
    return { ...stepFight(plan.room, plan.guards[i].kind, guard, player, doorsOpen, dt, sight), raised: false };
  if (guard.task) return { ...stepTask(plan, escape, i, player, doorsOpen, dt), fired: false };
  // On a break, an alien walks its errand instead of its round.
  const round = paced(escape, escape.breakTime?.errands[i]?.plan ?? plan.guards[i]);
  const next = stepGuard(plan.room, round, guard, player, doorsOpen, dt, noises, sight);
  return { guard: drawIfArmed(escape, next), fired: false, raised: false };
}

/**
 * One frame of alien `i` on its task: running to raise the alarm (`raised`
 * once it's pressed a panel that works), or seeing to a body, still keeping an
 * eye out for Danilo.
 */
function stepTask(
  plan: EscapePlan,
  escape: Escape,
  i: number,
  player: CellCenter | null,
  doorsOpen: boolean,
  dt: number
): { guard: Guard; raised: boolean } {
  const guard = escape.guards[i];
  const { route, kind } = plan.guards[i];
  if (guard.task?.kind !== 'revive')
    return stepRaise(plan.room, plan.alarm, route, guard, escape.panelsHacked, doorsOpen, dt);
  const rate = player ? noticeRate(plan.room, doorsOpen, kind, guard.patrol, player, sightOf(escape)) : 0;
  const next = stepRevive(route, guard, escape.guards[guard.task.body], rate, dt);
  return { guard: drawIfArmed(escape, next), raised: false };
}

/**
 * Any alien that sees the cage standing open, for the first time, starts
 * searching: off to look at it as if it had seen you there. Writes the
 * searchers into `guards`; returns who has seen it now.
 */
function spotOpenCage(plan: EscapePlan, guards: Guard[], seen: readonly boolean[], doorsOpen: boolean, sight: number) {
  const { front } = plan.cage;
  let now = seen;
  guards.forEach((guard, i) => {
    // Busy raising the alarm or seeing to a body, it doesn't stop for the cage (it may notice it after).
    if (seen[i] || isOutOfIt(guard) || isFighting(guard) || guard.task) return;
    if (!noticeRate(plan.room, doorsOpen, plan.guards[i].kind, guard.patrol, front, sight)) return;
    guards[i] = startSearch(plan.room, guard, front, doorsOpen);
    if (now === seen) now = [...seen];
    (now as boolean[])[i] = true;
  });
  return now;
}

/**
 * Start again after being caught or downed: the aliens back on their rounds (any break
 * called off; a stunned one stays down where it lay, still counted), the cage locked again
 * (unless the blaster's taken), the charge cool, the hit meter full, you at the latest checkpoint.
 */
export function retry(plan: EscapePlan, escape: Escape): { escape: Escape; spawn: CellCenter } {
  return {
    escape: {
      ...escape,
      guards: plan.guards.map((guard, i) =>
        escape.guards[i].state === 'stunned' ? escape.guards[i] : startGuard(guard)
      ),
      breakTime: null,
      charge: startCharge(),
      cageOpen: escape.armed,
      cageSeen: plan.guards.map(() => false),
      hurt: startHurt(),
      caught: false
    },
    spawn: plan.checkpoints[escape.checkpoint].spawn
  };
}
