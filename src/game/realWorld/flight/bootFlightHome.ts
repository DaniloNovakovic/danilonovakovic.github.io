import {
  Color,
  DirectionalLight,
  Group,
  HemisphereLight,
  PerspectiveCamera,
  Scene,
  type BufferAttribute,
  type Mesh,
  type Object3D
} from 'three';
import {
  droneAt,
  FLIGHT_HOME,
  SHIP_SKIPPED,
  startFlight,
  stepFlight,
  tryAgain,
  type Flight,
  type FlightEvent,
  type ShipOutcome,
  type Vec
} from '@/game/core/realWorld/flight';
import { startFrameLoop } from '../frameLoop';
import { createHitHaze } from '../hitHaze';
import { createInkPass } from '../inkPass';
import { createRealWorldAudio } from '../realWorldAudio';
import { makeToon, NIGHT_LAB } from '../toon';
import { mountWebGLCanvas } from '../webglCanvas';
import { installFlightDebugHook } from './flightDebugHook';
import { createFlightInput } from './flightInput';
import {
  boltMesh,
  danilosShip,
  disposeAll,
  droneScrap,
  FLIGHT_COLOURS,
  shotMesh,
  starField,
  STARS,
  sweepDrone
} from './flightMeshes';
import { createFlightSounds } from './flightSounds';

export interface FlightCallbacks {
  /** The flight paused itself (`Esc`, focus lost, tab hidden) or resumed. */
  onPausedChange(paused: boolean): void;
  /** Bolts downed Danilo: everything holds still until `retry()`. */
  onDowned(): void;
  /** The wave is cleared: the end of this stretch for now, behind the story stop's card. */
  onCleared(): void;
}

export interface FlightHandle {
  /** Call from a click: unpauses. */
  resume(): void;
  /** Call from a click once downed: the wave again from its start. */
  retry(): void;
  /** Frees the WebGL context and every listener. */
  dispose(): void;
}

export interface FlightOptions {
  /** What the ship handed over at the pilot seat; a dev start skips the ship. */
  outcome?: ShipOutcome;
}

const PLAN = FLIGHT_HOME;
const { field } = PLAN;
/** Tilted top-down: about 60° down, from a little behind the ship. */
const TILT = (60 * Math.PI) / 180;
/** The camera looks at this far up the field. */
const LOOK_AT_Y = field.depth * 0.42;
/** Room left round the field on screen, in metres. */
const MARGIN = 0.8;
/** After the wave clears, a beat to see the last drone go before the card. */
const STORY_BEAT_MS = 1500;
/** How long a popped drone's scrap flies before it's gone. */
const SCRAP_SECONDS = 1.1;
const GRAVITY = 9;
/** Drones fly a little above the ship's plane; their rotors spin this fast (radians a second). */
const DRONE_HEIGHT = 0.4;
const ROTOR_SPIN = 30;
/** Banking into a turn, at most this much (radians), for this much sideways speed (m/s). */
const BANK = { max: 0.5, perSpeed: 0.06 };
/** Stars stream past this fast; slower under reduced motion. */
const STAR_SPEED = { normal: 14, reduced: 4 };
/** Most shots and bolts on the field at once: one mesh each, reused. */
const POOL = { shots: 12, bolts: 40 };

/** The field's flat ground to the world: `x` across, up the field is -z. */
const toWorld = (object: Object3D, x: number, y: number, height = 0) => object.position.set(x, height, -y);
/** Show `object` at `at` on the field, `height` above it; hidden where there's nowhere (null). */
function showAt(object: Object3D, at: Vec | null, height: number) {
  object.visible = !!at;
  if (at) toWorld(object, at.x, at.y, height);
}

/** A popped drone's scrap, `since` seconds after: each chunk flung out its own way, falling and tumbling. */
function flyApart(chunks: readonly Mesh[], since: number) {
  for (const chunk of chunks) {
    const { velocity, spin } = chunk.userData;
    chunk.position.set(velocity.x * since, velocity.y * since - (GRAVITY / 2) * since * since, velocity.z * since);
    chunk.rotation.set(spin.x * since, spin.y * since, 0);
  }
}

