import { Group, PerspectiveCamera, Quaternion, Vector3, type BufferAttribute, type Object3D, type Points } from 'three';
import {
  armsAt,
  droneSeenAt,
  endingAt,
  FLIGHT_HOME,
  mostOf,
  nextStage,
  podSeenAt,
  saucerSeenAt,
  SHIP_SKIPPED,
  stageStart,
  startFlight,
  stepFlight,
  storyStopOf,
  tryAgain,
  waveIn,
  type Flight,
  type FlightEvent,
  type FlightInput,
  type FlightStoryStop,
  type ShipOutcome,
  type StageName,
  type StageStats,
  type Vec
} from '@/game/core/realWorld/flight';
import { flyingPod } from '../bridgeProps';
import { startFrameLoop } from '../frameLoop';
import { createHitHaze } from '../hitHaze';
import { createInkPass } from '../inkPass';
import type { PropKit } from '../labProps';
import { createRealWorldAudio } from '../realWorldAudio';
import { makeToon } from '../toon';
import { mountWebGLCanvas } from '../webglCanvas';
import { aimFlightCamera, flightScene, TILT } from './flightView';
import { installFlightDebugHook } from './flightDebugHook';
import { createFlightInput } from './flightInput';
import { BOSS_HEIGHT, createFlightBosses } from './flightBosses';
import { createFlightBubbles } from './flightBubbles';
import { createFlightHud } from './flightHud';
import { createFlightImpacts, IMPACT_STYLE } from './flightImpacts';
import { createFlightMothership } from './flightMothership';
import {
  crewedSaucer,
  danilosShip,
  disposeAll,
  lostTo,
  saucerLightOn,
  saucerLightOut,
  starField,
  STARS,
  sweepDrone
} from './flightMeshes';
import { FLIGHT_INK } from './flightLook';
import { createFlightPowerUps } from './flightPowerUps';
import { createFlightProjectiles } from './flightProjectiles';
import { createFlightWeapons } from './flightWeapons';
import { createFlightSearchlights } from './flightSearchlights';
import { createFlightSounds } from './flightSounds';
import { createFlightSpace } from './flightSpace';
import { createFlightTelegraphs } from './flightTelegraphs';

export interface FlightCallbacks {
  /** The flight paused itself (`Esc`, focus lost, tab hidden) or resumed. */
  onPausedChange(paused: boolean): void;
  /** Bolts downed Danilo: everything holds still until `retry()`. */
  onDowned(): void;
  /** The ending has played out (#244): Earth in view, the end of this stretch for now, behind the story stop's card. */
  onStoryStop(stop: FlightStoryStop): void;
  /** A stage is done (#280): everything holds still behind its results card until `nextStage()`. */
  onStageCleared(results: StageResults): void;
}

/** A stage's results card (#280): which stage, its stats (no score), and the stage after it. */
export interface StageResults {
  stage: StageName;
  stats: StageStats;
  next: StageName;
}

export interface FlightHandle {
  /** Call from a click: unpauses. */
  resume(): void;
  /** Call from a click once downed: back to the checkpoint, the stage's start (#280); `gentle`, with the gentler fire from now on (#279). */
  retry(gentle?: boolean): void;
  /** Call from a click on a results card (#280): the next stage, from its start. */
  nextStage(): void;
  /** Frees the WebGL context and every listener. */
  dispose(): void;
}

export interface FlightOptions {
  /** What the ship handed over at the pilot seat; a dev start skips the ship. */
  outcome?: ShipOutcome;
  /** Dev only: a dev start (no `outcome`) as if the crew had fled by pod, so their pods drift by. */
  crewFled?: boolean;
  /** Start with the gentler fire (#279): fewer enemy shots, slower. */
  gentle?: boolean;
  /** Dev only: start at this stage (0, the first), with the weapons the earlier ones offer (#280). */
  stage?: number;
}

