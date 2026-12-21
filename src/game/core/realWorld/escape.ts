import { aimMiss, type Point3, type View } from './aim';
import {
  ALARM,
  spotBodies,
  startRaise,
  stepRaise,
  stepRevive,
  wakeBodies,
  type AlarmPlan,
  type RaisedAt
} from './alarm';
import { aimedGuard, hit, pullTrigger, startCharge, stepCharge, type Charge } from './blaster';
import {
  aimedCamera,
  camerasSee,
  hackCamera,
  isWatching,
  restartCameras,
  shootCamera,
  startCamera,
  stepCameras,
  switchOnCamera,
  type Camera,
  type CameraPlan
} from './cameras';
import { callBreak, stepBreak, type BreakTime, type BreakTimePlan } from './breakTime';
import {
  recordAlert,
  recordPowerFault,
  recordShot,
  startRecord,
  type EscapeRecord,
  type LoggerPlan
} from './escapeLog';
import type { ChoiceStatus, HackChoice, HackPlan, Terminal } from './hacking';
import {
  arrivedWithDanilo,
  atLabDoor,
  errandWants,
  liftOpenAt,
  startErrand,
  startLift,
  stepErrand,
  stepLift,
  type Errand,
  type ErrandPlan,
  type Floor,
  type Lift,
  type LiftPlan,
  type LiftUser,
  type Spot
} from './freightLift';
import { callBreach, inSeat, stepFlee, wayOf, type BridgePlan, type HullBreach } from './hullBreach';
import {
  ARMOURY_DOOR,
  cellAt,
  circuitOff,
  CORRIDOR_CIRCUIT,
  isInside,
  REAL_WORLD_PLAYER_RADIUS,
  unlocked,
  type Area,
  type CellCenter,
  type RealWorldRoom
} from './labRoom';
import { audible, type LoudMachine } from './loudMachines';
import { giveWay, type Roller, type SharedStretch } from './droneTraffic';
import { startPatrol, stepPatrol, type Post, type Route } from './patrol';
import { draw, isDowned, startHurt, stepFight, stepHurt, type Hurt } from './shootBack';
import { alertEffect, CALM, isRaised, raiseShipAlert, stepShipAlert, stirShipAlert, type ShipAlert } from './shipAlert';
import {
  answerAlarm,
  holdPost,
  homeFloor,
  isDozing,
  isFighting,
  isFree,
  isOutOfIt,
  isPosted,
  readyToDraw,
  standDown,
  startGuard,
  startSearch,
  stepGuard,
  takeShelter,
  wake,
  engage,
  type Guard,
  type GuardPlan
} from './guardBehaviour';
import { alarmOrders, type AlarmOrder } from './alarmResponse';
import { liftTripOf, liftTripWalking, liftWants, startLiftTrip, stepLiftTrip, type FloorWalk } from './guardLift';
import { noticeRate, underAlarm, type Seen } from './stealth';
import type { Noise } from './throwables';

/**
 * The run across the ship deck (#145), from the storeroom to the pilot seat
 * (#189): the cleaning drone that opens the storeroom's door, the aliens on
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
  /** Out through the door: where the round starts, and where it comes back to. */
  corridor: CellCenter;
  /**
   * The first drone's round (#255), from the corridor outside the service door
   * and back to it: its own way round the deck, away from the second's.
   */
  round: readonly Post[];
  /** Back on its dock after a round, it rests (charging) this long before the next. */
  rest: number;
  /** Where the two drones' ways share the deck: one drone in each at a time (#255). */
  shared: readonly SharedStretch[];
  /** The second drone's errand upstairs (#232), once the first is out. */
  errand: ErrandPlan;
}

/** The cliffhanger cards: which one ends this stretch picks its text. OB4 ends sitting in the pilot seat (#189). */
export type StoryStopId = 'pilotSeat';

/**
 * The armoury off the security post (#212; a cage in the post's wall before
 * it): the release button on the desk that opens its locked door, the blaster inside.
 */
export interface CagePlan {
  /** In front of its door: an alien that sees the door standing open comes to look. */
  front: CellCenter;
  /** The release button on the officer's desk. */
  button: Point3;
  /** The blaster on its charging pegs inside. */
  blaster: Point3;
  /** The checkpoint taking it sets. */
  checkpoint: string;
}

/** An alarm panel, by its plan `id`: hacked, pressing it does nothing. */
export type AlarmSwitch = `alarm:${string}`;

/** A terminal, by its plan `id`: held, Danilo steps up to its screen. */
export type TerminalSwitch = `terminal:${string}`;

/**
 * Something to read upstairs (#262, #260), by its plan `id`: a click and
 * Danilo leans in over the page, as he steps up to the logger's screen. Its
 * switch is also its screen's id, while he's reading it.
 */
export type ReadSwitch = `read:${string}`;

/**
 * A page left open upstairs (#262, #260): a journal, a notebook. `face` is
 * the page's middle, what he aims at; `top` the way its top edge points (the
 * way whoever wrote in it sat facing), so leaning in reads it the right way up.
 */
export interface ReadablePlan {
  id: string;
  face: Point3;
  top: 'north' | 'east' | 'south' | 'west';
}

/**
 * Something on the deck worked by hand: the armoury's release button, the
 * blaster in it, the PA panel, an alarm panel, a terminal; tipping a stunned
 * pilot out of the pilot seat, sitting in it (#189); upstairs, the landing's
 * call panel, to take the lift down (#232), the logger, to read it (#233),
 * the corridor's breaker in the service chase, to pull it (#263), and a page
 * left open, to read it (#262).
 */
export type DeckSwitch =
  | 'release'
  | 'blaster'
  | 'pa'
  | 'tip'
  | 'seat'
  | 'call'
  | 'logger'
  | 'breaker'
  | AlarmSwitch
  | TerminalSwitch
  | ReadSwitch;

/**
 * The research floor round the lab (#232), in its own coordinates: its room,
 * and the two cameras keeping its corridor (#234). No terminal up here: a
 * camera is got round, shot, or switched off at the corridor's breaker.
 */
export interface UpstairsPlan {
  room: RealWorldRoom;
  cameras: readonly CameraPlan[];
  /**
   * The corridor's maintenance breaker in the service chase (#263): its handle,
   * and how long pulling it keeps the corridor's cameras and night lights off.
   */
  breaker: { handle: Point3; seconds: number };
  /** What's left open to read up here (#262, #260): the night watch's shift journal, the lead's notebook. */
  readables: readonly ReadablePlan[];
}

/**
 * The corridor's power is off upstairs (#263): its breaker pulled, its cameras
 * off for a while (`hacked`, the camera rule's own clock: nothing else
 * switches them off), and its night lights with them.
 */
export const corridorPowerOut = (escape: Escape) => escape.upstairsCameras.some(({ state }) => state === 'hacked');

/** Whether pulling the breaker does anything: the power's on, and a camera on it isn't shot dead. */
export const canPullBreaker = (escape: Escape) =>
  !corridorPowerOut(escape) && escape.upstairsCameras.some(({ state }) => state !== 'dead');

/** The breaker pulled: the corridor's cameras off for its `seconds`, and the logger notes a power fault. */
function pullBreaker(plan: EscapePlan, escape: Escape): Escape {
  if (!canPullBreaker(escape)) return escape;
  const { seconds } = plan.upstairs.breaker;
  return {
    ...escape,
    upstairsCameras: escape.upstairsCameras.map((camera) => hackCamera(camera, seconds)),
    record: recordPowerFault(escape.record)
  };
}

