import {
  CALM,
  canPick,
  cameraYaw,
  choiceStatus,
  DECK_ESCAPE,
  escapeLog,
  heatPips,
  hit,
  hurtLevel,
  isDowned,
  LAB_ROOM,
  meterOf,
  quietLeft,
  screenOf,
  setCrouched,
  SHIP_DECK,
  startExplorer,
  startSearch,
  taskProgress,
  shotsFired,
  type AlertLevel,
  type AlertSource,
  type Camera,
  type CameraPlan,
  type CellCenter,
  type ChoiceStatus,
  type Drone,
  type Errand,
  type Escape,
  type EscapePlan,
  type EscapeRecord,
  type Floor,
  type Lift,
  type LiftTrip,
  type LiftDoors,
  type Explorer,
  type Guard,
  type GuardKind,
  type GuardState,
  type HackChoice,
  type LogLine,
  type StoryStopId
} from '@/game/core/realWorld';
import { stepInFrames } from './frameLoop';
import type { RenderStats } from './renderStats';

/**
 * Dev-only window hook for agents and Playwright in the real world (ADR-0007):
 * read where Danilo and the aliens are, move him, and freeze or step the game
 * clock, instead of steering by timed key holds and judging screenshots.
 * Installed by bootRealWorld behind `import.meta.env.DEV`; never shipped.
 *
 *   await page.evaluate(() => window.__realWorldDebug?.state())
 */
export const REAL_WORLD_DEBUG_GLOBAL = '__realWorldDebug';

/** What the hook reads from, and drives, in the booted real world. */
export interface RealWorldDebugTarget {
  explorer(): Explorer;
  escape(): Escape;
  /** Which way the view faces, and how far up (+) or down, in radians. */
  yaw(): number;
  pitch(): number;
  /** Still getting up at the start: the view isn't level yet (never under automation or reduced motion). */
  waking(): boolean;
  /** Swap in a staged escape (see `stage()`), from the next frame on. */
  setEscape(escape: Escape): void;
  /** Put Danilo here, turning the view to `yaw` and tipping it to `pitch` when given. */
  place(explorer: Explorer, yaw?: number, pitch?: number): void;
  /** Stop (or restart) the frame loop's game clock; the view keeps rendering. */
  setFrozen(frozen: boolean): void;
  /** Run one frame of the game, `dt` seconds long, turning the view by any look input waiting. */
  advance(dt: number): void;
  /** Where `choice` (or the screen's back button, `'back'`) is on the page, on the screen Danilo's at; null away from one, or if it doesn't offer it. */
  screenPoint(choice: HackChoice | 'back'): { x: number; y: number } | null;
  /** Show or hide every watcher's pink sight cone (#270): dev only, for tuning. */
  setCones(on: boolean): void;
  /** Draw `frames` full frames (every pass), timed to the GPU, and count the scene: see `measureRender`. */
  renderStats(frames: number): RenderStats;
}

export interface RealWorldDebugGuard {
  kind: GuardKind;
  /** The floor it's on (#269): an officer can come up by the lift to answer an alarm. */
  floor: Floor;
  /** In the lift (#269): which leg of the ride; null when it isn't riding. */
  liftLeg: LiftTrip['leg'] | null;
  x: number;
  z: number;
  yaw: number;
  /** 0..1; full is caught. */
  alert: number;
  state: GuardState;
  /** Where its attention is (#267): where it last saw Danilo, the noise, the clue, the alarm; null on its round. */
  lookAt: { x: number; z: number } | null;
  /** Seconds it stays wary after a search (#267): it makes Danilo out quicker; 0 when it isn't. */
  wary: number;
  /** Called over the PA: on its way to the break room, or back. */
  onBreak: 'going' | 'back' | null;
  /** Blaster hits taken. */
  hits: number;
  /** Flopped over, out of it. */
  stunned: boolean;
  /** Armed Danilo seen: drawing on him (the alert-red tell), then firing; null otherwise. */
  fight: { phase: 'drawing' | 'firing'; seconds: number; shots: number } | null;
  /** Saw Danilo shoot: running to alarm panel `panel` (its id), then pressing it (`progress` 0..1); null otherwise. */
  raising: { panel: string; progress: number } | null;
  /** Found a stunned one: going over to `body` (in `guards` order), then shaking it awake (`progress` 0..1); null otherwise. */
  reviving: { body: number; progress: number } | null;
}

