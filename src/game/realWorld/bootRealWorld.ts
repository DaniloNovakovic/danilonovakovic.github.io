import { Color, Fog, Group, Mesh, Object3D, PerspectiveCamera, Scene } from 'three';
import {
  aimedDock,
  aimedUpstairs,
  angleBetween,
  BRIDGE_AREA,
  aimedFixture,
  aimedGuard,
  cameraPlansOn,
  aimedSwitch,
  deckRoom,
  doorOpenersOn,
  hack,
  DECK_ESCAPE,
  usedFacesOn,
  DECK_THROWABLES,
  escapeLog,
  CORRIDOR_CIRCUIT,
  corridorPowerOut,
  eyeOf,
  floorRoom,
  isInside,
  isUpstairsScreen,
  LAB_AREA,
  LAB_ROOM,
  liftOpenAt,
  LAB_THROWABLES,
  leaveScreen,
  LOGGER_SCREEN,
  operate,
  PA_SCREEN,
  retry,
  rideLift,
  SHIP_DECK,
  shoot,
  startArmed,
  startEscape,
  startExplorer,
  startGlimpse,
  stepEscape,
  switchId,
  setCrouched,
  stepExplorer,
  stepGlimpse,
  toRoom,
  wakeDrone,
  type DeckSwitch,
  type Escape,
  type Explorer,
  type HackChoice,
  type Noise,
  type StoryStopId,
  type View
} from '@/game/core/realWorld';
import { shipOutcome, type ShipOutcome } from '@/game/core/realWorld/flight';
import { LOGGER_SCREEN_MESH } from './analysisProps';
import { BREAKER_HANDLE, BREAKER_LAMP, BREAKER_PULLED } from './landingProps';
import { createArmoury, type ArmouryText } from './armoury';
import { buildRoom, showAutoDoors, type BuiltRoom } from './buildRoom';
import { installRealWorldDebugHook } from './debugHook';
import { createDeckActors } from './deckActors';
import { createDeckCameras } from './deckCameras';
import { createDeckScreens, type Readout, type ScreenText } from './deckScreens';
import { createEscapePods } from './escapePods';
import { createCoffeeMachine } from './coffeeMachine';
import { createRealWorldAudio } from './realWorldAudio';
import { createSnores } from './snoring';
import { createFixtures, isHoldPrompt, type PromptText } from './fixtures';
import { createHeldBlaster } from './heldBlaster';
import { createShipAlertView, type ShipAlertText } from './shipAlertView';
import { createHitHaze } from './hitHaze';
import { startFrameLoop } from './frameLoop';
import { createCoverageOverlay } from './coverageOverlay';
import { createInkPass } from './inkPass';
import { createNightVision, darkAround } from './nightVision';
import { createInput, type CrouchText } from './input';
import { createReadables, type PageWords } from './readables';
import { createLiftRide } from './liftRide';
import { wordLog } from './logWords';
import { createThrowing } from './throwing';
import { measureRender } from './renderStats';
import { makeToon, NIGHT_LAB } from './toon';
import { mountWebGLCanvas } from './webglCanvas';

/** The logger upstairs (#233), stepped up to like a terminal: its screen prints this escape. */
function loggerReadout(lab: BuiltRoom, text: ScreenText): Readout[] {
  const screen = lab.root.getObjectByName(LOGGER_SCREEN_MESH);
  if (!(screen instanceof Mesh)) return [];
  return [{ id: LOGGER_SCREEN, screen, lines: (now: Escape) => wordLog(escapeLog(DECK_ESCAPE, now), text.log) }];
}

export interface RealWorldCallbacks {
  /** The game paused itself (lost pointer lock, `Esc`, tab hidden) or resumed. */
  onPausedChange(paused: boolean): void;
  /** An alien caught Danilo, or (armed) their bolts downed him: everything holds still until `retry()`. */
  onCaught(): void;
  /** Danilo is sitting down at a story stop: the beat before `onStoryStop`, time to load what comes next. */
  onReachingStoryStop(stop: StoryStopId): void;
  /** Danilo reached a story stop, the end of the ship: `outcome` is what it hands on (at the pilot seat, to the flight home). */
  onStoryStop(stop: StoryStopId, outcome: ShipOutcome): void;
}

/** Words the real world shows, from the i18n messages; `pages`, what's left open upstairs to read (#262), by plan id. */
export type RealWorldText = PromptText &
  CrouchText &
  ArmouryText &
  ShipAlertText &
  ScreenText & { pages: Readonly<Record<string, PageWords>> };

export interface RealWorldHandle {
  /** Call from a click: unpauses and takes pointer lock back (desktop). */
  resume(): void;
  /** Call from a click after being caught: back to the latest checkpoint, the aliens back on their rounds. */
  retry(): void;
  /** Frees the WebGL context and every listener. */
  dispose(): void;
}