/** Whether `what` is an alarm panel. */
export const isAlarmSwitch = (what: DeckSwitch | null): what is AlarmSwitch => !!what?.startsWith('alarm:');

/** Whether `what` is a terminal. */
export const isTerminalSwitch = (what: DeckSwitch | null): what is TerminalSwitch => !!what?.startsWith('terminal:');

/** Whether `what` is a page to read. */
export const isReadSwitch = (what: DeckSwitch | string | null): what is ReadSwitch => !!what?.startsWith('read:');

/** The plan `id` of the alarm panel or terminal `what` names. */
export const switchId = (what: AlarmSwitch | TerminalSwitch): string => what.slice(what.indexOf(':') + 1);

export interface EscapePlan {
  room: RealWorldRoom;
  guards: readonly GuardPlan[];
  checkpoints: readonly Checkpoint[];
  drones: DronePlan;
  cage: CagePlan;
  breakTime: BreakTimePlan;
  alarm: AlarmPlan;
  hack: HackPlan;
  /** The bridge: the pilot seat, the escape pods, who flees to them (#189, #213). */
  bridge: BridgePlan;
  /** Machines loud while they run, drowning out any noise near them (#224). */
  machines?: readonly LoudMachine[];
  /** The freight lift between the lobby and the research floor (#232). */
  lift: LiftPlan;
  /** The logger in the research floor's analysis room (#233). */
  logger: LoggerPlan;
  /** The research floor itself: its room and its corridor's cameras (#234). */
  upstairs: UpstairsPlan;
}

/**
 * The first drone you woke (#255): which dock it came from, out on its `round`
 * (out of the storeroom, round the deck and home again) or `docked`, resting
 * on its dock `t` seconds before the next.
 */
export interface Drone extends Roller {
  dock: number;
  leg: 'round' | 'docked';
  route: Route;
  t: number;
}

export interface Escape {
  guards: Guard[];
  /** The first drone out: null while both drones are asleep. */
  drone: Drone | null;
  /** The second drone, once the first is out, off upstairs on its errand (#232); null asleep on its dock. */
  errand: Errand | null;
  /** The freight lift (#232). */
  lift: Lift;
  /** The lab's door, opened from the gowning room by the drone on its errand: it stays open. */
  labDoorOpen: boolean;
  /** The storeroom door: once a drone opens it, it stays open. */
  doorOpen: boolean;
  /** The armoury's door, opened by the release button on the desk (#212). */
  cageOpen: boolean;
  /** Which aliens (in `guards` order) have seen it standing open: each searches once. */
  cageSeen: readonly boolean[];
  /** The blaster is in Danilo's hand. */
  armed: boolean;
  /** The blaster's heat. */
  charge: Charge;
  /** How many aliens Danilo has stunned, quietly counted: never shown in OB4. */
  stuns: number;
  /** What the logger upstairs prints (#233): shots, who was hit or stunned, the alarms. */
  record: EscapeRecord;
  /** Called over the PA: the aliens are off to the break room, or on their way back. */
  breakTime: BreakTime | null;
  /** Danilo's hit meter: armed aliens shoot back. */
  hurt: Hurt;
  /**
   * The ship's alert level, the same on every floor (#265): raised by a camera
   * that made Danilo out or an alien at an alarm panel, coming down on its own
   * once nobody has seen him for a while. Everything that reacts to an alarm reads it.
   */
  shipAlert: ShipAlert;
  /** Which alarm panels (in the plan's order) Danilo has hacked: pressing one does nothing. */
  panelsHacked: readonly boolean[];
  /** The cameras, in the plan's order (#188). */
  cameras: readonly Camera[];
  /** The research floor's corridor cameras, in the plan's order (#234). */
  upstairsCameras: readonly Camera[];
  /**
   * Danilo has stepped up to the terminal that switches the deck's cameras
   * (#292): he's seen their feeds, so from then on what they watch shows on
   * the deck. Kept through a Try again: he still knows.
   */
  camerasRevealed: boolean;
  /** The screen Danilo is at (#202): a terminal's plan `id`, or `pa`, the PA panel's; null while he's at none. */
  screen: string | null;
  /** The service passage's locked door (`L`), opened from a terminal: it stays open. */
  lockedDoorOpen: boolean;
  /** A hull breach faked from the bridge checkpoint's damage-control panel (#189, #213): the crew fleeing to the pods; null until then. */
  breach: HullBreach | null;
  checkpoint: number;
  /** Caught unarmed, or downed armed: everything holds still behind the sting card until `retry`. */
  caught: boolean;
  /** Sat in the pilot seat: the end of this stretch. */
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
  errand: null,
  lift: startLift(),
  labDoorOpen: false,
  doorOpen: false,
  cageOpen: false,
  cageSeen: plan.guards.map(() => false),
  armed: false,
  charge: startCharge(),
  stuns: 0,
  record: startRecord(plan.guards),
  breakTime: null,
  hurt: startHurt(),
  shipAlert: CALM,
  panelsHacked: plan.alarm.panels.map(() => false),
  cameras: plan.hack.cameras.map(startCamera),
  upstairsCameras: plan.upstairs.cameras.map(startCamera),
  camerasRevealed: false,
  screen: null,
  lockedDoorOpen: false,
  breach: null,
  checkpoint: 0,
  caught: false,
  storyStop: null
});

/**
 * Dev only, for playtests and browser checks (`?armed=1`): the deck as the
 * hack way leaves it, the service door opened by a drone, then break called
 * over the PA (its routes go through the door), the armoury open, the blaster in hand.
 */
export function startArmed(plan: EscapePlan): Escape {
  const opened: Escape = { ...startEscape(plan), doorOpen: true };
  const called = leaveScreen(hack(plan, operate(plan, opened, 'pa'), 'break'));
  return (['release', 'blaster'] as const).reduce((escape, what) => operate(plan, escape, what), called);
}

/**
 * A woken drone's way out: off the dock, to the door, through it. It stops
 * at the door while it slides open, if it's `shut`.
 */
function wayOut(plan: DronePlan, dock: number, shut = true): Post[] {
  const from = plan.docks[dock];
  const { door, corridor } = plan;
  return [
    { x: from.x, z: from.z },
    { x: from.x, z: door.z },
    { x: door.x + DOOR_REACH * 0.9, z: door.z, ...(shut ? { wait: DOOR_WAIT } : {}) },
    corridor
  ];
}

/**
 * The first drone's whole round from its dock (#255): out through the door,
 * round the deck, back in and onto its dock, facing out as it was.
 */
function deckRound(plan: DronePlan, dock: number, doorShut: boolean): Route {
  const out = wayOut(plan, dock, doorShut);
  const home: Post[] = [...out].reverse().map(({ x, z }) => ({ x, z }));
  home[home.length - 1] = { ...home[home.length - 1], look: 0 };
  return { mode: 'once', speed: DRONE_SPEED, turnSpeed: 2.4, posts: [...out, ...plan.round, ...home] };
}

/** Off on a round from its dock: the route, and stood at its start. */
function setOff(plan: DronePlan, dock: number, doorShut: boolean): Omit<Drone, 'dock'> {
  const route = deckRound(plan, dock, doorShut);
  return { leg: 'round', route, patrol: startPatrol(route), t: 0, givingWay: null };
}

/**
 * Wake a sleeping drone. The first rolls off for the door, and out on its
 * round (#255): down to the security post, up through the laundry, a rest in
 * the break room, and home to its dock, round after round. Once it has opened
 * the door, the other wakes to its errand (#232): up the corridor to the lift
 * lobby's pad, and up, to sweep up the glass from Danilo's pod.
 */