/** A camera on the deck (#188) or upstairs (#234), in the plan's order. */
export interface RealWorldDebugCamera {
  id: string;
  state: Camera['state'];
  /** Which way it faces now, in radians. */
  yaw: number;
  /** Its "?" meter, 0..1: full raises the ship to alarm. */
  meter: number;
  /** Hacked off: seconds until it comes back on; null otherwise. */
  hackLeft: number | null;
}

export interface RealWorldDebugState {
  /** Room-local metres (the same as `?at=`), yaw and pitch (up is +) in radians. */
  danilo: { room: 'lab' | 'deck'; x: number; z: number; yaw: number; pitch: number; crouched: boolean };
  /** The latest checkpoint reached on the deck. */
  checkpoint: string | null;
  /** In the plan's order. */
  guards: RealWorldDebugGuard[];
  doorOpen: boolean;
  cageOpen: boolean;
  armed: boolean;
  /** The blaster's heat (0..1), whether it's overheated, and how many of its pips are lit. */
  charge: { heat: number; overheated: boolean; pips: number };
  /** Danilo's hit meter: hits taken (fractional while it refills), 0..1 as the blue edges show it, and seconds since the last. */
  hurt: { hits: number; level: number; sinceHit: number };
  /** Taken enough hits: down, behind the sting card until Try again. */
  downed: boolean;
  /** Aliens stunned so far: the silent count. */
  stuns: number;
  /** What the logger upstairs prints (#233): shots fired, who was hit or stunned (in `guards` order), alarms raised. */
  record: EscapeRecord;
  /** The logger's log as it stands (#233), a line each, unworded. */
  log: LogLine[];
  /** Seconds to the chime; at or under 0, they're on their way back. */
  breakTime: { left: number } | null;
  /**
   * The ship's alert (#265), the same on every floor: its level, seconds quiet
   * (nobody seeing Danilo) and until it comes down a level (null while calm),
   * what raised it, and where Danilo was last seen.
   */
  shipAlert: {
    level: AlertLevel;
    quiet: number;
    quietLeft: number | null;
    source: AlertSource | null;
    lastSeen: { floor: Floor; x: number; z: number } | null;
  };
  /** The alarm panels, in the plan's order: hacked, pressing one does nothing. */
  panels: { id: string; hacked: boolean }[];
  /** The cameras, in the plan's order (#188). */
  cameras: RealWorldDebugCamera[];
  /** The research floor's corridor cameras, in the plan's order (#234). */
  upstairsCameras: RealWorldDebugCamera[];
  /**
   * The screen Danilo is at (#202): a terminal's plan id or `pa`, and each
   * switch on it as the deck stands: `on`/`off`, and whether picking it does
   * anything now.
   */
  screen: { id: string; choices: { choice: HackChoice; status: ChoiceStatus; pickable: boolean }[] } | null;
  /** The service passage's locked door, unlocked from a terminal (and locked again). */
  lockedDoorOpen: boolean;
  /** The freight lift (#232): where the car is (or is going), its doors, and whether the landing called it. */
  lift: { floor: Floor; doors: LiftDoors; called: boolean };
  /** The first drone out (#255): on its round or resting on its dock, where it is, giving way or not; null asleep. */
  drone: { leg: Drone['leg']; x: number; z: number; givingWay: boolean } | null;
  /** The second drone on its errand upstairs, where it is (on its floor), giving way or not; null asleep on its dock. */
  errand: { leg: Errand['leg']; floor: Floor; x: number; z: number; givingWay: boolean } | null;
  /** The lab's door, opened from the gowning room by the drone. */
  labDoorOpen: boolean;
  caught: boolean;
  storyStop: StoryStopId | null;
  /** The game clock is frozen by `pause()`. */
  paused: boolean;
  /** Danilo is still getting up: the view is tipped down until it's false. */
  waking: boolean;
}

/**
 * A scene to set up on the deck in one call, instead of playing up to it: only
 * what's given changes. The rules take it from there on the next `step()`.
 */