/** The most of each enemy any wave flies at once (#280): the meshes kept ready. */
const MOST = mostOf(FLIGHT_HOME);
/** After a stage's set-piece clears, a beat to see the last ship go before the card. */
const STORY_BEAT_MS = 1500;
/** Drones fly a little above the ship's plane; their rotors spin this fast (radians a second). */
const DRONE_HEIGHT = 0.4;
const ROTOR_SPIN = 30;
/** Saucers fly a little higher than the drones; pods higher still, over everything. */
const SAUCER_HEIGHT = 0.6;
const POD_HEIGHT = 1.4;
/** Where each enemy flies, for what flies off it. */
const ENEMY_HEIGHT = {
  drone: DRONE_HEIGHT,
  saucer: SAUCER_HEIGHT,
  searchlight: SAUCER_HEIGHT,
  carrier: BOSS_HEIGHT,
  core: BOSS_HEIGHT,
  // An emitter, under the mothership's hull (#243).
  mothership: 1.1
} as const;
/** Where each shooter winds up (#279). */
const SHOOTER_HEIGHT = { ...ENEMY_HEIGHT, diver: SAUCER_HEIGHT, boss: BOSS_HEIGHT } as const;
/** A knocked-out saucer sputters this long, wobbling and sinking away, before it's gone. */
const SPUTTER = { sink: 1.2, wobble: 0.25 };
/** Pods tumble (not under reduced motion). */
const POD_TUMBLE = 0.5;
/** Banking into a turn, at most this much (radians), for this much sideways speed (m/s). */
const BANK = { max: 0.5, perSpeed: 0.06 };
/** Stars stream past this fast; slower under reduced motion. */
const STAR_SPEED = { normal: 14, reduced: 4 };
/** The line boil cycles through this many drawings of each line. */
const BOIL_DRAWINGS = 64;

/** Which enemy a hit flashes white (#277), by its key in `flightImpacts`; null if the event isn't a hit. */
function flashKeyOf(event: FlightEvent): string | null {
  if (event.type === 'struck' || event.type === 'knockedOut') return `saucer:${event.saucer}`;
  if (event.type === 'searchlightStruck' || event.type === 'searchlightOut') return `searchlight:${event.searchlight}`;
  if (event.type === 'emitterStruck' || event.type === 'emitterDark') return `emitter:${event.emitter}`;
  return event.type === 'bossStruck' || event.type === 'bossOut' ? 'boss' : null;
}

/** The controls as the view has them (#243): the keys and a drag turned `turn` radians, so they move the ship as seen on screen. */
function turned(input: FlightInput, turn: number): FlightInput {
  if (!turn) return input;
  const round = ({ x, y }: Vec): Vec => ({
    x: x * Math.cos(turn) - y * Math.sin(turn),
    y: x * Math.sin(turn) + y * Math.cos(turn)
  });
  return { ...input, keys: round(input.keys), drag: round(input.drag) };
}

/** The field's flat ground to the world: `x` across, up the field is -z. */
const toWorld = (object: Object3D, x: number, y: number, height = 0) => object.position.set(x, height, -y);
/** Show `object` at `at` on the field, `height` above it; hidden where there's nowhere (null). */
function showAt(object: Object3D, at: Vec | null, height: number) {
  object.visible = !!at;
  if (at) toWorld(object, at.x, at.y, height);
}

/**
 * Flight Home (OB5, Act 5; ADR-0007's Act 5 amendment): the second stage of
 * the real-world takeover. Danilo flies the ship he took home through the
 * drone sweep, the crewed formation (the fled crew's pods drifting by,
 * if they fled), then the searchlight saucers, power-ups drifting down from what he knocks out,
 * seen tilted top-down, the stars streaming below. Every hit and knock-out
 * is felt (#277): a flash, chipped armour, a hit-stop, inked debris, a shock
 * ring, a shake and a score pop; the blaster's heat shows along the bottom (#276). Its rules are
 * `@/game/core/realWorld/flight`; this draws them and reads the controls.
 * Everything it creates goes away with `dispose()`.
 */