export function wakeDrone(plan: EscapePlan, escape: Escape, dock: number): Escape {
  if (!isAsleep(escape, dock) || !plan.drones.docks[dock]) return escape;
  if (!escape.drone) return { ...escape, drone: { dock, ...setOff(plan.drones, dock, !escape.doorOpen) } };
  if (!escape.doorOpen) return escape;
  return { ...escape, errand: startErrand(dock, [...wayOut(plan.drones, dock, false), ...plan.drones.errand.toLift]) };
}

/**
 * Whether the drone on `dock` is asleep on it, and can be woken: both are, at
 * first; the second, once the first has opened the door (and again, home from its errand).
 */
function isAsleep(escape: Escape, dock: number): boolean {
  if (escape.drone?.dock === dock || escape.errand?.dock === dock) return false;
  return !escape.drone || escape.doorOpen;
}

/** One frame of the first drone's round, or its rest on its dock between rounds; nobody else in the way. */
function rollRound(plan: DronePlan, drone: Drone, dt: number): Drone {
  if (drone.leg === 'docked') {
    const t = drone.t + dt;
    return t < plan.rest ? { ...drone, t } : { ...drone, ...setOff(plan, drone.dock, false) };
  }
  const patrol = stepPatrol(drone.route, drone.patrol, dt);
  return patrol.done ? { ...drone, leg: 'docked', t: 0, patrol } : { ...drone, patrol };
}

/** One frame of the first drone, giving way to the second (at `errand`, if out on the deck) where their ways meet. */
function stepDrone(plan: DronePlan, drone: Drone, errand: Errand | null, dt: number): Drone {
  const others = errand?.floor === 'deck' ? [errand.patrol] : [];
  return giveWay(plan.shared, drone, rollRound(plan, drone, dt), others, dt);
}

/** One frame of the second drone's errand, giving way on the deck to the first (`drone`, if it's out). */
function stepErrandDrone(plan: EscapePlan, errand: Errand, drone: Drone | null, lift: Lift, dt: number) {
  const next = stepErrand(plan.lift, plan.drones.errand, errand, lift, dt);
  if (!next || !drone || errand.floor !== 'deck' || next.floor !== 'deck') return next;
  return giveWay(plan.drones.shared, errand, next, [drone.patrol], dt);
}