export interface RealWorldStage {
  /**
   * By guard index: brought up to the research floor (#257, #263), standing
   * here and searching round it, as an officer answering an alarm up there
   * would. Room-local metres of the research floor.
   */
  upstairs?: Record<number, { x: number; z: number; yaw?: number }>;
  /** The ship's alert at this level, its quiet spell just started ('calm' calls it off). */
  shipAlert?: AlertLevel;
  /** By panel id (`post`, `breakRoom`): hacked or not. */
  panels?: Record<string, boolean>;
  /** null: the break called off, each alien on an errand back where it left its round. */
  breakTime?: null;
  /** By guard index: laid down stunned here, as enough blaster hits would leave it (a body to find). */
  stunned?: Record<number, { x: number; z: number; yaw?: number }>;
  /** By guard index: fled the ship by pod, as a hull breach would leave them (gone; their pods launch). */
  fled?: readonly number[];
  /** For the logger (#233): shots fired, and times the ship went up to alarm, so far. */
  shots?: number;
  alarms?: number;
  /**
   * The freight lift (#256) as given, its state's clock from 0: `{ doors: 'open' }` stands it open where it is;
   * `{ doors: 'closing', going: true }` takes whoever's in the car to the other floor.
   */
  lift?: Partial<Pick<Lift, 'floor' | 'doors' | 'going' | 'called'>>;
}

export interface RealWorldDebugHook {
  state(): RealWorldDebugState;
  /**
   * Move Danilo in the room he's in (room-local metres), standing still;
   * keeps his facing when `yaw` (and `pitch`, up is +) are omitted. Under
   * automation the mouse can't look, so this is how a check aims. `floor`
   * ('deck' or 'upper', the research floor round the lab) moves him to that
   * floor's room first, in its own metres: how a check gets upstairs.
   */
  teleport(x: number, z: number, yaw?: number, pitch?: number, floor?: Floor): void;
  /**
   * Freeze the game clock: nothing moves until `step()` or `resume()`. No pause
   * card. Look input (a mouse or touch drag) waits, and the next `step()` turns the view by it.
   */
  pause(): void;
  resume(): void;
  /** Run the game `seconds` on, frame by frame, right now (paused or not); returns the state after. */
  step(seconds: number): RealWorldDebugState;
  /** Set up a scene (the ship on alarm, hacked panels, no break, …) right now; returns the state after. */
  stage(stage: RealWorldStage): RealWorldDebugState;
  /**
   * At a screen (#202): where `choice` (or `'back'`, its back button) is on
   * the page, in client pixels, for a browser check's mouse
   * (`page.mouse.click`) or tap; null away from one.
   */
  screenPoint(choice: HackChoice | 'back'): { x: number; y: number } | null;
  /**
   * What one frame costs to draw where Danilo stands now: median ms over
   * `frames` frames (default 30) waiting for the GPU, draw calls and triangles
   * summed over every pass, and the scene's meshes, geometries, materials and
   * lights. Compare before and after a change, at the same spot (`teleport`).
   */
  renderStats(frames?: number): RenderStats;
  /** Show (or hide) every watcher's pink sight cone (#270), as `&cones=1` does from the start. In play there are none. */
  setCones(on: boolean): void;
  /** Crouch (or stand up), as `C` does (#304). */
  crouch(on: boolean): RealWorldDebugState;
  /**
   * The bridge as the deck lays it out (#189, #213): where the pilot seat is
   * and which way it faces, and who flees on a hull breach (guard indices, for
   * `stage({ fled })`). A check stands by the seat from this, not from copied numbers.
   */
  bridge(): { seat: { x: number; z: number; look: number }; crew: readonly number[] };
}

/** A floor's cameras as the debug state reports them. */
const debugCameras = (plans: readonly CameraPlan[], cameras: readonly Camera[]): RealWorldDebugCamera[] =>
  cameras.map((camera, i) => ({
    id: plans[i].id,
    state: camera.state,
    yaw: cameraYaw(plans[i], camera),
    meter: meterOf(camera),
    hackLeft: camera.state === 'hacked' ? camera.left : null
  }));

/** The screen Danilo is at, and each choice on it as the deck stands (rule 14: as its screen shows them). */
function screenState(plan: EscapePlan, escape: Escape, player: CellCenter): RealWorldDebugState['screen'] {
  const screen = screenOf(plan, escape.screen);
  if (!screen) return null;
  const choices = screen.choices.map((choice) => ({
    choice,
    status: choiceStatus(escape, choice),
    pickable: canPick(plan, escape, choice, player)
  }));
  return { id: screen.id, choices };
}

/** The ship staged at `level`: raised by nobody in particular, nobody's seen Danilo yet. */
const stagedAlert = (level: AlertLevel): Escape['shipAlert'] => (level === 'calm' ? CALM : { ...CALM, level });