const MAX_PITCH = 1.3;
/** Waking up: the view lifts from the floor to eye level. */
const WAKE_SECONDS = 2.2;
/** Past this far down, hands are for crawling: no throwing. */
const CRAWL_HANDS = 0.2;
/** The lab's fog, standing and down in the duct, where the dark closes in. */
const FOG_STANDING = { near: 7, far: 26 };
const FOG_DUCT = { near: 1.5, far: 11 };

/** Where a held thing is let go of at the vent's mouth: about hand height on hands and knees. */
const PUT_DOWN_HEIGHT = 0.4;
const STANDING_STILL = { forward: 0, strafe: 0 } as const;
/** A frame stepped by the debug hook: the mouse doesn't turn the view. */
const NO_LOOK = { dx: 0, dy: 0 } as const;
/** Off the deck (or not standing), no drone or switch to aim at. */
const NOTHING_ON_DECK = { dock: null, deckSwitch: null } as const;
/** At a story stop, a beat to take it in (the blaster in hand) before the card comes up. */
const STORY_BEAT_MS = 1500;
/** Touch aim assist: over an alien the blaster would hit, the look slows to this. */
const AIM_ASSIST = 0.4;
/** Dev only (`?armed=1`): in the armoury (#212), by the empty pegs, facing out of its door. */
const ARMED_AT = { x: 22.6, z: 38.8, yaw: Math.PI / 2 } as const;
/** Anyone this close to a door between the deck and the bridge, and both show: through it as it slides. */
const SEE_THROUGH = 4.5;
/** Sitting down in the pilot seat (#189): how long the view takes to settle in it, and the eye's height there. */
const SIT_SECONDS = 1.2;
const SEATED_EYE = 1.2;

/**
 * The real world (ADR-0007): renders the lab and the ship deck under its vent
 * into `host` and drives first-person walking, crawling, dropping between
 * them, and sneaking across the deck to the story stop. Everything it creates goes away with
 * `dispose()`.
 */
export interface RealWorldOptions {
  /** Dev only: wake up on the ship deck, in the storeroom, skipping the lab and the vent. */
  start?: 'lab' | 'deck';
  /** Dev only: wake up here in the start room instead (room-local), facing `yaw`. */
  at?: { x: number; z: number; yaw: number };
  /** Dev only: wake up on the deck already armed (`startArmed`), in the armoury unless `at` says otherwise. */
  armed?: boolean;
  /** Dev only: driven by a browser test, where pointer lock fails; never pause for it, and skip the slow wake. */
  automated?: boolean;
  /** Dev only: draw every watcher's pink sight cone (#270), for tuning; in play there are none. */
  cones?: boolean;
}