/** The sleeping drone under the crosshair and within reach, if any. */
export function aimedDock(plan: EscapePlan, escape: Escape, view: View): number | null {
  let best: number | null = null;
  let bestMiss = 0.6;
  plan.drones.docks.forEach((dock, index) => {
    if (!isAsleep(escape, index)) return;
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
  // The pilot seat: free, sit in it; a stunned one in it, tip it out; anyone awake in it, nothing.
  if (at(seatBack(plan))) {
    const sitter = inSeat(plan.bridge, escape.guards);
    if (sitter === null) return 'seat';
    if (escape.guards[sitter].state === 'stunned') return 'tip';
  }
  // The PA panel and the terminals, unless Danilo's at that screen already.
  if (escape.screen !== PA_SCREEN && at(plan.breakTime.panel)) return 'pa';
  const panel = plan.alarm.panels.findIndex(({ face }, i) => !escape.panelsHacked[i] && at(face));
  if (panel >= 0) return `alarm:${plan.alarm.panels[panel].id}`;
  const terminal = plan.hack.terminals.find(({ id, face }) => escape.screen !== id && at(face));
  return terminal ? `terminal:${terminal.id}` : null;
}

/**
 * Upstairs: the landing's call panel (#232; going down, anyone can call the
 * lift), the corridor's breaker while pulling it does something (#263), the
 * logger (#233) or a page left open (#262), unless Danilo's at it already,
 * under the crosshair and within reach.
 */
export function aimedUpstairs(
  plan: EscapePlan,
  escape: Escape,
  view: View
): 'call' | 'logger' | 'breaker' | ReadSwitch | null {
  const at = (point: Point3) => {
    const aim = aimMiss(view, point, SWITCH_REACH);
    return !!aim && aim.miss < SWITCH_SLACK;
  };
  if (at(plan.lift.panel)) return 'call';
  if (canPullBreaker(escape) && at(plan.upstairs.breaker.handle)) return 'breaker';
  if (escape.screen !== LOGGER_SCREEN && at(plan.logger.face)) return 'logger';
  const page = plan.upstairs.readables.find(({ id, face }) => escape.screen !== readSwitch(id) && at(face));
  return page ? readSwitch(page.id) : null;
}

/** The switch (and the screen, while he reads it) of the page `id` names (#262). */
export const readSwitch = (id: string): ReadSwitch => `read:${id}`;

/** Whether the screen `id` names is upstairs: the logger's, or a page's. */
export const isUpstairsScreen = (id: string | null) => id === LOGGER_SCREEN || isReadSwitch(id);

/** The pilot seat's back, what you aim at to sit in it or tip someone out of it. */
const seatBack = ({ bridge: { seat } }: EscapePlan): Point3 => ({ x: seat.x, y: 1, z: seat.z });

/** Walk further than this from a screen and Danilo has stepped back from it. */
const SCREEN_REACH = 2.6;

/** The PA panel's screen id (#202): its one choice is calling break time. */
export const PA_SCREEN = 'pa';
/** The logger's screen id (#233): upstairs, nothing to pick, only the log to read. */
export const LOGGER_SCREEN = 'logger';

/** The screen `id` names: a terminal's, the PA panel's (`pa`), the logger's or a page's; undefined for none. */
export function screenOf(plan: EscapePlan, id: string | null): Terminal | undefined {
  if (id === PA_SCREEN) return { id, face: plan.breakTime.panel, choices: ['break'] };
  if (id === LOGGER_SCREEN) return { id, face: plan.logger.face, choices: [] };
  if (isReadSwitch(id)) {
    const page = plan.upstairs.readables.find((each) => readSwitch(each.id) === id);
    return page && { id, face: page.face, choices: [] };
  }
  return plan.hack.terminals.find((terminal) => terminal.id === id);
}

/** How a switch on a screen reads (#202): `on` while the security it works is (break time: while it's called). */
export function choiceStatus(escape: Escape, choice: HackChoice): ChoiceStatus {
  switch (choice) {
    case 'cameras':
      return escape.cameras.some(isWatching) ? 'on' : 'off';
    case 'door':
      return escape.lockedDoorOpen ? 'off' : 'on';
    case 'alarm':
      return !isRaised(escape.shipAlert) && escape.panelsHacked.every(Boolean) ? 'off' : 'on';
    case 'breach':
      return escape.breach ? 'on' : 'off';
    case 'break':
      return escape.breakTime ? 'on' : 'off';
  }
}

/** Whether `at` (Danilo, or an alien) is in a locked doorway (`L`), even a little: locking it would shut him in the wall. */
function inLockedDoorway(room: RealWorldRoom, { x, z }: CellCenter): boolean {
  const r = REAL_WORLD_PLAYER_RADIUS;
  return [
    [0, 0],
    [-r, -r],
    [r, -r],
    [-r, r],
    [r, r]
  ].some(([dx, dz]) => cellAt(room.walls, x + dx, z + dz) === 'L');
}

/**
 * Whether picking `choice` does anything now: the cameras while any isn't shot
 * dead; the side door, but not locking it on anyone in its doorway (`player`,
 * where Danilo stands, or an alien); the alarm system always; a hull breach
 * once, raised or not; break time while it isn't on, and never while the
 * ship is above calm.
 */
export function canPick(
  plan: EscapePlan,
  escape: Escape,
  choice: HackChoice,
  player: CellCenter | null = null
): boolean {
  switch (choice) {
    case 'cameras':
      return escape.cameras.some(({ state }) => state !== 'dead');
    case 'door': {
      if (!escape.lockedDoorOpen) return true;
      const inTheWay = [...(player ? [player] : []), ...escape.guards.map(({ patrol }) => patrol)];
      return !inTheWay.some((at) => inLockedDoorway(plan.room, at));
    }
    case 'alarm':
      return true;
    case 'breach':
      return !escape.breach;
    case 'break':
      return !escape.breakTime && !isRaised(escape.shipAlert);
  }
}

/**
 * Pick `choice` on the screen Danilo is at (`player`, where he stands): it
 * switches. The cameras go off for a while (or back on early); the service passage's
 * door unlocks (or locks again); the alarm system goes off (the ship called
 * back to calm, every alarm panel hacked) or back on (the panels live again); a hull
 * breach sends the crew to the escape pods; break time is called. He stays at
 * the screen. Nothing happens away from a screen,
 * with a choice it doesn't offer, or one there's nothing to pick (`canPick`).
 */
export function hack(plan: EscapePlan, escape: Escape, choice: HackChoice, player: CellCenter | null = null): Escape {
  if (!screenOf(plan, escape.screen)?.choices.includes(choice)) return escape;
  if (!canPick(plan, escape, choice, player)) return escape;
  const on = choiceStatus(escape, choice) === 'on';
  switch (choice) {
    case 'cameras':
      return { ...escape, cameras: escape.cameras.map((camera) => (on ? hackCamera(camera) : switchOnCamera(camera))) };
    case 'door':
      return { ...escape, lockedDoorOpen: on };
    case 'alarm':
      return on
        ? withAlert(plan, { ...escape, panelsHacked: plan.alarm.panels.map(() => true) }, CALM)
        : { ...escape, panelsHacked: plan.alarm.panels.map(() => false) };
    case 'breach': {
      const room = deckRoom(plan, escape);
      return { ...escape, ...callBreach(room, plan.guards, escape.guards, plan.bridge, escape.doorOpen) };
    }
    case 'break':
      return { ...escape, ...callBreak(plan.room, plan.guards, escape.guards, plan.breakTime, escape.doorOpen) };
  }
}

/** Step back from the screen Danilo is at (`Esc`, the back button, walking off). */
export const leaveScreen = (escape: Escape): Escape => (escape.screen ? { ...escape, screen: null } : escape);

const standingPlans = new WeakMap<EscapePlan, Map<string, EscapePlan>>();

/**
 * The plan with the deck's `doors` open, on alarm both floors' emergency
 * beacons on, and with the corridor's power out (`dark`, #263) its night lights off.
 */
function standingAs(plan: EscapePlan, doors: string, alarm: boolean, dark: boolean): EscapePlan {
  const deck = doors ? unlocked(plan.room, doors) : plan.room;
  const above = dark ? circuitOff(plan.upstairs.room, CORRIDOR_CIRCUIT) : plan.upstairs.room;
  if (!alarm) return { ...plan, room: deck, upstairs: { ...plan.upstairs, room: above } };
  return { ...plan, room: underAlarm(deck), upstairs: { ...plan.upstairs, room: underAlarm(above) } };
}

/**
 * The plan with the ship as it stands: the service passage's door open once a
 * terminal has opened it, the armoury's once its release is pressed (#212),
 * the lift's while they stand open at the deck (#232); on alarm (#268), the
 * emergency beacons lighting the doorways on both floors, for anyone looking;
 * with the corridor's breaker pulled (#263), its night lights off.
 */
function standing(plan: EscapePlan, escape: Escape): EscapePlan {
  const { doors, alarm, dark } = changesFromPlan(escape);
  if (!doors && !alarm && !dark) return plan;
  const key = `${doors}${alarm ? '!' : ''}${dark ? '~' : ''}`;
  let byDoors = standingPlans.get(plan);
  if (!byDoors) standingPlans.set(plan, (byDoors = new Map()));
  let open = byDoors.get(key);
  if (!open) byDoors.set(key, (open = standingAs(plan, doors, alarm, dark)));
  return open;
}

/** What has changed from the plan: the doors standing open, the alarm, the corridor's power. */
function changesFromPlan(escape: Escape): { doors: string; alarm: boolean; dark: boolean } {
  const doors =
    (escape.lockedDoorOpen ? 'L' : '') +
    (escape.cageOpen ? ARMOURY_DOOR : '') +
    (liftOpenAt(escape.lift) === 'deck' ? LIFT_DOORS : '');
  return { doors, alarm: escape.shipAlert.level === 'alarm', dark: corridorPowerOut(escape) };
}

/** The deck as it stands, for walking, looking and hearing: its locked doors open once they've been opened. */
export const deckRoom = (plan: EscapePlan, escape: Escape): RealWorldRoom => standing(plan, escape).room;

/**
 * Work `what`: the release button opens the armoury's door; taking the blaster
 * puts it in hand and sets the checkpoint after it; an alarm panel is hacked;
 * at the PA panel or a terminal, Danilo steps up to its screen (the cameras' one
 * reveals what they watch, #292). A stunned one
 * in the pilot seat is tipped out onto the floor beside it; with the seat
 * free, Danilo sits in it, and the stretch ends.
 */
export function operate(plan: EscapePlan, escape: Escape, what: DeckSwitch): Escape {
  // A page to read (#262): he leans in over it, like stepping up to the logger.
  if (isReadSwitch(what)) return screenOf(plan, what) ? { ...escape, screen: what } : escape;
  if (isTerminalSwitch(what)) {
    const screen = switchId(what);
    const revealed = escape.camerasRevealed || !!screenOf(plan, screen)?.choices.includes('cameras');
    return { ...escape, screen, camerasRevealed: revealed };
  }
  if (isAlarmSwitch(what)) {
    const id = switchId(what);
    const panelsHacked = plan.alarm.panels.map(({ id: each }, i) => escape.panelsHacked[i] || each === id);
    return { ...escape, panelsHacked };
  }
  switch (what) {
    case 'release':
      return { ...escape, cageOpen: true };
    case 'blaster':
      return { ...escape, armed: true, checkpoint: reach(plan, escape, plan.cage.checkpoint) };
    case 'pa':
      return { ...escape, screen: PA_SCREEN };
    case 'tip':
      return tipOut(plan, escape);
    case 'seat':
      return inSeat(plan.bridge, escape.guards) === null ? { ...escape, storyStop: 'pilotSeat' } : escape;
    case 'call':
      return { ...escape, lift: { ...escape.lift, called: true } };
    case 'logger':
      return { ...escape, screen: LOGGER_SCREEN };
    case 'breaker':
      return pullBreaker(plan, escape);
  }
}

/**
 * The checkpoint `id` names, reached by what Danilo did there (taking the
 * blaster, riding down to the lobby), unless he's reached a later one.
 */
function reach(plan: EscapePlan, escape: Escape, id: string): number {
  const reached = plan.checkpoints.findIndex((checkpoint) => checkpoint.id === id);
  // Never back to an earlier one (come back for the blaster from the corridor, say).
  const later = reached >= 0 && plan.checkpoints[reached].rank >= plan.checkpoints[escape.checkpoint].rank;
  return later ? reached : escape.checkpoint;
}

/** A stunned one in the pilot seat, tipped out: it lies on the floor beside it, still stunned. */
function tipOut(plan: EscapePlan, escape: Escape): Escape {
  const sitter = inSeat(plan.bridge, escape.guards);
  if (sitter === null || escape.guards[sitter].state !== 'stunned') return escape;
  const guards = escape.guards.slice();
  const { patrol } = guards[sitter];
  guards[sitter] = { ...guards[sitter], patrol: { ...patrol, ...plan.bridge.tipped, moving: false } };
  return { ...escape, guards };
}

/** What a shot did: `hit`, the alien it hit (in `guards` order), or `camera`, the camera it killed; null for neither. */
export interface Shot {
  escape: Escape;
  fired: boolean;
  hit: number | null;
  camera: number | null;
  /** The shot's bang, for the aliens to hear next frame. */
  noise: Noise | null;
}

/**
 * Pull the trigger, looking along `view` (room-local): whatever's nearest
 * under the crosshair takes a hit. An alien still standing draws on Danilo; a
 * camera is dead for good (#188). Any other alien that sees him shoot runs for
 * an alarm panel. Upstairs (#234), on the research floor (`view` in its own
 * coordinates), only its cameras are there to hit.
 */
export function shoot(given: EscapePlan, escape: Escape, view: View, floor: Floor = 'deck'): Shot {
  const plan = standing(given, escape);
  const charge = escape.armed ? pullTrigger(escape.charge) : null;
  if (!charge) return { escape, fired: false, hit: null, camera: null, noise: null };
  if (floor === 'upper') return shootUpstairs(plan, { ...escape, charge }, view);
  const noise: Noise = { x: view.x, z: view.z, reach: ALARM.shotReach };
  const alien = aimedGuard(plan.room, escape.doorOpen, escape.guards, view);
  const lens = aimedCamera(plan.room, escape.doorOpen, plan.hack.cameras, escape.cameras, view);
  // A camera in front of the alien (or no alien): the camera takes it. Both measured across the floor.
  const across = ({ x, z }: { x: number; z: number }) => Math.hypot(x - view.x, z - view.z);
  const alienAt = alien === null ? Infinity : across(escape.guards[alien].patrol);
  const camera = lens && across(plan.hack.cameras[lens.camera].lens) < alienAt ? lens.camera : null;
  const target = camera === null ? alien : null;
  const cameras =
    camera === null ? escape.cameras : escape.cameras.map((each, i) => (i === camera ? shootCamera(each) : each));
  const guards = escape.guards.slice();
  if (target !== null) {
    const struck = hit(plan.guards[target].kind, guards[target]);
    // Hit and still standing: it turns on Danilo (a fight already on carries on; fleeing, it keeps running).
    const carriesOn = struck.state === 'stunned' || struck.state === 'fleeing' || isFighting(struck);
    guards[target] = carriesOn ? struck : draw(struck, view);
  }
  guards.forEach((guard, i) => {
    if (i === target || !isFree(guard)) return;
    if (!noticeRate(plan.room, escape.doorOpen, plan.guards[i].kind, guard.patrol, view, sightOf(escape))) return;
    guards[i] = startRaise(plan.room, plan.alarm, guard, view, escape.doorOpen);
  });
  const stunned = target !== null && guards[target].state === 'stunned';
  const stuns = escape.stuns + (stunned ? 1 : 0);
  const record = recordShot(escape.record, target, stunned);
  // Raised, a shot is another incident: the quiet spell starts over.
  const shipAlert = stirShipAlert(escape.shipAlert);
  return {
    escape: { ...escape, charge, guards, cameras, stuns, record, shipAlert },
    fired: true,
    hit: target,
    camera,
    noise
  };
}

/** A floor's cameras: on the deck, the camera corridor's (#188); upstairs, the research floor's corridor's (#234). */
export const cameraPlansOn = (plan: EscapePlan, floor: Floor): readonly CameraPlan[] =>
  floor === 'deck' ? plan.hack.cameras : plan.upstairs.cameras;

/**
 * A floor's cameras as they stand: their states, the room they look round (in
 * that floor's coordinates) and whether its doors are open.
 */
export function camerasOn(plan: EscapePlan, escape: Escape, floor: Floor) {
  const room = floorRoom(plan, escape, floor);
  if (floor === 'deck') return { cameras: escape.cameras, room, doorsOpen: escape.doorOpen };
  return { cameras: escape.upstairsCameras, room, doorsOpen: escape.labDoorOpen };
}

/** A floor's room as it stands (#268): its doors as they are, its emergency beacons on during an alarm. */
export function floorRoom(plan: EscapePlan, escape: Escape, floor: Floor): RealWorldRoom {
  const { room, upstairs } = standing(plan, escape);
  return floor === 'deck' ? room : upstairs.room;
}

/**
 * A shot on the research floor (#234): the camera under the crosshair is dead
 * for good. Nobody up here hears the bang (the aliens are a floor down), but
 * the logger counts the shot, and if the ship is raised its quiet spell starts over.
 */
function shootUpstairs(plan: EscapePlan, escape: Escape, view: View): Shot {
  const { room, cameras: plans } = plan.upstairs;
  const lens = aimedCamera(room, escape.labDoorOpen, plans, escape.upstairsCameras, view);
  const camera = lens?.camera ?? null;
  const upstairsCameras =
    camera === null
      ? escape.upstairsCameras
      : escape.upstairsCameras.map((each, i) => (i === camera ? shootCamera(each) : each));
  const record = recordShot(escape.record, null, false);
  const shipAlert = stirShipAlert(escape.shipAlert);
  return { escape: { ...escape, upstairsCameras, record, shipAlert }, fired: true, hit: null, camera, noise: null };
}

/** How much further than usual the aliens (and cameras) see: further the higher the ship's alert. */
export const sightOf = (escape: Escape) => alertEffect(escape.shipAlert).sight;

/** Above calm, a round (or an errand) walked quicker. */
function paced(escape: Escape, plan: GuardPlan): GuardPlan {
  const { pace } = alertEffect(escape.shipAlert);
  if (pace === 1) return plan;
  const { speed, turnSpeed } = plan.route;
  return { ...plan, route: { ...plan.route, speed: speed * pace, turnSpeed: turnSpeed * pace } };
}

/**
 * `escape` with the ship's alert at `shipAlert`, the change logged for the
 * logger. Come down a level, the crew stand down (#269): `standDown`, and
 * anyone off its own floor heads home by the lift.
 */
function withAlert(plan: EscapePlan, escape: Escape, shipAlert: ShipAlert): Escape {
  const record = recordAlert(escape.record, escape.shipAlert.level, shipAlert.level);
  const level = shipAlert.level;
  const down = level !== 'alarm' && level !== escape.shipAlert.level && escape.shipAlert.level !== 'calm';
  if (!down) return { ...escape, shipAlert, record };
  const floors = floorWalks(plan, escape);
  const guards = escape.guards.map((guard, i) => {
    const { room, doorsOpen } = floors[guard.floor];
    return homeward(plan, floors, i, standDown(room, guard, level, doorsOpen));
  });
  return { ...escape, guards, shipAlert, record };
}

/** Each floor as it stands, to walk: the deck and the research floor, their doors as they are. */
function floorWalks(plan: EscapePlan, escape: Escape): Record<Floor, FloorWalk> {
  const standingNow = standing(plan, escape);
  return {
    deck: { room: standingNow.room, doorsOpen: escape.doorOpen },
    upper: { room: standingNow.upstairs.room, doorsOpen: escape.labDoorOpen }
  };
}

/** Off its own floor and going back to its round (#269): it goes by the lift. */
function homeward(plan: EscapePlan, floors: Readonly<Record<Floor, FloorWalk>>, i: number, guard: Guard): Guard {
  const home = homeFloor(plan.guards[i]);
  if (guard.floor === home || guard.state !== 'returning' || guard.task) return guard;
  return startLiftTrip(plan.lift, floors[guard.floor], guard, home, null);
}

/** The checkpoint to start again from after passing `player`. */
export function checkpointAt(plan: EscapePlan, current: number, player: CellCenter): number {
  const index = plan.checkpoints.findIndex(({ area }) => !!area && isInside(area, player.x, player.z));
  if (index < 0 || index === current) return current;
  return plan.checkpoints[index].rank >= plan.checkpoints[current].rank ? index : current;
}

/**
 * One frame on the deck: the drones roll (and open the doors), the lift runs
 * (#232), the aliens look for `player` (null: not on the deck; crouched, he's
 * harder to make out, #304) and listen for
 * `noises` (things Danilo threw clattering down), checkpoints are passed, and
 * maybe one of them has caught you. Then it all holds still until `retry`; sat
 * in the pilot seat, it holds still for good. `upstairs`: where Danilo is on
 * the research floor, if he's up there (for the lift).
 */
export function stepEscape(
  given: EscapePlan,
  escape: Escape,
  player: Seen | null,
  dt: number,
  noises: readonly Noise[] = [],
  upstairs: Seen | null = null
): Escape {
  if (escape.caught || escape.storyStop) return escape;
  const lifted = stepLiftAndErrand(given, escape, player, upstairs, dt);
  const next = stepDeck(given, { ...escape, ...lifted }, { player, upstairs }, dt, noises);
  // At the logger or over a page, upstairs (#233, #262): he's there until he walks off from it.
  return isUpstairsScreen(escape.screen) ? { ...next, screen: stillAtScreen(given, escape, upstairs) } : next;
}

/** The lift's doors in the walls (#232): solid unless the car is there with them open. */
const LIFT_DOORS = 'F';

/**
 * One frame of the lift and the second drone on its errand (#232), Danilo at
 * `player` on the deck or `upstairs`: the drone opens the lab's door for good,
 * and riding the lift down to the lobby is a checkpoint.
 */
function stepLiftAndErrand(
  plan: EscapePlan,
  escape: Escape,
  player: CellCenter | null,
  upstairs: CellCenter | null,
  dt: number
): Pick<Escape, 'lift' | 'errand' | 'labDoorOpen' | 'checkpoint'> {
  const danilo: Spot | null = player
    ? { floor: 'deck', at: player }
    : upstairs
      ? { floor: 'upper', at: upstairs }
      : null;
  const drone = escape.errand && errandWants(escape.errand);
  const crew = escape.guards.map(liftWants).filter((user): user is LiftUser => !!user);
  const lift = stepLift(plan.lift, escape.lift, { danilo, drone, crew }, dt);
  // The second drone steps first: reaching a shared stretch on the same frame as the first, it goes first.
  const errand = escape.errand && stepErrandDrone(plan, escape.errand, escape.drone, lift, dt);
  return {
    lift,
    errand,
    labDoorOpen: escape.labDoorOpen || (!!errand && atLabDoor(plan.drones.errand, errand)),
    checkpoint: arrivedWithDanilo(escape.lift, lift, 'deck')
      ? reach(plan, escape, plan.lift.checkpoint)
      : escape.checkpoint
  };
}

/** Whether the service door's open: it stays open once the first drone has come close enough. */
function serviceDoorOpen(plan: EscapePlan, escape: Escape, drone: Escape['drone']): boolean {
  const { door } = plan.drones;
  return escape.doorOpen || (!!drone && Math.hypot(drone.patrol.x - door.x, drone.patrol.z - door.z) <= DOOR_REACH);
}

/**
 * One frame of each alien, each on its own floor: how many shots were fired at
 * Danilo, the alarm panel one raised the alarm at, if any, and the researcher
 * that's just pointed him out (#269), if any.
 */
function stepAliens(
  plan: EscapePlan,
  escape: Escape,
  where: Whereabouts,
  doorOpen: boolean,
  dt: number,
  heard: ReturnType<typeof audible>
) {
  let shots = 0;
  let raised: RaisedAt | null = null;
  let pointed: number | null = null;
  const floors = floorWalks(plan, { ...escape, doorOpen });
  const guards = escape.guards.map((before, i) => {
    const alien = stepAlien(plan, escape, i, { where, floors, dt, noises: heard });
    if (alien.fired) shots++;
    raised ??= alien.raised;
    if (alien.guard.state === 'pointing' && before.state !== 'pointing') pointed ??= i;
    return alien.guard;
  });
  return { guards, shots, raised, pointed };
}

/** A break called over the PA, if one is on: its countdown, and the aliens on their way there and back. */
const stepAnyBreak = (plan: EscapePlan, escape: Escape, guards: Guard[], doorOpen: boolean, dt: number) =>
  escape.breakTime ? stepBreak(plan.room, guards, escape.breakTime, doorOpen, dt) : { guards, breakTime: null };

/** Where Danilo is this frame: on the deck, or upstairs on the research floor (each null if not there). */
interface Whereabouts {
  player: Seen | null;
  upstairs: Seen | null;
}

/** One frame of the deck itself, and the research floor's cameras: everything `stepEscape` does but the lift. */
function stepDeck(
  given: EscapePlan,
  escape: Escape,
  { player, upstairs }: Whereabouts,
  dt: number,
  noises: readonly Noise[]
): Escape {
  const plan = standing(given, escape);
  const heard = audible(plan, escape, noises);
  const drone = escape.drone && stepDrone(plan.drones, escape.drone, escape.errand, dt);
  const doorOpen = serviceDoorOpen(plan, escape, drone);
  const stepped0 = stepAliens(plan, escape, { player, upstairs }, doorOpen, dt, heard);
  const { guards: stepped, shots, raised: panel, pointed } = stepped0;
  const { guards, breakTime } = stepAnyBreak(plan, escape, stepped, doorOpen, dt);
  // A body found: the finder goes over to shake it awake, calling it in; one shaken long enough comes to.
  const bodies = spotBodies(plan.room, plan.guards, guards, doorOpen, sightOf(escape));
  wakeBodies(plan.room, guards, doorOpen);
  const cageSeen = escape.cageOpen
    ? spotOpenArmoury(plan, guards, escape.cageSeen, doorOpen, sightOf(escape))
    : escape.cageSeen;
  const watched = stepBothFloorsCameras(plan, escape, { player, upstairs }, doorOpen, dt);
  const hurt = stepHurt(escape.hurt, shots, dt);
  const caught = isDowned(hurt) || guards.some((guard) => guard.state === 'caught');
  const checkpoint = player && !caught ? checkpointAt(plan, escape.checkpoint, player) : escape.checkpoint;
  const next: Escape = {
    ...escape,
    guards,
    drone,
    doorOpen,
    breakTime,
    cageSeen,
    cameras: watched.cameras,
    upstairsCameras: watched.upstairsCameras,
    screen: caught ? null : stillAtScreen(plan, escape, player),
    charge: stepCharge(escape.charge, dt),
    hurt,
    checkpoint,
    caught
  };
  const raises = {
    panel,
    deckCamera: watched.raised.deck,
    upstairsCamera: watched.raised.upstairs,
    body: bodies[0] ?? null,
    pointed
  };
  const shipAlert = stepAlert(plan, next, { player, upstairs }, raises, dt);
  return withAlert(plan, answerAlarms(plan, next, shipAlert, raises), shipAlert);
}

/**
 * What raised the ship's alert this frame: an alarm panel pressed, a camera on
 * either floor, a body found, a researcher pointing Danilo out (each by index).
 */
interface Raises {
  panel: RaisedAt | null;
  deckCamera: number | null;
  upstairsCamera: number | null;
  body: number | null;
  pointed: number | null;
}

/**
 * The ship raised to alarm this frame (#267, #269): the guards answer it, as
 * `alarmOrders` has it, towards where Danilo was last seen (or, unseen, what
 * raised it): every one on that floor, and the nearest officer from the other
 * by the lift. Anyone dozing is woken by it first.
 */
function answerAlarms(plan: EscapePlan, escape: Escape, alert: ShipAlert, raises: Raises): Escape {
  const raised =
    raises.panel !== null || raises.deckCamera !== null || raises.upstairsCamera !== null || raises.pointed !== null;
  if (!raised || alert.level !== 'alarm') return escape;
  const spot = alert.lastSeen ?? alert.source?.spot;
  if (!spot) return escape;
  const floors = floorWalks(plan, escape);
  const woken = escape.guards.map(wake);
  const orders = alarmOrders({ plans: plan.guards, guards: woken, lift: plan.lift, floors }, spot);
  const guards = woken.map((guard, i) => obey(plan, floors, guard, orders[i]));
  return { ...escape, guards };
}

/** One guard's order on the alarm, given to the guard machine (or the lift); none, it carries on. */
function obey(
  plan: EscapePlan,
  floors: Readonly<Record<Floor, FloorWalk>>,
  guard: Guard,
  order: AlarmOrder | null
): Guard {
  if (!order) return guard;
  const { room, doorsOpen } = floors[guard.floor];
  switch (order.kind) {
    case 'hunt':
      return answerAlarm(room, guard, order.at, doorsOpen);
    case 'hold':
      return holdPost(room, guard, order.post, order.at, doorsOpen);
    case 'shelter':
      return takeShelter(room, guard, order.shelter, order.at, doorsOpen);
    case 'lift':
      return startLiftTrip(plan.lift, floors[guard.floor], guard, order.to, order.at);
  }
}

/**
 * The ship's alert after this frame (#265), `escape` the rest of the frame
 * already stepped: it comes down if nobody has seen Danilo for long enough,
 * then a body found raises it to `alert`, and a panel or a camera to `alarm`.
 */
function stepAlert(plan: EscapePlan, escape: Escape, where: Whereabouts, raises: Raises, dt: number): ShipAlert {
  let alert = stepShipAlert(escape.shipAlert, seenAt(plan, escape, where), dt);
  if (raises.body !== null) {
    const { x, z } = escape.guards[raises.body].patrol;
    const source = { cause: 'body', id: `alien:${raises.body}`, spot: { floor: 'deck', at: { x, z } } } as const;
    alert = raiseShipAlert(alert, 'alert', source);
  }
  if (raises.panel) {
    const { id, stand } = plan.alarm.panels[raises.panel.panel];
    const source = { cause: 'panel', id, spot: { floor: 'deck', at: { x: stand.x, z: stand.z } } } as const;
    alert = raiseShipAlert(alert, 'alarm', source, { floor: 'deck', at: raises.panel.seen });
  }
  if (raises.pointed !== null) {
    // A researcher pointing Danilo out, calling it in (#269): where it is, and where he is.
    const guard = escape.guards[raises.pointed];
    const { x, z } = guard.patrol;
    const source = {
      cause: 'crew',
      id: `alien:${raises.pointed}`,
      spot: { floor: guard.floor, at: { x, z } }
    } as const;
    const seen = guard.lookAt && { floor: guard.floor, at: { x: guard.lookAt.x, z: guard.lookAt.z } };
    alert = raiseShipAlert(alert, 'alarm', source, seen);
  }
  alert = raiseByCamera(alert, plan.hack.cameras, raises.deckCamera, 'deck', where.player);
  return raiseByCamera(alert, plan.upstairs.cameras, raises.upstairsCamera, 'upper', where.upstairs);
}

/** Camera `camera` (by index; null: none) on `floor` made Danilo out at `danilo`: the ship goes to `alarm`. */
function raiseByCamera(
  alert: ShipAlert,
  plans: readonly CameraPlan[],
  camera: number | null,
  floor: Floor,
  danilo: CellCenter | null
): ShipAlert {
  if (camera === null) return alert;
  const { id, lens } = plans[camera];
  const seen = danilo && { floor, at: { x: danilo.x, z: danilo.z } };
  return raiseShipAlert(alert, 'alarm', { cause: 'camera', id, spot: { floor, at: { x: lens.x, z: lens.z } } }, seen);
}

/** Watching for Danilo at all: not out of it, dozing, or fleeing for its pod. */
const keepsWatch = (guard: Guard) => !isOutOfIt(guard) && !isDozing(guard) && guard.state !== 'fleeing';

/**
 * Where anyone can see Danilo this frame, as their meters would fill (rule 14):
 * an alien or a camera on the deck, a camera upstairs. Null if nobody can, or
 * the ship is calm (nothing to hold up then).
 */
function seenAt(plan: EscapePlan, escape: Escape, { player, upstairs }: Whereabouts): Spot | null {
  if (!isRaised(escape.shipAlert)) return null;
  const sight = sightOf(escape);
  const { room } = plan;
  const floors = floorWalks(plan, escape);
  const alienSees = (floor: Floor, at: CellCenter) =>
    escape.guards.some(
      (guard, i) =>
        guard.floor === floor &&
        keepsWatch(guard) &&
        noticeRate(floors[floor].room, floors[floor].doorsOpen, plan.guards[i].kind, guard.patrol, at, sight) > 0
    );
  if (
    player &&
    (alienSees('deck', player) || camerasSee(room, escape.doorOpen, plan.hack.cameras, escape.cameras, player, sight))
  )
    return { floor: 'deck', at: { x: player.x, z: player.z } };
  const above = plan.upstairs;
  const upstairsSeen =
    upstairs &&
    (alienSees('upper', upstairs) ||
      camerasSee(above.room, escape.labDoorOpen, above.cameras, escape.upstairsCameras, upstairs, sight));
  if (upstairs && upstairsSeen) return { floor: 'upper', at: { x: upstairs.x, z: upstairs.z } };
  return null;
}

/**
 * One frame of the deck's cameras and the research floor's (#234), each
 * looking for Danilo on its own floor; `raised`: which on each floor set the alarm off, if any.
 */
function stepBothFloorsCameras(
  plan: EscapePlan,
  escape: Escape,
  { player, upstairs }: Whereabouts,
  doorOpen: boolean,
  dt: number
) {
  const sight = sightOf(escape);
  const deck = stepCameras(plan.room, doorOpen, plan.hack.cameras, escape.cameras, player, sight, dt);
  const { room, cameras: plans } = plan.upstairs;
  const above = stepCameras(room, escape.labDoorOpen, plans, escape.upstairsCameras, upstairs, sight, dt);
  return {
    cameras: deck.cameras,
    upstairsCameras: above.cameras,
    raised: { deck: deck.raised, upstairs: above.raised }
  };
}

/** Across a Try again: a stunned one stays down; one fleeing or gone on a hull breach stays fleeing or gone. */
const stays = ({ state }: Guard) => state === 'stunned' || state === 'fleeing' || state === 'gone';

/** The screen Danilo is at, still, unless he has walked off from it. */
function stillAtScreen(plan: EscapePlan, escape: Escape, player: CellCenter | null): string | null {
  const screen = screenOf(plan, escape.screen);
  if (!screen || !player) return null;
  return Math.hypot(screen.face.x - player.x, screen.face.z - player.z) <= SCREEN_REACH ? screen.id : null;
}

/** Armed, a full "!" doesn't catch Danilo: the alien draws on him instead. */
const drawIfArmed = (escape: Escape, guard: Guard) => (escape.armed && guard.state === 'caught' ? draw(guard) : guard);

/** What one alien's frame needs besides the escape: where Danilo is, each floor to walk, the frame's noises. */
interface AlienFrame {
  where: Whereabouts;
  floors: Readonly<Record<Floor, FloorWalk>>;
  dt: number;
  /** The noises on the deck (nobody upstairs hears them). */
  noises: readonly Noise[];
}

/**
 * One frame of alien `i`, on its own floor: fleeing for its pod on a hull
 * breach, on its round (or its errand, on a break), on a task (raising the
 * alarm, reviving a body, riding the lift), or, once it's drawn on Danilo, the
 * fight. `fired`: a shot that hits him; `raised`: the alarm panel it pressed,
 * if that one works.
 */
function stepAlien(
  plan: EscapePlan,
  escape: Escape,
  i: number,
  { where, floors, dt, noises }: AlienFrame
): { guard: Guard; fired: boolean; raised: RaisedAt | null } {
  // The ship above calm wakes anyone dozing at its post (#209).
  const guard = isRaised(escape.shipAlert) ? wake(escape.guards[i]) : escape.guards[i];
  const way = guard.state === 'fleeing' && escape.breach ? wayOf(plan.bridge, escape.breach, i) : null;
  if (way) return { guard: stepFlee(way, guard, dt), fired: false, raised: null };
  const { room, doorsOpen } = floors[guard.floor];
  const player = guard.floor === 'deck' ? where.player : where.upstairs;
  if (isFighting(guard)) {
    const fight = stepFight(room, plan.guards[i].kind, guard, player, doorsOpen, dt, sightOf(escape));
    const alarm = escape.shipAlert.level === 'alarm';
    return { ...fight, guard: backToPost(plan, floors, i, alarm, fight.guard), raised: null };
  }
  if (liftTripOf(guard)) return { guard: stepRide(plan, escape, i, player, floors, dt), fired: false, raised: null };
  if (guard.task) return { ...stepTask(plan, escape, i, player, doorsOpen, dt), fired: false };
  return { guard: stepMind(plan, escape, i, guard, { where, floors, dt, noises }), fired: false, raised: null };
}

/**
 * One frame of alien `i`'s own machine (`stepGuard`), on its round (or its
 * errand, on a break): at alarm, an officer turned on Danilo draws, the warning
 * beat before it shoots (#269); off its own floor and going back, it goes by the lift.
 */
function stepMind(plan: EscapePlan, escape: Escape, i: number, guard: Guard, frame: AlienFrame): Guard {
  const { room, doorsOpen } = frame.floors[guard.floor];
  const onDeck = guard.floor === 'deck';
  const player = onDeck ? frame.where.player : frame.where.upstairs;
  const alarm = escape.shipAlert.level === 'alarm';
  const round = paced(escape, escape.breakTime?.errands[i]?.plan ?? plan.guards[i]);
  const heard = onDeck ? frame.noises : [];
  const next = stepGuard(room, round, guard, player, doorsOpen, frame.dt, heard, sightOf(escape), alarm);
  const drawn = alarm && plan.guards[i].kind === 'officer' && readyToDraw(next) ? draw(next) : next;
  return homeward(plan, frame.floors, i, drawIfArmed(escape, drawn));
}

/** Lost Danilo in a fight at alarm, a posted officer holds its post again rather than searching (#269). */
function backToPost(
  plan: EscapePlan,
  floors: Readonly<Record<Floor, FloorWalk>>,
  i: number,
  alarm: boolean,
  guard: Guard
): Guard {
  const { route } = plan.guards[i];
  if (!alarm || guard.state !== 'searching' || !isPosted(route) || guard.floor !== homeFloor(plan.guards[i]))
    return guard;
  const { room, doorsOpen } = floors[guard.floor];
  return holdPost(room, guard, route.posts[0], guard.lookAt ?? route.posts[0], doorsOpen);
}

/**
 * One frame of alien `i` riding the lift (#269), Danilo at `player` on its
 * floor: out in the open on the way to an alarm, seeing him, it drops the ride
 * and engages him.
 */
function stepRide(
  plan: EscapePlan,
  escape: Escape,
  i: number,
  player: Seen | null,
  floors: Readonly<Record<Floor, FloorWalk>>,
  dt: number
): Guard {
  const guard = escape.guards[i];
  const { room, doorsOpen } = floors[guard.floor];
  const { kind } = plan.guards[i];
  const hunting = !!liftTripOf(guard)?.then;
  if (
    hunting &&
    player &&
    liftTripWalking(guard) &&
    noticeRate(room, doorsOpen, kind, guard.patrol, player, sightOf(escape))
  )
    return engage(guard, player);
  return stepLiftTrip({ lift: plan.lift, car: escape.lift, floors }, guard, paced(escape, plan.guards[i]).route, dt);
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
  player: Seen | null,
  doorsOpen: boolean,
  dt: number
): { guard: Guard; raised: RaisedAt | null } {
  const guard = escape.guards[i];
  const { route, kind } = plan.guards[i];
  if (guard.task?.kind !== 'revive')
    return stepRaise(plan.room, plan.alarm, route, guard, escape.panelsHacked, doorsOpen, dt);
  const rate = player ? noticeRate(plan.room, doorsOpen, kind, guard.patrol, player, sightOf(escape)) : 0;
  const next = stepRevive(route, guard, escape.guards[guard.task.body], rate, dt);
  return { guard: drawIfArmed(escape, next), raised: null };
}

/**
 * Any alien that sees the armoury's door standing open, for the first time, starts
 * searching: off to look in as if it had seen you there. Writes the
 * searchers into `guards`; returns who has seen it now.
 */
function spotOpenArmoury(
  plan: EscapePlan,
  guards: Guard[],
  seen: readonly boolean[],
  doorsOpen: boolean,
  sight: number
) {
  const { front } = plan.cage;
  let now = seen;
  guards.forEach((guard, i) => {
    // Busy raising the alarm or seeing to a body, it doesn't stop for the open armoury (it may notice it after).
    if (seen[i] || !isFree(guard)) return;
    if (!noticeRate(plan.room, doorsOpen, plan.guards[i].kind, guard.patrol, front, sight)) return;
    guards[i] = startSearch(plan.room, guard, front, doorsOpen);
    if (now === seen) now = [...seen];
    (now as boolean[])[i] = true;
  });
  return now;
}

/**
 * Start again after being caught or downed: the aliens back on their rounds (any break
 * called off; a stunned one stays down where it lay, still counted; on a hull breach,
 * the crew gone in the pods stay gone, and the rest keep fleeing), the cameras back on
 * (a shot one stays dead), the armoury locked again
 * (unless the blaster's taken), the charge cool, the hit meter full, you at the latest checkpoint.
 */
export function retry(plan: EscapePlan, escape: Escape): { escape: Escape; spawn: CellCenter } {
  return {
    escape: {
      ...escape,
      guards: plan.guards.map((guard, i) => (stays(escape.guards[i]) ? escape.guards[i] : startGuard(guard))),
      breakTime: null,
      charge: startCharge(),
      cageOpen: escape.armed,
      cageSeen: plan.guards.map(() => false),
      hurt: startHurt(),
      // A shot camera stays dead; the rest are back on, sweeping, upstairs too (#234).
      cameras: restartCameras(plan.hack.cameras, escape.cameras),
      upstairsCameras: restartCameras(plan.upstairs.cameras, escape.upstairsCameras),
      screen: null,
      // The ship calm again (#269): nobody's after him at the checkpoint.
      shipAlert: CALM,
      caught: false
    },
    spawn: plan.checkpoints[escape.checkpoint].spawn
  };
}