/** `escape` with `stage` applied: only what's given changes. */
function stageEscape(plan: EscapePlan, escape: Escape, stage: RealWorldStage): Escape {
  let next = escape;
  if (stage.shipAlert) next = { ...next, shipAlert: stagedAlert(stage.shipAlert) };
  if (stage.lift) next = { ...next, lift: { ...next.lift, ...stage.lift, t: 0 } };
  const { panels } = stage;
  if (panels)
    next = { ...next, panelsHacked: plan.alarm.panels.map(({ id }, i) => panels[id] ?? next.panelsHacked[i]) };
  const errands = next.breakTime?.errands;
  if (stage.breakTime === null && errands) {
    // Each one still on its errand is back where it left its round, as the walk back would leave it.
    const guards = next.guards.map((guard, i) => {
      const errand = errands[i];
      return errand && guard.state === 'patrol' ? { ...guard, patrol: errand.resume } : guard;
    });
    next = { ...next, guards, breakTime: null };
  }
  const { stunned } = stage;
  if (stunned)
    next = {
      ...next,
      guards: next.guards.map((guard, i) => (stunned[i] ? layDown(plan, i, guard, stunned[i]) : guard))
    };
  const { fled } = stage;
  if (fled)
    next = {
      ...next,
      guards: next.guards.map((guard, i) =>
        fled.includes(i) ? { ...guard, state: 'gone', patrol: { ...guard.patrol, moving: false } } : guard
      )
    };
  return stageRecord(stageUpstairs(plan, next, stage), stage);
}

/** Each guard `stage.upstairs` names on the research floor where asked, searching round it. */
function stageUpstairs(plan: EscapePlan, escape: Escape, { upstairs }: RealWorldStage): Escape {
  if (!upstairs) return escape;
  const room = plan.upstairs.room;
  const guards = escape.guards.map((guard, i) => {
    const at = upstairs[i];
    if (!at) return guard;
    const moved: Guard = {
      ...guard,
      floor: 'upper',
      task: null,
      patrol: { ...guard.patrol, x: at.x, z: at.z, yaw: at.yaw ?? guard.patrol.yaw, moving: false }
    };
    return startSearch(room, moved, at, escape.labDoorOpen);
  });
  return { ...escape, guards };
}

/** The logger's record as `stage` leaves it: one laid down stunned was hit, and stunned. */
function stageRecord(escape: Escape, { stunned = {}, shots, alarms }: RealWorldStage): Escape {
  const { record } = escape;
  const marked = (list: readonly boolean[]) => list.map((each, i) => each || !!stunned[i]);
  return {
    ...escape,
    record: {
      ...record,
      shots: shots ?? record.shots,
      alarms: alarms ?? record.alarms,
      struck: marked(record.struck),
      stunned: marked(record.stunned)
    }
  };
}

/** Guard `i` stunned where it's put: shot until it drops, then moved there. One that caught Danilo takes no hits: an error. */
function layDown(plan: EscapePlan, i: number, guard: Guard, at: { x: number; z: number; yaw?: number }): Guard {
  if (guard.state === 'caught') throw new Error(`stage(): guard ${i} caught Danilo; it can't be laid down stunned`);
  let down = guard;
  while (down.state !== 'stunned') down = hit(plan.guards[i].kind, down);
  return { ...down, patrol: { ...down.patrol, x: at.x, z: at.z, yaw: at.yaw ?? down.patrol.yaw, moving: false } };
}

/** What guard is busy with: drawing on Danilo or firing, running to raise the alarm, reviving a body. */
function guardBusy(plan: EscapePlan, guard: Guard): Pick<RealWorldDebugGuard, 'fight' | 'raising' | 'reviving'> {
  const { task } = guard;
  return {
    fight:
      guard.state === 'drawing' || guard.state === 'firing'
        ? { phase: guard.state, seconds: guard.fight, shots: shotsFired(guard.fight) }
        : null,
    raising: task?.kind === 'raise' ? { panel: plan.alarm.panels[task.panel].id, progress: taskProgress(guard) } : null,
    reviving: task?.kind === 'revive' ? { body: task.body, progress: taskProgress(guard) } : null
  };
}