/**
 * Flight Home (OB5, Act 5; ADR-0007's Act 5 amendment): the second stage of
 * the real-world takeover. Danilo flies the ship he took home through the
 * drone sweep, seen tilted top-down, the stars streaming below. Its rules are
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
  const scene = new Scene();
  scene.background = new Color(FLIGHT_COLOURS.space);
  const camera = new PerspectiveCamera(50, 1, 0.5, 200);
  const sky = new HemisphereLight(0xc8d4ff, 0x2a3566, 1.6);
  const sun = new DirectionalLight(0xffffff, 1.4);
  sun.position.set(-0.4, 1, 0.5);
  scene.add(sky, sun);

  const toon = makeToon();
  const ship = danilosShip(toon);
  const drones = Array.from({ length: PLAN.sweep.count }, (_, i) => ({
    ...sweepDrone(toon),
    scrap: droneScrap(toon, i + 1)
  }));
  const shots = Array.from({ length: POOL.shots }, shotMesh);
  const bolts = Array.from({ length: POOL.bolts }, boltMesh);
  const stars = starField();
  const things = new Group();
  things.add(ship, stars, ...shots, ...bolts);
  for (const drone of drones) things.add(drone.root, drone.scrap.root);
  scene.add(things);

  const ink = createInkPass(renderer, camera, NIGHT_LAB.ink);
  const haze = createHitHaze(host, reducedMotion);
  const audio = createRealWorldAudio();
  const sounds = createFlightSounds(audio);

  let flight: Flight = startFlight(options.outcome ?? SHIP_SKIPPED, PLAN);
  let paused = false;
  /** Downed or past the wave: holding still behind a card until a click. */
  let stopped: 'downed' | 'cleared' | null = null;
  let storyBeat: ReturnType<typeof setTimeout> | undefined;
  /** Metres on the field per CSS pixel, where the ship flies: a drag moves it as far as the thumb went. */
  let metresPerPixel = 0.05;

  /** Fit the whole field on screen, in portrait or landscape, tilted down from behind the ship. */
  const resize = () => {
    const { clientWidth: w, clientHeight: h } = host;
    if (!w || !h) return;
    renderer.setSize(w, h, false);
    camera.aspect = w / h;
    const tanV = Math.tan((camera.fov * Math.PI) / 360);
    const tanH = tanV * camera.aspect;
    // The near edge is nearer the camera than where it looks, so it's the wider one on screen.
    const nearer = LOOK_AT_Y * Math.cos(TILT);
    const distance = Math.max(
      (field.width / 2 + MARGIN) / tanH + nearer,
      ((field.depth / 2) * Math.sin(TILT) + MARGIN) / tanV
    );
    camera.position.set(0, distance * Math.sin(TILT), -LOOK_AT_Y + distance * Math.cos(TILT));
    camera.lookAt(0, 0, -LOOK_AT_Y);
    camera.updateProjectionMatrix();
    // At the ship's band: about `nearer` closer than where the camera looks.
    metresPerPixel = (2 * (distance - nearer) * tanH) / w;
    ink.resize();
  };
  const resizeObserver = new ResizeObserver(resize);
  resizeObserver.observe(host);
  resize();

  const setPaused = (next: boolean) => {
    if (paused === next || stopped) return;
    paused = next;
    input.release();
    callbacks.onPausedChange(next);
  };
  const input = createFlightInput(host, {
    isBlocked: () => paused || !!stopped,
    pause: () => setPaused(true)
  });

  const react = (events: readonly FlightEvent[]) => {
    for (const event of events) {
      sounds.play(event);
      if (event.type === 'downed') {
        stopped = 'downed';
        input.release();
        callbacks.onDowned();
      } else if (event.type === 'cleared') {
        stopped = 'cleared';
        input.release();
        storyBeat = setTimeout(() => callbacks.onCleared(), STORY_BEAT_MS);
      }
    }
  };

  /** The game clock, in seconds: runs only while the flight does. */
  let clock = 0;
  let bank = 0;
  const advance = (dt: number) => {
    clock += dt;
    const before = flight.ship.x;
    const step = stepFlight(PLAN, flight, input.take(metresPerPixel), dt);
    flight = step.flight;
    react(step.events);
    const sideways = dt ? (flight.ship.x - before) / dt : 0;
    bank += (Math.max(-BANK.max, Math.min(BANK.max, -sideways * BANK.perSpeed)) - bank) * Math.min(1, dt * 10);
    scrollStars(dt);
    show();
  };

  const starPositions = stars.geometry.getAttribute('position') as BufferAttribute;
  const scrollStars = (dt: number) => {
    const speed = reducedMotion ? STAR_SPEED.reduced : STAR_SPEED.normal;
    const array = starPositions.array as Float32Array;
    const back = STARS.depth * 0.3;
    for (let i = 2; i < array.length; i += 3) {
      array[i] += speed * dt;
      if (array[i] > back) array[i] -= STARS.depth;
    }
    starPositions.needsUpdate = true;
  };

  const showPool = (pool: readonly Mesh[], points: readonly Vec[], height: number) =>
    pool.forEach((mesh, i) => showAt(mesh, points[i] ?? null, height));
  /** Drone `i` on its line while it flies (rotors spinning); popped, its scrap flying apart where it was hit. */
  const showDrone = ({ root, rotors, scrap }: (typeof drones)[number], i: number) => {
    const popped = flight.drones[i];
    const at = droneAt(PLAN.sweep, i, popped ?? flight.t);
    root.visible = false;
    scrap.root.visible = false;
    if (popped === null) {
      showAt(root, at, DRONE_HEIGHT);
      if (!reducedMotion) for (const rotor of rotors) rotor.rotation.y = clock * ROTOR_SPIN;
      return;
    }
    const since = flight.t - popped;
    if (since >= SCRAP_SECONDS) return;
    showAt(scrap.root, at, DRONE_HEIGHT);
    flyApart(scrap.chunks, since);
  };
  const show = () => {
    toWorld(ship, flight.ship.x, flight.ship.y, 0.3);
    ship.rotation.z = bank;
    drones.forEach(showDrone);
    showPool(shots, flight.shots, 0.3);
    showPool(bolts, flight.bolts, 0.4);
    haze.show(flight.hurt, clock);
    // A fresh hit jolts the view (never under reduced motion: the jolt is 0).
    camera.rotation.z = haze.jolt;
  };
  show();

  // ---- loop ----
  /** Dev only: the debug hook stopped the game clock (no card; the view still renders). */
  let frozen = false;
  const stopLoop = startFrameLoop((dt) => {
    if (!frozen && !paused) advance(dt);
    ink.render(scene, camera);
  });

  // Dev only: `window.__flightDebug` for agents and Playwright (read, freeze and step).
  const uninstallDebugHook = import.meta.env.DEV
    ? installFlightDebugHook(window as unknown as Record<string, unknown>, {
        plan: PLAN,
        flight: () => flight,
        paused: () => paused,
        roll: () => camera.rotation.z,
        setFrozen(next) {
          frozen = next;
        },
        advance
      })
    : undefined;

  return {
    resume() {
      setPaused(false);
    },
    retry() {
      if (stopped !== 'downed') return;
      flight = tryAgain(flight, PLAN);
      stopped = null;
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
      ink.dispose();
      disposeAll(scene);
      gl.unmount();
    }
  };
}