export function bootRealWorld(
  host: HTMLElement,
  callbacks: RealWorldCallbacks,
  text: RealWorldText,
  options: RealWorldOptions = {}
): RealWorldHandle {
  const isTouch = matchMedia('(pointer: coarse)').matches;
  const reducedMotion = matchMedia('(prefers-reduced-motion: reduce)').matches;
  // At a screen (#202) the pointer is drawn on its glass instead.
  const gl = mountWebGLCanvas(host, 'block h-full w-full touch-none [[data-at-screen]_&]:cursor-none');
  const { canvas, renderer } = gl;
  const scene = new Scene();
  scene.background = new Color(NIGHT_LAB.background);
  // The far end of the lab sinks into the dark.
  const fog = new Fog(NIGHT_LAB.background, FOG_STANDING.near, FOG_STANDING.far);
  scene.fog = fog;
  const camera = new PerspectiveCamera(75, 1, 0.05, 60);
  const yaw = new Object3D();
  const pitch = new Object3D();
  yaw.add(pitch);
  pitch.add(camera);
  scene.add(yaw);
  // No rib up the walls in front of anything used on them (#271).
  const lab = buildRoom(LAB_ROOM, reducedMotion, { lights: true, keepClear: usedFacesOn(DECK_ESCAPE, 'upper') });
  /** The corridor's breaker handle in the service chase (#263): down while the corridor's power is off. */
  const breakerHandle = lab.root.getObjectByName(BREAKER_HANDLE);
  const breakerLamp = lab.root.getObjectByName(BREAKER_LAMP);
  // The deck in two parts, each shown on its own (#189): the bridge checkpoint, the bridge and the pod corridor (#213), and the rest.
  const keepClear = usedFacesOn(DECK_ESCAPE, 'deck');
  const deck = buildRoom(SHIP_DECK, reducedMotion, {
    lights: false,
    part: { area: BRIDGE_AREA, inside: false },
    keepClear
  });
  const bridge = buildRoom(SHIP_DECK, reducedMotion, {
    lights: false,
    part: { area: BRIDGE_AREA, inside: true },
    keepClear
  });
  scene.add(lab.root, lab.always, deck.root, deck.always, bridge.root, bridge.always);
  /** The whole deck, for what's on it: each thing in whichever part it's in, every sliding door in both. */
  const ship: BuiltRoom = {
    ...deck,
    autoDoors: [...deck.autoDoors, ...bridge.autoDoors],
    rootAt: (x, z) => (isInside(BRIDGE_AREA, x, z) ? bridge.root : deck.root)
  };
  /** The doors between the two parts. */
  const bridgeDoors = bridge.autoDoors
    .filter(({ door }) => !isInside(BRIDGE_AREA, door.x, door.z))
    .map(({ door }) => door);
  // Loose things stay in their room: you need both hands to crawl. The deck's can be carried
  // into the bridge: they show with either part (a few small things, no lights).
  const toon = makeToon();
  const labThings = createThrowing(lab.root, LAB_ROOM, toon, LAB_THROWABLES);
  const loose = new Group();
  deck.always.add(loose);
  const deckThings = createThrowing(loose, SHIP_DECK, toon, DECK_THROWABLES);
  /** What landed with a clatter last frame, on the deck: the aliens hear it this one. */
  let noises: Noise[] = [];
  const actors = createDeckActors(ship, DECK_ESCAPE, host, lab);
  const cameras = createDeckCameras(ship, DECK_ESCAPE, host);
  // The research floor's corridor cameras (#234), in the lab's built room: the floor's own.
  const upstairsCameras = createDeckCameras(lab, DECK_ESCAPE, host, 'upper');
  /** Dev only (#270): the aliens' and cameras' pink sight cones, on or off. */
  const setCones = (on: boolean) => {
    actors.setCones(on);
    cameras.setCones(on);
    upstairsCameras.setCones(on);
  };
  setCones(!!options.cones);
  const armoury = createArmoury(ship, DECK_ESCAPE, host, text);
  // The real world's sounds share one AudioContext, started by the player's clicks and keys.
  const audio = createRealWorldAudio();
  // The alarm's beacons on both floors (#268): the deck's in whichever part builds each door.
  const shipAlert = createShipAlertView(ship, DECK_ESCAPE, host, text, {
    floors: [
      { room: SHIP_DECK, parts: [deck, bridge] },
      { room: LAB_ROOM, parts: [lab] }
    ],
    audio
  });
  const pods = createEscapePods(ship, DECK_ESCAPE, audio);
  const coffee = createCoffeeMachine(ship, DECK_ESCAPE, audio);
  const snores = createSnores(audio);
  const lift = createLiftRide(ship, lab, DECK_ESCAPE, (dock) => actors.droneBody(dock), audio, reducedMotion);
  const held = createHeldBlaster(deck.kit, camera);
  const haze = createHitHaze(host, reducedMotion);
  // What the cameras watch, painted on every surface they see once the terminal has shown them (#292): not in the feeds.
  const coverage = createCoverageOverlay();
  const ink = createInkPass(renderer, camera, NIGHT_LAB.ink, { nightVision: true }, coverage);
  // In full dark, the view goes to night vision (#305) rather than black.
  const nightVision = createNightVision(reducedMotion);

  const startRoom = options.start === 'deck' ? SHIP_DECK : LAB_ROOM;
  let explorer: Explorer = startExplorer(startRoom);
  const armedStart = options.armed && startRoom === SHIP_DECK;
  const at = options.at ?? (armedStart ? ARMED_AT : undefined);
  if (at) explorer = { ...explorer, walker: { ...explorer.walker, x: at.x, z: at.z } };
  // The researcher below the bolted grate waits until Danilo is in the duct.
  let glimpse = startGlimpse();
  let escape: Escape = armedStart ? startArmed(DECK_ESCAPE) : startEscape(DECK_ESCAPE);
  held.setShown(escape.armed);
  /** A choice on the screen Danilo's at (#188, #202): picked as the world goes on, it doesn't pause for it. */
  const choose = (choice: HackChoice) => {
    if (!stopped && !paused) escape = hack(DECK_ESCAPE, escape, choice, explorer.walker);
  };
  /** Step back from the screen (`E` or Use again, its back button, a click off it, `Esc`). */
  const stepBack = () => {
    if (!stopped && !paused) escape = leaveScreen(escape);
  };
  const screens = createDeckScreens(
    ship,
    DECK_ESCAPE,
    host,
    text,
    isTouch,
    { onChoose: choose, onBack: stepBack },
    // Upstairs: the logger (#233), and the pages left open (#262, #260), leaned in over like its screen.
    [...loggerReadout(lab, text), ...createReadables(lab, DECK_ESCAPE.upstairs.readables, text.pages)]
  );
  /** At a screen (on the deck, or the logger or a page upstairs): the mouse is for its pointer, the keys for its choices. */
  const atScreen = () => !!escape.screen && (isUpstairsScreen(escape.screen) ? upstairs() : onDeck());
  const fixtures = createFixtures(host, text, isTouch, lab.vent, {
    onWake(dock) {
      escape = wakeDrone(DECK_ESCAPE, escape, dock);
      actors.wakeDrone(dock);
    },
    onSwitch(what: DeckSwitch) {
      escape = operate(DECK_ESCAPE, escape, what);
      if (what !== 'blaster') return;
      // Both hands for the blaster: whatever was held is set down.
      if (deckThings.holding) deckThings.drop(localView());
      held.setShown(true);
    }
  });
  // Facing the table and the monitors; the pods (and the others) are behind.
  yaw.rotation.y = at?.yaw ?? startRoom.wake.yaw;
  // Reduced motion, or a browser test: up at once, without the slow rise.
  let wakeT = reducedMotion || options.automated ? WAKE_SECONDS : 0;
  /** How far the all-over light has dimmed for the deck, 0..1. */
  let shipDark = startRoom === SHIP_DECK ? 1 : 0;
  /** Danilo has been down on the deck: from then on, the deck goes on while he's upstairs (#232). */
  let reachedDeck = startRoom === SHIP_DECK;
  /** Caught or at a story stop: the game holds still behind a card until a click. */
  let stopped: 'caught' | StoryStopId | null = null;
  let storyBeat: ReturnType<typeof setTimeout> | undefined;

  const resize = () => {
    const { clientWidth: w, clientHeight: h } = host;
    if (!w || !h) return;
    renderer.setSize(w, h, false);
    camera.aspect = w / h;
    camera.updateProjectionMatrix();
    ink.resize();
  };
  const resizeObserver = new ResizeObserver(resize);
  resizeObserver.observe(host);
  resize();

  // ---- input ----
  let paused = false;
  /** The eye, in the world. */
  const view = (): View => ({
    x: yaw.position.x,
    y: yaw.position.y,
    z: yaw.position.z,
    yaw: yaw.rotation.y,
    pitch: pitch.rotation.x + camera.rotation.x
  });
  const onDeck = () => explorer.room === SHIP_DECK;
  /** Back up on the research floor, by the lift (#232): the deck still going on below. */
  const upstairs = () => reachedDeck && explorer.room === LAB_ROOM;
  /** The eye, in the room's own coordinates. */
  const localView = () => toRoom(explorer.room, view());
  /** The loose things in the room you're in. */
  const throwing = () => (onDeck() ? deckThings : labThings);
  /** Hands free for loose things: standing, not falling, and not holding the blaster. */
  const handsFree = () => explorer.crawl <= CRAWL_HANDS && !explorer.fall && !escape.armed;
  /** Touch only: the alien under the crosshair that a shot would hit, as of the last frame. */
  let assisting: number | null = null;
  /** Where the blaster can be fired: on the deck, or upstairs at the corridor's cameras (#234). */
  const canFire = () => escape.armed && (onDeck() || upstairs());
  /** Pull the trigger: the alien or camera under the crosshair takes a hit; nothing if it's overheated. */
  const fire = () => {
    if (explorer.fall) return;
    const local = localView();
    const floor = onDeck() ? 'deck' : 'upper';
    const shot = shoot(DECK_ESCAPE, escape, local, floor);
    if (!shot.fired) return;
    escape = shot.escape;
    // The bang: the aliens hear it next frame, and its ring shows.
    if (shot.noise) noises.push(shot.noise);
    const lens = shot.camera === null ? null : cameraPlansOn(DECK_ESCAPE, floor)[shot.camera].lens;
    const target = shot.hit === null ? lens : escape.guards[shot.hit].patrol;
    held.fire(target && Math.hypot(target.x - local.x, target.z - local.z));
  };
  /**
   * Pressing the action: `gentle` is E, which puts a held thing down instead
   * of throwing it. With the blaster in hand and nothing else to do, a click fires.
   */
  const press = (gentle: boolean) => {
    // At a screen, `E` again steps back: it toggles, like stepping up. Its pointer and number keys pick.
    if (atScreen()) return stepBack();
    if (stopped || fixtures.press()) return;
    if (canFire()) {
      if (!gentle) fire();
      return;
    }
    if (!handsFree()) return;
    if (gentle) throwing().drop(localView());
    else throwing().act(localView());
  };
  const setPaused = (next: boolean) => {
    if (paused === next || stopped) return;
    paused = next;
    if (next) {
      coffee.hush();
      snores.hush();
      shipAlert.hush();
    }
    releaseInput();
    callbacks.onPausedChange(next);
  };
  const input = createInput(
    host,
    canvas,
    fixtures.action,
    { isTouch, automated: !!options.automated, text },
    {
      isPaused: () => paused,
      isStopped: () => !!stopped,
      pause: () => setPaused(true),
      press,
      letGo: () => fixtures.letGo(),
      actsOnRelease: () => throwing().holding && !isHoldPrompt(fixtures.prompt),
      choose: (number) => screens.choose(number),
      atScreen,
      pointAt: (x, y) => screens.pointAt(x, y),
      pickAt: (x, y) => screens.pickAt(x, y),
      moveSelection: (by) => screens.moveSelection(by),
      pickSelected: () => screens.pickSelected(),
      stepBack,
      toggleCrouch: () => {
        explorer = setCrouched(explorer, !explorer.walker.crouched);
      }
    }
  );
  const releaseInput = () => {
    input.release();
    fixtures.letGo();
  };
  /** Caught, or at a story stop: hold still and hand the pointer back for the card's button. */
  const stop = (why: 'caught' | StoryStopId) => {
    stopped = why;
    releaseInput();
    input.unlockPointer();
    if (why === 'caught') callbacks.onCaught();
    else {
      callbacks.onReachingStoryStop(why);
      storyBeat = setTimeout(() => callbacks.onStoryStop(why, shipOutcome(escape)), STORY_BEAT_MS);
    }
  };

  /** Touch only, the same rule as the shot: the look slows only over an alien a shot would hit. */
  const assist = (armed: boolean, local: View) =>
    isTouch && armed ? aimedGuard(deckRoom(DECK_ESCAPE, escape), escape.doorOpen, escape.guards, local) : null;

  /** What the crosshair rests on: loose things first (hands free), then fixtures and sleeping drones. */
  const aim = () => {
    // At a screen: nothing under the crosshair (it's away), nothing on the button.
    const standing = !explorer.fall && !stopped && !atScreen();
    aimStanding(standing);
  };
  /** The drones and switches under the crosshair: the deck's, or upstairs the landing's call panel. */
  const deckAim = (onTheDeck: boolean, standing: boolean, local: View) => {
    if (onTheDeck)
      return { dock: aimedDock(DECK_ESCAPE, escape, local), deckSwitch: aimedSwitch(DECK_ESCAPE, escape, local) };
    if (standing && upstairs()) return { dock: null, deckSwitch: aimedUpstairs(DECK_ESCAPE, escape, local) };
    return NOTHING_ON_DECK;
  };
  /** What the crosshair rests on, `standing` up and free to look round. */
  const aimStanding = (standing: boolean) => {
    const onTheDeck = standing && onDeck();
    const local = localView();
    const { prompt, holding } = throwing();
    const armed = standing && canFire();
    // Aim assist is for aliens: there are none upstairs.
    assisting = assist(onTheDeck && armed, local);
    fixtures.aim({
      // On the deck, a throw is a distraction: the prompt says so.
      loose: handsFree() ? (prompt === 'throw' && onDeck() ? 'throwNoise' : prompt) : null,
      holdingLoose: holding,
      fixture: standing ? aimedFixture(explorer.room, local, fixtures.opened) : null,
      ...deckAim(onTheDeck, standing, local),
      armed
    });
  };

  /**
   * The deck's aliens and drones: watching for Danilo once he's down there, or
   * the glimpse from the duct. Once he's been down, the deck and the lift go on
   * while he's back upstairs (#232).
   */
  const stepDeck = (dt: number, seconds: number) => {
    reachedDeck ||= onDeck();
    if (!reachedDeck) {
      glimpse = stepGlimpse(glimpse, explorer, dt);
      actors.showGlimpse(glimpse, seconds);
    }
    if (reachedDeck && !stopped) sneak(dt);
    if (reachedDeck) {
      lift.show(escape, seconds, dt);
      // The ship's alert, on whichever floor he's on: seen, and heard unless he's been caught.
      shipAlert.show(escape, alarmHacking(), seconds, listener());
    }
    if (upstairs()) showUpstairs(dt, seconds);
    if (onDeck()) showDeckFloor(dt, seconds);
    else {
      held.show(escape.charge, dt, seconds);
      haze.show(null, seconds);
      coffee.hush();
      snores.hush();
    }
  };
  /** Upstairs, the logger's screen (#233) and the pages left open (#262). */
  const showUpstairs = (dt: number, seconds: number) => {
    screens.show(escape, null, explorer.walker);
    upstairsCameras.show(escape, explorer.walker, dt);
    // An officer come up by the lift to answer an alarm (#269), drawn up here.
    actors.show(escape, explorer.walker, seconds, dt, 'upper');
    // The corridor's breaker pulled (#263): its night lights off, the handle down, until the power's back.
    const powerOut = corridorPowerOut(escape);
    lab.setStripsOn(CORRIDOR_CIRCUIT, !powerOut);
    if (breakerHandle) breakerHandle.rotation.x = powerOut ? BREAKER_PULLED : 0;
    if (breakerLamp) breakerLamp.visible = !powerOut;
  };
  /** Down on the deck, with Danilo there: its aliens, cameras, screens, armoury, pods and the crew's sounds. */
  const showDeckFloor = (dt: number, seconds: number) => {
    actors.show(escape, explorer.walker, seconds, dt);
    cameras.show(escape, explorer.walker, dt);
    screens.show(escape, screenLogin(), explorer.walker);
    armoury.show(escape, dt);
    pods.show(escape, dt, seconds);
    if (stopped) {
      coffee.hush();
      snores.hush();
    } else {
      coffee.show(escape, explorer.walker, dt);
      snores.show(escape, explorer.walker);
    }
    held.show(escape.charge, dt, seconds);
    haze.show(escape.hurt, seconds);
  };
  /** Where Danilo hears the ship from: his floor, where he stands on it; caught, nowhere. */
  const listener = () => (stopped ? null : { room: explorer.room, x: explorer.walker.x, z: explorer.walker.z });
  /** The alarm panel being hacked (in the plan's order) and how far it's got, if any. */
  const alarmHacking = () => {
    const hacking = fixtures.alarmHacking;
    if (!hacking) return null;
    const id = switchId(hacking.what);
    return { panel: DECK_ESCAPE.alarm.panels.findIndex((panel) => panel.id === id), progress: hacking.progress };
  };
  /** The screen being logged into (a terminal, or the PA panel being hijacked) and how far it's got, if any. */
  const screenLogin = () => {
    const login = fixtures.terminalLogin;
    if (login) return { screen: switchId(login.what), progress: login.progress };
    return fixtures.hacking > 0 ? { screen: PA_SCREEN, progress: fixtures.hacking } : null;
  };
  /** The screen the view was last at: stepping up frees the mouse for its pointer, stepping back takes it again. */
  let wasAtScreen = false;
  const followScreen = () => {
    const now = atScreen();
    if (now === wasAtScreen) return;
    wasAtScreen = now;
    if (now) host.dataset.atScreen = '';
    else delete host.dataset.atScreen;
    if (stopped) return;
    input.release();
    if (now) input.unlockPointer();
    else input.lockPointer();
  };
  /** The deck's doors as the escape has them, for aiming and walking. */
  const syncDoors = () => {
    fixtures.setLift(escape.labDoorOpen, liftOpenAt(escape.lift));
    if (escape.doorOpen && !fixtures.opened.serviceDoor) fixtures.openDoor();
    // Unlocked from a terminal: a doorway now, for walking too; locked again, a wall.
    if (escape.lockedDoorOpen !== fixtures.opened.lockedDoor) {
      fixtures.setDoorUnlocked(escape.lockedDoorOpen);
      deck.sideDoor?.setOpen(escape.lockedDoorOpen);
    }
    // Opened by its release button: a doorway now; locked again on a Try again before the blaster's taken.
    if (escape.cageOpen !== fixtures.opened.armoury) fixtures.setArmouryOpen(escape.cageOpen);
  };
  /**
   * One frame of the escape across the deck: the door opening, the lift (riding
   * it, Danilo is on the other floor), being caught, reaching the story stop.
   */
  const sneak = (dt: number) => {
    const at = explorer.fall ? null : explorer.walker;
    escape = stepEscape(DECK_ESCAPE, escape, onDeck() ? at : null, dt, noises, onDeck() ? null : at);
    explorer = rideLift(explorer, DECK_ESCAPE.lift, escape.lift);
    for (const noise of noises) actors.showNoise(noise);
    noises = [];
    syncDoors();
    followScreen();
    if (escape.caught) stop('caught');
    else if (escape.storyStop) stop(escape.storyStop);
  };

  /** The loose things in the room you're in; on the deck, what clatters down is heard next frame. */
  const stepLoose = (dt: number) => {
    const landed = throwing().update(dt, localView(), camera);
    if (onDeck() && !stopped) noises.push(...landed);
  };

  /** Someone's at a door between the deck and the bridge: it's open, or about to be, or still sliding shut. */
  const atBridgeDoor = () => {
    const near = [
      explorer.walker,
      ...escape.guards.filter(({ state }) => state !== 'gone').map(({ patrol }) => patrol)
    ];
    return bridgeDoors.some((door) => near.some(({ x, z }) => Math.hypot(x - door.x, z - door.z) < SEE_THROUGH));
  };

  /**
   * Only the room Danilo's in is drawn, and only its lights light anything:
   * the deck from when the vent's open (its glimpses through the duct's
   * grates), the lab until he's landed below. On the deck, the checkpoint
   * and the bridge past it show only while he's in them, or while someone's at
   * the door between, so he can see through it.
   */
  const showRooms = () => {
    const { walker } = explorer;
    const inBridge = onDeck() && !explorer.fall && isInside(BRIDGE_AREA, walker.x, walker.z);
    const throughDoor = onDeck() && atBridgeDoor();
    lab.setShown(!onDeck() || !!explorer.fall);
    deck.setShown(onDeck() ? !inBridge || throughDoor : fixtures.opened.grate);
    bridge.setShown(inBridge || throughDoor);
    loose.visible = deck.root.visible || bridge.root.visible;
  };

  /** The dark closing in down in the duct; on the deck, the strips do the lighting, the dark between them is dark. */
  const setAtmosphere = (crawl: number, dt: number) => {
    fog.near = FOG_STANDING.near + (FOG_DUCT.near - FOG_STANDING.near) * crawl;
    fog.far = FOG_STANDING.far + (FOG_DUCT.far - FOG_STANDING.far) * crawl;
    // Upstairs, only the lab (and the duct) is lit as built: the rest of the research floor is night.
    const { walker } = explorer;
    const inLab = !onDeck() && (crawl > 0 || isInside(LAB_AREA, walker.x, walker.z));
    shipDark += ((inLab ? 0 : 1) - shipDark) * Math.min(1, dt * 2);
    lab.setDark(shipDark);
  };

  /**
   * Night vision (#305), as dark as it is round him by the rules' light (the
   * floor as it stands: the alarm's beacons, a pulled breaker). Not in the lab
   * as built or down the duct, which have their own dark (`shipDark`).
   */
  const seeInTheDark = (dt: number) => {
    const { walker } = explorer;
    const room = floorRoom(DECK_ESCAPE, escape, onDeck() ? 'deck' : 'upper');
    const dark = explorer.fall ? 0 : darkAround(room, walker.x, walker.z, yaw.rotation.y) * shipDark;
    ink.setNight(nightVision.step(dark, dt), nightVision.seed);
  };
  /** Touch: the crouch button, wherever crouching does something (#304): on his feet, free to move. */
  const showCrouch = (awake: number) => {
    const free = awake >= 1 && !stopped && !explorer.fall && explorer.crawl === 0 && !atScreen();
    input.showCrouch(free ? !!explorer.walker.crouched : null);
  };

  // A room shown or hidden changes how many lights the shaders loop over: build
  // each set's shaders now, in the background, so the vent, the drop or the
  // bridge's door doesn't stutter.
  for (const [labShown, deckShown, bridgeShown] of [
    [true, false, false],
    [true, true, false],
    [false, true, false],
    [false, true, true],
    [false, false, true]
  ] as const) {
    lab.setShown(labShown);
    deck.setShown(deckShown);
    bridge.setShown(bridgeShown);
    renderer.compileAsync(scene, camera).catch(() => {});
  }
  showRooms();

  // ---- loop ----
  /** The game clock, in seconds: runs only while the game does, for the rooms' and actors' motions. */
  let clock = performance.now() / 1000;
  /** Dev only: the debug hook stopped the game clock (no card; the view still renders). */
  let frozen = false;
  /** One frame of the game, `dt` seconds long, turning the view by `look`. */
  /** Turn the view by `look` (slower over an alien a shot would hit, touch only); at a screen the view is on its glass. */
  const lookRound = (look: { dx: number; dy: number }) => {
    const slow = atScreen() ? 0 : assisting === null ? 1 : AIM_ASSIST;
    yaw.rotation.y -= look.dx * slow;
    pitch.rotation.x = Math.max(-MAX_PITCH, Math.min(MAX_PITCH, pitch.rotation.x - look.dy * slow));
  };
  /** Sat in the pilot seat: how far the view has settled into it (0..1), and where it set off from. */
  let seated = 0;
  let sitFrom: { x: number; y: number; z: number; yaw: number; pitch: number } | null = null;
  /** Sitting down (#189): the view eases into the seat, turned to the window, the stars ahead. */
  const sitDown = (dt: number) => {
    const { seat } = DECK_ESCAPE.bridge;
    const offset = SHIP_DECK.offset ?? { x: 0, y: 0, z: 0 };
    sitFrom ??= { ...yaw.position, yaw: yaw.rotation.y, pitch: pitch.rotation.x };
    seated = reducedMotion ? 1 : Math.min(1, seated + dt / SIT_SECONDS);
    const ease = 1 - (1 - seated) ** 3;
    yaw.position.set(
      sitFrom.x + (offset.x + seat.x - sitFrom.x) * ease,
      sitFrom.y + (offset.y + SEATED_EYE - sitFrom.y) * ease,
      sitFrom.z + (offset.z + seat.z - sitFrom.z) * ease
    );
    yaw.rotation.y = sitFrom.yaw + angleBetween(sitFrom.yaw, seat.look ?? sitFrom.yaw) * ease;
    pitch.rotation.x = sitFrom.pitch * (1 - ease);
  };
  /** Walk (once up), `dt` seconds on: walking off steps back from a screen. */
  const walk = (dt: number, awake: number) => {
    const canWalk = awake > 0.6 && !stopped;
    const wasIn = explorer.room;
    const { forward, strafe } = canWalk ? input.move() : STANDING_STILL;
    if (atScreen() && (forward || strafe)) escape = leaveScreen(escape);
    explorer = stepExplorer(explorer, { forward, strafe, yaw: yaw.rotation.y }, dt, fixtures.opened);
    // Dropped into the room below, still facing the way you crawled; no fall under reduced motion.
    if (explorer.room !== wasIn && reducedMotion) explorer = { ...explorer, fall: null };
  };
  const advance = (dt: number, look: { dx: number; dy: number } = NO_LOOK) => {
    clock += dt;
    wakeT = Math.min(WAKE_SECONDS, wakeT + dt);
    const awake = wakeT / WAKE_SECONDS;
    lookRound(look);
    walk(dt, awake);
    const { crawl } = explorer;
    const eye = eyeOf(explorer);
    // Waking: from slumped low and looking down, up to standing.
    const ease = 1 - (1 - awake) ** 3;
    // Riding the lift, the car's jolts and rumble (none under reduced motion).
    yaw.position.set(eye.x, 0.7 + (eye.y - 0.7) * ease - lift.jolt, eye.z);
    // A shot kicks the view up a touch (never under reduced motion: the kick is 0).
    // A stun bolt jolts the view (never under reduced motion: the jolt is 0).
    // All three set each frame: the view on a screen's glass turned the camera itself, and none of that may linger once he steps back.
    camera.rotation.set(-(1 - ease) * 0.9 + held.kick, 0, haze.jolt);
    if (escape.storyStop === 'pilotSeat') sitDown(dt);
    // Stepped up to a screen, the view is on its glass, the blaster lowered out of it; sat down, it's put by.
    const onGlass = screens.frame(camera, dt);
    held.setShown(escape.armed && !onGlass && !escape.storyStop);
    setAtmosphere(crawl, dt);
    seeInTheDark(dt);
    showCrouch(awake);
    showRooms();
    // Both hands to crawl: whatever was held is set down at the vent's mouth.
    if (crawl > CRAWL_HANDS && labThings.holding) labThings.putDown({ ...eye, y: PUT_DOWN_HEIGHT });
    fixtures.step(dt);
    stepDeck(dt, clock);
    // Every floor's sliding doors, open for whoever's at them on that floor (#259).
    showAutoDoors(ship, doorOpenersOn('deck', escape, explorer));
    showAutoDoors(lab, doorOpenersOn('upper', escape, explorer));
    lab.update(clock);
    deck.update(clock);
    bridge.update(clock);
    scene.updateMatrixWorld();
    stepLoose(dt);
    aim();
    actors.project(camera, host.clientWidth, host.clientHeight);
    cameras.project(camera, host.clientWidth, host.clientHeight);
    upstairsCameras.project(camera, host.clientWidth, host.clientHeight);
  };
  const frame = (dt: number) => {
    // Frozen by the debug hook, the look waits for `step()`; behind the pause card it's dropped.
    if (!frozen) {
      const look = input.takeLook();
      if (!paused) advance(dt, look);
    }
    draw();
  };
  const draw = () => {
    screens.renderFeeds(renderer, scene);
    coverage.show(onDeck() ? cameras.coverage() : upstairs() ? upstairsCameras.coverage() : null);
    ink.render(scene, camera);
  };
  const stopLoop = startFrameLoop(frame);
  input.lockPointer();

  // Dev only: `window.__realWorldDebug` for agents and Playwright (read, teleport, freeze and step).
  const uninstallDebugHook = import.meta.env.DEV
    ? installRealWorldDebugHook(window as unknown as Record<string, unknown>, {
        explorer: () => explorer,
        escape: () => escape,
        setEscape(next) {
          escape = next;
        },
        yaw: () => yaw.rotation.y,
        pitch: () => pitch.rotation.x,
        place(next, faceYaw, tilt) {
          explorer = next;
          if (faceYaw !== undefined) yaw.rotation.y = faceYaw;
          if (tilt !== undefined) pitch.rotation.x = Math.max(-MAX_PITCH, Math.min(MAX_PITCH, tilt));
        },
        waking: () => wakeT < WAKE_SECONDS,
        setFrozen(next) {
          frozen = next;
        },
        advance: (dt) => advance(dt, input.takeLook()),
        screenPoint: (choice) => screens.whereIs(choice),
        setCones,
        renderStats: (frames) => measureRender(renderer, scene, draw, frames)
      })
    : undefined;

  return {
    resume() {
      setPaused(false);
      input.lockPointer();
    },
    retry() {
      if (stopped !== 'caught') return;
      const again = retry(DECK_ESCAPE, escape);
      escape = again.escape;
      // Back at the checkpoint, still facing the way you were: no turning the camera for you.
      explorer = { ...explorer, walker: { x: again.spawn.x, z: again.spawn.z, vx: 0, vz: 0 }, fall: null };
      stopped = null;
      input.lockPointer();
    },
    dispose() {
      uninstallDebugHook?.();
      stopLoop();
      clearTimeout(storyBeat);
      resizeObserver.disconnect();
      input.dispose();
      lab.dispose();
      deck.dispose();
      bridge.dispose();
      coffee.dispose();
      lift.dispose();
      snores.dispose();
      audio.dispose();
      actors.dispose();
      cameras.dispose();
      upstairsCameras.dispose();
      screens.dispose();
      armoury.dispose();
      shipAlert.dispose();
      held.dispose();
      haze.dispose();
      fixtures.dispose();
      ink.dispose();
      coverage.dispose();
      gl.unmount();
    }
  };
}