export function createRealWorldDebugHook(target: RealWorldDebugTarget): RealWorldDebugHook {
  const plan = DECK_ESCAPE;
  let paused = false;
  const setPaused = (next: boolean) => {
    paused = next;
    target.setFrozen(next);
  };
  const hook: RealWorldDebugHook = {
    pause: () => setPaused(true),
    resume: () => setPaused(false),
    stage(stage) {
      target.setEscape(stageEscape(plan, target.escape(), stage));
      return hook.state();
    },
    screenPoint: (choice) => target.screenPoint(choice),
    renderStats: (frames = 30) => target.renderStats(frames),
    setCones: (on) => target.setCones(on),
    crouch(on) {
      target.place(setCrouched(target.explorer(), on));
      return hook.state();
    },
    bridge() {
      const { seat, crew } = plan.bridge;
      return { seat: { x: seat.x, z: seat.z, look: seat.look ?? 0 }, crew };
    },
    step(seconds) {
      stepInFrames(seconds, target.advance);
      return hook.state();
    },
    state() {
      const { room, walker } = target.explorer();
      const escape = target.escape();
      return {
        danilo: {
          room: room === SHIP_DECK ? 'deck' : 'lab',
          x: walker.x,
          z: walker.z,
          yaw: target.yaw(),
          pitch: target.pitch(),
          crouched: !!walker.crouched
        },
        checkpoint: plan.checkpoints[escape.checkpoint]?.id ?? null,
        guards: escape.guards.map((guard, i) => ({
          kind: plan.guards[i].kind,
          floor: guard.floor,
          liftLeg: guard.task?.kind === 'lift' ? guard.task.leg : null,
          x: guard.patrol.x,
          z: guard.patrol.z,
          yaw: guard.patrol.yaw,
          alert: guard.alert,
          state: guard.state,
          lookAt: guard.lookAt && { x: guard.lookAt.x, z: guard.lookAt.z },
          wary: guard.wary,
          onBreak: escape.breakTime?.errands[i]?.phase ?? null,
          hits: guard.hits,
          stunned: guard.state === 'stunned',
          ...guardBusy(plan, guard)
        })),
        doorOpen: escape.doorOpen,
        cageOpen: escape.cageOpen,
        armed: escape.armed,
        charge: {
          heat: escape.charge.heat,
          overheated: escape.charge.overheated,
          pips: heatPips(escape.charge)
        },
        hurt: { hits: escape.hurt.hits, level: hurtLevel(escape.hurt), sinceHit: escape.hurt.sinceHit },
        downed: isDowned(escape.hurt),
        stuns: escape.stuns,
        record: escape.record,
        log: escapeLog(plan, escape),
        breakTime: escape.breakTime ? { left: escape.breakTime.left } : null,
        shipAlert: {
          level: escape.shipAlert.level,
          quiet: escape.shipAlert.quiet,
          quietLeft: quietLeft(escape.shipAlert),
          source: escape.shipAlert.source,
          lastSeen: escape.shipAlert.lastSeen && {
            floor: escape.shipAlert.lastSeen.floor,
            ...escape.shipAlert.lastSeen.at
          }
        },
        panels: plan.alarm.panels.map(({ id }, i) => ({ id, hacked: escape.panelsHacked[i] })),
        cameras: debugCameras(plan.hack.cameras, escape.cameras),
        upstairsCameras: debugCameras(plan.upstairs.cameras, escape.upstairsCameras),
        screen: screenState(plan, escape, walker),
        lockedDoorOpen: escape.lockedDoorOpen,
        lift: { floor: escape.lift.floor, doors: escape.lift.doors, called: escape.lift.called },
        drone: escape.drone && {
          leg: escape.drone.leg,
          x: escape.drone.patrol.x,
          z: escape.drone.patrol.z,
          givingWay: escape.drone.givingWay !== null
        },
        errand: escape.errand && {
          leg: escape.errand.leg,
          floor: escape.errand.floor,
          x: escape.errand.patrol.x,
          z: escape.errand.patrol.z,
          givingWay: escape.errand.givingWay !== null
        },
        labDoorOpen: escape.labDoorOpen,
        caught: escape.caught,
        storyStop: escape.storyStop,
        paused,
        waking: target.waking()
      };
    },
    teleport(x, z, yaw, pitch, floor) {
      const room = floor === 'upper' ? LAB_ROOM : floor === 'deck' ? SHIP_DECK : null;
      const now = target.explorer();
      const explorer = room && room !== now.room ? startExplorer(room) : now;
      const { crouched } = now.walker;
      target.place({ ...explorer, walker: { x, z, vx: 0, vz: 0, crouched }, fall: null }, yaw, pitch);
    }
  };
  return hook;
}

/** Installs the hook on `target` and returns the uninstall function, which also lets the clock run again. */
export function installRealWorldDebugHook(target: Record<string, unknown>, world: RealWorldDebugTarget): () => void {
  const hook = createRealWorldDebugHook(world);
  target[REAL_WORLD_DEBUG_GLOBAL] = hook;
  return () => {
    hook.resume();
    if (target[REAL_WORLD_DEBUG_GLOBAL] === hook) delete target[REAL_WORLD_DEBUG_GLOBAL];
  };
}