export function bootFlightHome(
  host: HTMLElement,
  callbacks: FlightCallbacks,
  options: FlightOptions = {}
): FlightHandle {
  const reducedMotion = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const gl = mountWebGLCanvas(host, 'block h-full w-full touch-none');
  const { renderer } = gl;
  const scene = flightScene();
  const camera = new PerspectiveCamera(50, 1, 0.5, 200);

  const toon = makeToon();
  const ship = danilosShip(toon);
  const drones = Array.from({ length: MOST.drones }, () => sweepDrone(toon));
  const kit: PropKit = { toon, animate: () => {}, reducedMotion };
  const saucers = Array.from({ length: MOST.saucers }, () => crewedSaucer(toon));
  const pods = Array.from({ length: FLIGHT_HOME.pods.count }, () => flyingPod(kit));
  const projectiles = createFlightProjectiles(FLIGHT_HOME, toon, TILT, reducedMotion);
  const telegraphs = createFlightTelegraphs(FLIGHT_HOME, SHOOTER_HEIGHT, TILT, reducedMotion);
  const stars = starField();
  const playfield = new Group();
  playfield.add(ship, stars, projectiles.root, telegraphs.root, ...pods);
  for (const drone of drones) playfield.add(drone.root);
  for (const saucer of saucers) playfield.add(saucer.root);
  const bubbles = createFlightBubbles(kit, FLIGHT_HOME, host);
  const searchlights = createFlightSearchlights(FLIGHT_HOME, toon, host, reducedMotion);
  const powerUps = createFlightPowerUps(kit, FLIGHT_HOME, host);
  // A weapon chip tapped picks that weapon (#278).
  const weapons = createFlightWeapons(FLIGHT_HOME, host, reducedMotion, (weapon) => input.pick(weapon));
  const impacts = createFlightImpacts(toon, ENEMY_HEIGHT, reducedMotion);
  const bosses = createFlightBosses(FLIGHT_HOME, toon, reducedMotion);
  const mothership = createFlightMothership(FLIGHT_HOME, kit);
  // Space as a place (#275): the stage's landmarks and Earth below, its wreck chunks or nebula on the field.
  const space = createFlightSpace(FLIGHT_HOME, toon, reducedMotion);
  playfield.add(bubbles.root, searchlights.root, powerUps.root, weapons.root, impacts.root, bosses.root, space.field);
  playfield.add(mothership.root);
  scene.add(space.backdrop, playfield);
  const hud = createFlightHud(host, reducedMotion);

  const ink = createInkPass(renderer, camera, FLIGHT_INK.ink, FLIGHT_INK.pass);
  const haze = createHitHaze(host, reducedMotion);
  const audio = createRealWorldAudio();
  const sounds = createFlightSounds(audio);

  const outcome = options.outcome ?? { ...SHIP_SKIPPED, crewFled: !!options.crewFled };
  // A dev start at a stage (#280) begins at its checkpoint, with the weapons the earlier stages offer.
  const stage = Math.max(0, Math.min(options.stage ?? 0, FLIGHT_HOME.stages.length - 1));
  let flight: Flight = startFlight(
    outcome,
    FLIGHT_HOME,
    stageStart(FLIGHT_HOME, stage),
    0,
    !!options.gentle,
    armsAt(FLIGHT_HOME, stage)
  );
  let paused = false;
  /** Downed, a stage's results, or at the story stop: holding still behind a card until a click. */
  const stopped = () =>
    flight.phase === 'downed' || flight.phase === 'results' || storyStopOf(FLIGHT_HOME, flight) !== null;
  let storyBeat: ReturnType<typeof setTimeout> | undefined;
  /** Metres on the field per CSS pixel, where the ship flies: a drag moves it as far as the thumb went. */
  let metresPerPixel = 0.05;
  /** Where the camera sits, before a knock-out shakes it. */
  const cameraAt = new Vector3();
  /** Seconds left of a knock-out's hit-stop: the flight and its effects hold still. */
  let holding = 0;
  /** The blaster fires by itself (a touch screen): no heat bar. */
  let autoFire = false;
  /**
   * How far round to side-on the camera is (#243): 0 tilted top-down, 1
   * side-on for the mothership. It swings between them (cuts under reduced
   * motion); `turn`, which way the screen's right is on the field, so the
   * keys and a drag follow the view.
   */
  let side = 0;
  let turn = 0;
  /** How far the camera has pulled back for Earth in view (#244): 0 not at all, 1 all the way. */
  let back = 0;
  /** Which way the camera faces, before a fresh hit rolls it. */
  const facing = new Quaternion();

  /** Fit the whole field on screen, in portrait or landscape, tilted down from behind the ship. */
  const resize = () => {
    const { clientWidth: w, clientHeight: h } = host;
    if (!w || !h) return;
    renderer.setSize(w, h, false);
    aim();
    ink.resize();
  };
  /** Place the camera `side` of the way round to side-on. */
  function aim() {
    const { clientWidth: w, clientHeight: h } = host;
    if (!w || !h) return;
    ({ metresPerPixel, turn } = aimFlightCamera(FLIGHT_HOME, camera, cameraAt, w, h, side, back));
    facing.copy(camera.quaternion);
  }
  /** The camera fixed during play, swinging only between phases: round to side-on as the mothership comes, `dt` seconds on. */
  const swing = (dt: number) => {
    const want = flight.mothership ? 1 : 0;
    if (side === want) return;
    const step = dt / FLIGHT_HOME.mothership.swing;
    side = reducedMotion ? want : want > side ? Math.min(want, side + step) : Math.max(want, side - step);
    aim();
  };
  /** Past the last wave (#244), the camera pulls slowly back on the ending's clock; under reduced motion it cuts there. */
  const pullBack = () => {
    const want = flight.phase !== 'cleared' ? 0 : reducedMotion ? 1 : endingAt(FLIGHT_HOME, flight.homeT).pullBack;
    if (want === back) return;
    back = want;
    aim();
  };
  const resizeObserver = new ResizeObserver(resize);
  resizeObserver.observe(host);
  resize();

  const setPaused = (next: boolean) => {
    if (paused === next || stopped()) return;
    paused = next;
    input.release();
    callbacks.onPausedChange(next);
  };
  const input = createFlightInput(host, {
    // No controls once past the last wave: the ending plays itself (and still pauses).
    isBlocked: () => paused || flight.phase !== 'flying',
    pause: () => setPaused(true)
  });

  /** What a knock-out or a hit looks like (#277): the core says what happened; this draws it. */
  const feel = (event: FlightEvent) => {
    const flashing = flashKeyOf(event);
    mothership.feel(event, clock);
    if (flashing) impacts.flash(flashing);
    else if (event.type === 'debris') impacts.spawn(event);
    else if (event.type === 'scored') hud.pop(event.at, SAUCER_HEIGHT, event.points);
    else if (event.type === 'hitStop')
      holding = Math.max(holding, reducedMotion ? Math.min(event.seconds, IMPACT_STYLE.reducedHitStop) : event.seconds);
  };
  const onFlightEvents = (events: readonly FlightEvent[]) => {
    for (const event of events) {
      sounds.play(event);
      feel(event);
      if (event.type === 'downed') {
        input.release();
        callbacks.onDowned();
      } else if (event.type === 'cleared') {
        input.release();
      } else if (event.type === 'storyStop') {
        callbacks.onStoryStop(event.stop);
      } else if (event.type === 'stageCleared') {
        input.release();
        const results: StageResults = {
          stage: FLIGHT_HOME.stages[event.stage].name,
          stats: event.stats,
          next: FLIGHT_HOME.stages[event.stage + 1].name
        };
        storyBeat = setTimeout(() => callbacks.onStageCleared(results), STORY_BEAT_MS);
      }
    }
  };

  /** The game clock, in seconds: runs only while the flight does. */
  let clock = 0;
  let bank = 0;
  const advance = (dt: number) => {
    // A knock-out's hit-stop: everything holds still a few frames, its flash at full.
    if (holding > 0) {
      holding = Math.max(0, holding - dt);
      return;
    }
    clock += dt;
    const before = flight.ship.x;
    const controls = turned(input.take(metresPerPixel), turn);
    autoFire = controls.auto;
    const step = stepFlight(FLIGHT_HOME, flight, controls, dt);
    swing(dt);
    flight = step.flight;
    pullBack();
    // The effects' clock moves on first, so what this frame spawns is drawn as it starts.
    impacts.show(dt);
    onFlightEvents(step.events);
    const sideways = dt ? (flight.ship.x - before) / dt : 0;
    bank += (Math.max(-BANK.max, Math.min(BANK.max, -sideways * BANK.perSpeed)) - bank) * Math.min(1, dt * 10);
    scrollStars(dt);
    show(dt);
  };

  // The specks and, their child, the pen asterisks.
  const starPositions = [stars, ...stars.children].map(
    (layer) => (layer as Points).geometry.getAttribute('position') as BufferAttribute
  );
  const scrollStars = (dt: number) => {
    const speed = reducedMotion ? STAR_SPEED.reduced : STAR_SPEED.normal;
    const back = STARS.depth * 0.3;
    for (const positions of starPositions) {
      const array = positions.array as Float32Array;
      for (let i = 2; i < array.length; i += 3) {
        array[i] += speed * dt;
        if (array[i] > back) array[i] -= STARS.depth;
      }
      positions.needsUpdate = true;
    }
  };

  /** Drone `i` on its line while it flies (rotors spinning); popped, gone (its pieces are the impacts'). */
  const showDrone = ({ root, rotors }: (typeof drones)[number], i: number) => {
    const flying = flight.drones[i] === null;
    showAt(root, flying ? droneSeenAt(FLIGHT_HOME, flight, i) : null, DRONE_HEIGHT);
    if (flying && !reducedMotion) for (const rotor of rotors) rotor.rotation.y = clock * ROTOR_SPIN;
  };
  const lightOn = saucerLightOn();
  const lightOut = saucerLightOut();
  /**
   * Saucer `s` in the grid or diving, its rim lights going dark and its
   * armour chipping off hit by hit, flashing white as it's hit; knocked out,
   * sputtering and sinking away where it was hit (none outside the formation).
   */
  const showSaucer = ({ root, body, lights, plates, flash }: (typeof saucers)[number], s: number) => {
    const saucer = flight.saucers[s];
    root.visible = false;
    if (!saucer) return;
    const { formation } = waveIn(FLIGHT_HOME, flight.wave);
    lights.forEach((light, i) => {
      light.material = i % formation.toughness < saucer.hits ? lightOut : lightOn;
    });
    plates.forEach((plate, k) => {
      plate.visible = !lostTo(k, plates.length, saucer.hits, formation.toughness);
    });
    const white = impacts.flashOf(`saucer:${s}`);
    flash.visible = white > 0;
    flash.material.opacity = white * IMPACT_STYLE.flash.opacity;
    const at = saucerSeenAt(FLIGHT_HOME, flight, s);
    const since = saucer.out ? flight.t - saucer.out.t : 0;
    if (since >= formation.sputter) return;
    showAt(root, at, SAUCER_HEIGHT - SPUTTER.sink * since * since);
    const wobble = reducedMotion ? 0 : Math.sin(since * 25) * SPUTTER.wobble;
    body.rotation.set(saucer.out ? 0.3 * since : 0, 0, saucer.out ? 0.5 * since + wobble : 0);
  };
  const show = (dt = 0) => {
    toWorld(ship, flight.ship.x, flight.ship.y, 0.3);
    ship.rotation.z = bank;
    drones.forEach(showDrone);
    saucers.forEach(showSaucer);
    bubbles.show(flight, clock, camera);
    impacts.show(0);
    searchlights.show(flight, dt, clock, impacts.flashOf);
    bosses.show(flight, clock, impacts.flashOf('boss'));
    mothership.show(flight, clock, impacts.flashOf);
    space.show(flight, dt);
    powerUps.show(flight, clock);
    weapons.show(flight, clock);
    hud.show(flight, autoFire, clock);
    pods.forEach((pod, i) => {
      showAt(pod, podSeenAt(FLIGHT_HOME, flight, i), POD_HEIGHT);
      pod.rotation.x = reducedMotion ? 0 : clock * POD_TUMBLE + i;
    });
    projectiles.show(flight, clock);
    telegraphs.show(flight);
    haze.show(flight.hurt, clock);
    // A fresh hit jolts the view, a knock-out shakes it (neither under reduced motion: both are 0).
    // Rolled about the view, whichever way the camera faces (#243: side-on, too).
    camera.quaternion.copy(facing);
    camera.rotateZ(haze.jolt);
    const shake = impacts.shake();
    camera.position.set(cameraAt.x + shake.x, cameraAt.y + shake.y, cameraAt.z);
  };
  show();

  // ---- loop ----
  /** Dev only: the debug hook stopped the game clock (no card; the view still renders). */
  let frozen = false;
  const stopLoop = startFrameLoop((dt) => {
    if (!frozen && !paused) advance(dt);
    const { clientWidth: w, clientHeight: h } = host;
    searchlights.project(camera, w, h);
    bubbles.project(camera, w, h);
    hud.project(camera, w, h);
    // The pen redraws on the game clock: the lines hold still paused and through a hit-stop.
    ink.render(scene, camera, reducedMotion ? 0 : Math.floor(clock * FLIGHT_INK.boil) % BOIL_DRAWINGS);
  });

  // Dev only: `window.__flightDebug` for agents and Playwright (read, freeze and step).
  const uninstallDebugHook = import.meta.env.DEV
    ? installFlightDebugHook(window as unknown as Record<string, unknown>, {
        plan: FLIGHT_HOME,
        flight: () => flight,
        paused: () => paused,
        roll: () => haze.jolt,
        side: () => side,
        back: () => back,
        setFrozen(next) {
          frozen = next;
        },
        advance,
        stage(next) {
          flight = next;
          show();
        }
      })
    : undefined;

  return {
    resume() {
      setPaused(false);
    },
    retry(gentle) {
      if (flight.phase !== 'downed') return;
      flight = tryAgain(flight, FLIGHT_HOME, gentle ?? flight.gentle);
      holding = 0;
      impacts.clear();
      show();
    },
    nextStage() {
      if (flight.phase !== 'results') return;
      flight = nextStage(flight, FLIGHT_HOME);
      holding = 0;
      impacts.clear();
      show();
    },
    dispose() {
      uninstallDebugHook?.();
      stopLoop();
      clearTimeout(storyBeat);
      resizeObserver.disconnect();
      input.dispose();
      audio.dispose();
      haze.dispose();
      searchlights.dispose();
      powerUps.dispose();
      weapons.dispose();
      bubbles.dispose();
      hud.dispose();
      ink.dispose();
      disposeAll(scene);
      gl.unmount();
    }
  };
}
