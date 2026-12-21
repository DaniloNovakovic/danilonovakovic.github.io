import {
  BufferAttribute,
  BufferGeometry,
  Color,
  DoubleSide,
  Group,
  Line,
  LineBasicMaterial,
  Mesh,
  MeshBasicMaterial,
  RingGeometry,
  Vector3,
  type Camera,
  type Object3D
} from 'three';
import {
  BLASTER,
  callFor,
  clarity,
  floorRoom,
  GLIMPSE,
  inSeat,
  isDozing,
  isFighting,
  SIGHT,
  sightFan,
  sightOf,
  sightRange,
  visibilityAt,
  visibilityOf,
  SUSPICIOUS,
  shotsFired,
  type Guard,
  type GuardState,
  type Seen,
  type Escape,
  type EscapePlan,
  type Floor,
  type GuardKind,
  type Glimpse,
  type Noise,
  type RealWorldRoom
} from '@/game/core/realWorld';
import { shadeAlien, type AlienShade } from './alienShade';
import type { BuiltRoom } from './buildRoom';
import { SEAT_HEIGHT } from './bridgeProps';
import { insectOfficer, insectResearcher, type Alien, type AlienPose } from './insectAlien';
import { droneBody, type DroneBody } from './storeProps';
import { CONE_ALERT_OPACITY, CONE_OPACITY, CONE_TINT } from './sightCone';
import { NIGHT_LAB } from './toon';

/** The model's front is +z; a yaw of 0 faces -z. */
const turnFor = (yaw: number) => yaw + Math.PI;
/** Walk-cycle radians per world unit walked. */
const STRIDE_PER_UNIT = 5.5;
/**
 * Each state's colour, on the cone, the "?" and its meter (#267): calm pink
 * (like the aliens, so a cone never reads as a pool of light), yellow when
 * something's up (stopped to stare, walking over to look), orange searching
 * for you, red once it has you. Hunting on the alarm, an orange "!"; in
 * combat, a red one. Walking back to its round, a pink "?". Running to an
 * alarm panel, a red "!"; found a body, an orange "!" (#187). Dozing at its
 * post (#209), a calm "z" and no cone: it sees nothing.
 */
export const STAGE: Readonly<Record<GuardState, { colour: number; css: string; mark: '?' | '!' | 'z' }>> = {
  patrol: { colour: NIGHT_LAB.brain, css: '#ff9fbf', mark: '?' },
  dozing: { colour: NIGHT_LAB.brain, css: '#ff9fbf', mark: 'z' },
  investigating: { colour: NIGHT_LAB.strip, css: '#ffd36e', mark: '?' },
  suspicious: { colour: NIGHT_LAB.strip, css: '#ffd36e', mark: '?' },
  searching: { colour: 0xff8a3d, css: '#ff8a3d', mark: '?' },
  hunting: { colour: 0xff8a3d, css: '#ff8a3d', mark: '!' },
  // Found Danilo on the alarm (#269), turning on him: next it draws.
  combat: { colour: NIGHT_LAB.alert, css: '#ff5b4a', mark: '!' },
  // On the alarm (#269): an officer holding its post, watching the way in; a researcher running for the
  // break room, a yellow "!" like fleeing; one pointing Danilo out, calling it in, red.
  holding: { colour: 0xff8a3d, css: '#ff8a3d', mark: '!' },
  sheltering: { colour: NIGHT_LAB.strip, css: '#ffd36e', mark: '!' },
  pointing: { colour: NIGHT_LAB.alert, css: '#ff5b4a', mark: '!' },
  returning: { colour: NIGHT_LAB.brain, css: '#ff9fbf', mark: '?' },
  caught: { colour: NIGHT_LAB.alert, css: '#ff5b4a', mark: '!' },
  // Armed (#186): the alert-red tell, then firing.
  drawing: { colour: NIGHT_LAB.alert, css: '#ff5b4a', mark: '!' },
  firing: { colour: NIGHT_LAB.alert, css: '#ff5b4a', mark: '!' },
  // Saw Danilo shoot (#187): off to raise the alarm; found a stunned one: over to shake it awake.
  raising: { colour: NIGHT_LAB.alert, css: '#ff5b4a', mark: '!' },
  reviving: { colour: 0xff8a3d, css: '#ff8a3d', mark: '!' },
  // A hull breach (#189): fleeing for the pods, a yellow "!" of panic, minding nobody.
  fleeing: { colour: NIGHT_LAB.strip, css: '#ffd36e', mark: '!' },
  // Never shown: a stunned alien has no cone or marker, and one gone in a pod isn't there.
  stunned: { colour: NIGHT_LAB.brain, css: '#ff9fbf', mark: '?' },
  gone: { colour: NIGHT_LAB.brain, css: '#ff9fbf', mark: '?' }
};
/** The meter's colour by how full it is: pink, yellow past a third, orange past searching. */
export const meterStage = (alert: number): GuardState =>
  alert >= SUSPICIOUS.sure ? 'searching' : alert >= SUSPICIOUS.meter ? 'suspicious' : 'patrol';
/** Off its round, or its meter filling: its marker shows. */
const alerted = (guard: Guard) => guard.alert > 0.02 || guard.state !== 'patrol';
/** Back on its round after a search, still wary (#267): a faint "?". */
const stillWary = (guard: Guard) => guard.wary > 0 && !alerted(guard);
/** At the body it found, shaking it awake: there, not still walking over. */
const kneeling = ({ task }: Guard) => task?.kind === 'revive' && task.way.length === 0;
/** How much it twitches: calm on its round, still while it dozes or aims at Danilo, jittery otherwise. */
const twitchFor = (guard: Guard) => (guard.state === 'patrol' ? 0.2 : isFighting(guard) || isDozing(guard) ? 0 : 1);
/** The cone's length eases to the range it sees you at, so it doesn't jump at a pool's edge. */
export const CONE_EASE = 6;
/** A call out loud (#267) stays up this long over its marker. */
const CALL_SECONDS = 1.8;
/** Where an alien's head is, for its marker. */
const HEAD_HEIGHT = 2.5;
/** A noise's ring spreads out to how far it carries, then fades. */
const NOISE_SECONDS = 0.9;
const NOISE_HOLD_SECONDS = 0.6;
/**
 * Stunned (#185): it seizes up with a buzz, spins, and flops over on its back.
 * Under reduced motion it's just down, the buzz showing still.
 */
const FLOP = { seize: 0.35, spin: 0.6, fall: 0.35, turns: Math.PI * 2.4, lie: 0.18 } as const;
const FLOP_END = FLOP.seize + FLOP.spin + FLOP.fall;
/** How long the buzz crackles round it: stunned, and on a hit that doesn't stun it (an officer's first). */
const BUZZ_STUN = FLOP.seize + FLOP.spin;
const BUZZ_HIT = 0.3;
/** Points along the buzz's zig-zag, up its body. */
const BUZZ_POINTS = 12;
/** An alien's stun bolt at Danilo: a streak this long-lived, ending at his chest. */
const BOLT_SECONDS = 0.15;
const DANILO_CHEST = 1.2;
/**
 * Kneeling by a body to shake it awake (#187): it sinks this far and leans in,
 * rocking it (no rocking under reduced motion).
 */
const KNEEL = { drop: 0.55, lean: 0.35, rock: 0.08, rockRate: 9 } as const;
/**
 * Where an alien's body goes for how it holds itself at (x, z): sitting,
 * down on the cushion and forward on it (the gaster clear of the seat's
 * back); panicking, wobbling side to side as it scurries (seconds 0: still).
 */
function bodyAt(x: number, z: number, yaw: number, how: AlienPose, seconds: number) {
  const sitting = how === 'seated' || how === 'slumped';
  const forward = sitting ? SEAT_FORWARD : 0;
  const roll = how === 'panic' ? Math.sin(seconds * PANIC_WOBBLE.rate) * PANIC_WOBBLE.size : 0;
  return { x: x - Math.sin(yaw) * forward, y: sitting ? SEAT_DROP : 0, z: z - Math.cos(yaw) * forward, roll };
}

/** In the pilot seat, the body sits this far down: its hips on the cushion. */
const SEAT_DROP = SEAT_HEIGHT + 0.07 - 1.12;
const SEAT_FORWARD = 0.25;
/** Fleeing, it wobbles side to side as it scurries. */
const PANIC_WOBBLE = { rate: 12, size: 0.12 } as const;
/** Drawing on Danilo, its "!" blinks this many times a second (steady under reduced motion). */
const TELL_BLINK = 6;
const TELL_SCALE = '1.6';

interface GuardView {
  /** The floor it was last drawn on: an officer answering an alarm rides the lift (#269). */
  floor: Floor;
  kind: GuardKind;
  alien: Alien;
  /** How it's drawn for Danilo: faded into the dark when he can't make it out (#266). */
  shade: AlienShade;
  cone: Group;
  /** How far it would make you out where you stand: what you see is what catches you. */
  seesFan: Mesh;
  fan: MeshBasicMaterial;
  marker: HTMLDivElement;
  fill: HTMLDivElement;
  /** What it calls out on a change of state (#267), over its marker for a moment. */
  call: HTMLDivElement;
  /** Its state as last shown, and seconds its call has left. */
  shownState: GuardState;
  callLeft: number;
  stride: number;
  last: { x: number; z: number } | null;
  /** How far it sees you where you stand now, eased. */
  sees: number;
  /** Hits taken, as last shown: one more and it buzzes. */
  hits: number;
  /** Seconds of buzz left; and seconds since it was stunned (-1: it isn't). */
  buzzing: number;
  down: number;
  buzz: Line;
  /** Shots fired at Danilo, as last shown; and seconds of its bolt left. */
  shots: number;
  boltLeft: number;
  bolt: Line;
}

/** An alien's bolt: a straight streak from its chest, reshaped to Danilo each shot. */
function boltLine(material: LineBasicMaterial) {
  const geometry = new BufferGeometry();
  geometry.setAttribute('position', new BufferAttribute(new Float32Array(6), 3));
  const line = new Line(geometry, material);
  line.userData.noInk = true;
  line.frustumCulled = false;
  line.visible = false;
  return line;
}

/** The buzz: a crackling zig-zag up an alien's body, the blaster's colour. */
function buzzLine(material: LineBasicMaterial) {
  const geometry = new BufferGeometry();
  geometry.setAttribute('position', new BufferAttribute(new Float32Array(BUZZ_POINTS * 3), 3));
  const line = new Line(geometry, material);
  line.userData.noInk = true;
  line.frustumCulled = false;
  line.visible = false;
  crackle(line, 0);
  return line;
}

/** Shape the buzz's zig-zag for the moment `seconds` (a fixed shape at 0). */
function crackle(line: Line, seconds: number) {
  const position = line.geometry.getAttribute('position') as BufferAttribute;
  for (let i = 0; i < BUZZ_POINTS; i++) {
    const side = i % 2 ? 1 : -1;
    const jitter = Math.sin(seconds * 47 + i * 7.3);
    position.setXYZ(
      i,
      side * (0.22 + 0.12 * jitter),
      0.3 + (i / (BUZZ_POINTS - 1)) * 1.8,
      0.15 * Math.sin(seconds * 31 + i * 3.1)
    );
  }
  position.needsUpdate = true;
}

/** Rays across a sight cone: enough that it hugs a doorway's edge. */
export const CONE_RAYS = 28;

/** A flat fan on the floor, its middle at the origin, its rim reshaped each frame by `shapeFan`. */
function fanMesh(material: MeshBasicMaterial, y: number) {
  const geometry = new BufferGeometry();
  geometry.setAttribute('position', new BufferAttribute(new Float32Array((CONE_RAYS + 2) * 3), 3));
  const index: number[] = [];
  for (let i = 1; i <= CONE_RAYS; i++) index.push(0, i, i + 1);
  geometry.setIndex(index);
  const fan = new Mesh(geometry, material);
  fan.position.y = y;
  fan.frustumCulled = false;
  fan.userData.noInk = true;
  return fan;
}

/** Each of the fan's rays out to `reach` (as far as it's clear), but no further than `cap`. */
export function shapeFan(fan: Mesh, halfAngle: number, reach: readonly number[], cap: number) {
  const position = fan.geometry.getAttribute('position') as BufferAttribute;
  for (let i = 0; i <= CONE_RAYS; i++) {
    const turn = -halfAngle + (2 * halfAngle * i) / CONE_RAYS;
    const length = Math.min(reach[i], cap);
    position.setXYZ(i + 1, -Math.sin(turn) * length, 0, -Math.cos(turn) * length);
  }
  position.needsUpdate = true;
}

/**
 * A flat fan on the floor in front of an alien: how far and how wide it would
 * make you out where you stand now (long in the light, a few steps in the
 * dark), stopping at walls, shut doors and anything tall. Only what catches
 * you: stand outside it and you're not seen.
 */
export function sightCone() {
  const fan = new MeshBasicMaterial({
    color: STAGE.patrol.colour,
    transparent: true,
    opacity: CONE_OPACITY,
    depthWrite: false,
    side: DoubleSide
  });
  const sees = fanMesh(fan, 0.03);
  const cone = new Group();
  cone.add(sees);
  return { cone, sees, fan };
}

/**
 * A "?" over its head, on screen, with a meter under it: yellow while it makes
 * up its mind, orange once it's gone to look for you, "!" when it has you.
 */
export function alertMarker(overlay: HTMLElement) {
  const marker = document.createElement('div');
  marker.setAttribute('aria-hidden', 'true');
  marker.className =
    'pointer-events-none absolute -translate-x-1/2 -translate-y-full flex-col items-center font-mono text-2xl font-bold leading-none text-[#ffd36e] [text-shadow:0_0_3px_#000,0_1px_2px_#000]';
  const bar = document.createElement('div');
  bar.className = 'relative mt-1 h-1.5 w-10 overflow-hidden rounded-full border border-[#0b0e1c] bg-white/30';
  const fill = document.createElement('div');
  fill.className = 'h-full origin-left';
  // A notch where it stops staring and goes to look.
  const notch = document.createElement('div');
  notch.className = 'absolute inset-y-0 w-px bg-[#0b0e1c]';
  notch.style.left = `${SUSPICIOUS.sure * 100}%`;
  bar.append(fill, notch);
  marker.style.display = 'none';
  marker.append(document.createTextNode('?'), bar);
  overlay.append(marker);
  return { marker, fill };
}

/** The alert marker, and over it the line it calls out on a change of state (#267). */
function guardMarker(overlay: HTMLElement) {
  const { marker, fill } = alertMarker(overlay);
  const call = document.createElement('div');
  call.className =
    'absolute bottom-full left-1/2 mb-1 -translate-x-1/2 whitespace-nowrap rounded bg-[#0b0e1c]/70 px-1.5 py-0.5 font-sans text-xs font-semibold [text-shadow:none]';
  call.style.display = 'none';
  marker.append(call);
  return { marker, fill, call };
}

const SVG = 'http://www.w3.org/2000/svg';

/** Fully hidden at or under this exposure (in the dark), not at all from `SHADE_FROM` up. */
const SHADE_FULL = 0;
const SHADE_FROM = 0.2;

/**
 * Hidden in the dark, your view says so too: the edges close in and the
 * colour drains, like eyes in the dark. It fades, it doesn't move.
 */
function hiddenShade(overlay: HTMLElement) {
  const shade = document.createElement('div');
  shade.setAttribute('aria-hidden', 'true');
  shade.className = 'pointer-events-none absolute inset-0 opacity-0 transition-opacity duration-500';
  shade.style.background = 'radial-gradient(ellipse at center, transparent 40%, rgba(5,7,18,0.7) 100%)';
  shade.style.backdropFilter = 'saturate(0.45)';
  shade.style.setProperty('-webkit-backdrop-filter', 'saturate(0.45)');
  // Under the markers and the eye, over the view.
  overlay.prepend(shade);
  return shade;
}

/** The almond of an eye `open` (0..1) wide, in a 48 × 28 box. */
const eyeShape = (open: number) => {
  // Shut, both lids curve down together, like a closed eye drawn.
  const upper = 14 + 8 - open * 21;
  const lower = 14 + 8 + open * 5;
  return `M3 14 Q24 ${upper} 45 14 Q24 ${lower} 3 14 Z`;
};

/**
 * The light gem, as an eye: how visible you are where you stand (the core's
 * `visibilityOf`, #266, #291: less crouched, #304), so the dark is something you can read on a phone. Shut
 * and navy in the dark, where the aliens make you out only up close (and the
 * view shaded round its edges); wide open, warm yellow and glowing in the light.
 */
function lightGem(overlay: HTMLElement) {
  const gem = document.createElementNS(SVG, 'svg');
  gem.setAttribute('viewBox', '0 0 48 28');
  gem.setAttribute('aria-hidden', 'true');
  gem.setAttribute(
    'class',
    'pointer-events-none absolute left-1/2 bottom-[max(1rem,env(safe-area-inset-bottom))] hidden h-10 w-[4.5rem] -translate-x-1/2 overflow-visible'
  );
  const clip = document.createElementNS(SVG, 'clipPath');
  clip.id = `light-eye-${Math.random().toString(36).slice(2)}`;
  const clipShape = document.createElementNS(SVG, 'path');
  clip.append(clipShape);
  const white = document.createElementNS(SVG, 'path');
  const iris = document.createElementNS(SVG, 'circle');
  iris.setAttribute('cx', '24');
  iris.setAttribute('cy', '14');
  iris.setAttribute('r', '7');
  const pupil = document.createElementNS(SVG, 'circle');
  pupil.setAttribute('cx', '24');
  pupil.setAttribute('cy', '14');
  pupil.setAttribute('fill', '#0b0e1c');
  const pupils = document.createElementNS(SVG, 'g');
  pupils.setAttribute('clip-path', `url(#${clip.id})`);
  pupils.append(iris, pupil);
  const outline = document.createElementNS(SVG, 'path');
  outline.setAttribute('fill', 'none');
  outline.setAttribute('stroke', '#0b0e1c');
  outline.setAttribute('stroke-width', '2.5');
  outline.setAttribute('stroke-linejoin', 'round');
  // Lashes under the lid: shut, it reads as an eye closed, not a slit.
  const lashes = document.createElementNS(SVG, 'path');
  lashes.setAttribute('d', 'M12 18 L10 23 M19 20 L18 26 M29 20 L30 26 M36 18 L38 23');
  lashes.setAttribute('stroke', '#0b0e1c');
  lashes.setAttribute('stroke-width', '2.5');
  lashes.setAttribute('stroke-linecap', 'round');
  gem.append(clip, white, pupils, outline, lashes);
  overlay.append(gem);
  const shade = hiddenShade(overlay);
  const dark = new Color(0x1d2340);
  const lit = new Color(NIGHT_LAB.strip);
  const colour = new Color();
  let shown = -1;
  return {
    gem,
    shade,
    show(exposed: number | null) {
      gem.classList.toggle('hidden', exposed === null);
      if (exposed === null) {
        shade.style.opacity = '0';
        return;
      }
      // Steps of a few percent: no need to redraw every frame.
      const step = Math.round(exposed * 40) / 40;
      if (step === shown) return;
      shown = step;
      const open = step;
      const shape = eyeShape(open);
      for (const path of [clipShape, white, outline]) path.setAttribute('d', shape);
      colour.copy(dark).lerp(lit, step);
      white.setAttribute('fill', `#${colour.getHexString()}`);
      iris.setAttribute('fill', step > 0.5 ? '#ff9fbf' : '#5468a8');
      pupil.setAttribute('r', String(2 + open * 2.5));
      lashes.setAttribute('opacity', String(Math.max(0, 1 - open * 4)));
      const hidden = Math.min(1, Math.max(0, (SHADE_FROM - step) / (SHADE_FROM - SHADE_FULL)));
      shade.style.opacity = hidden.toFixed(2);
      gem.style.filter = `drop-shadow(0 0 ${Math.round(step * 8)}px rgba(255,211,110,${(step * 0.8).toFixed(2)})) drop-shadow(0 0 1.5px rgba(255,255,255,.9))`;
    }
  };
}

/** Drawn as Danilo makes it out from `player`: the same rule as its look at him, the other way round (#266). */
function shadeAsSeen(view: GuardView, guard: Guard, room: RealWorldRoom, player: { x: number; z: number }) {
  const { x, z } = guard.patrol;
  const visible = visibilityAt(room, x, z);
  view.shade.show(clarity('danilo', visible, Math.hypot(x - player.x, z - player.z)), visible);
}

export interface DeckActors {
  /**
   * Danilo is still up in the lab's duct: the researcher walks its glimpse,
   * along the corridor under the bolted grate, and nobody looks for him.
   */
  showGlimpse(glimpse: Glimpse, seconds: number): void;
  /**
   * Danilo is on `floor` at `player` (that floor's coordinates): everyone as the
   * escape has them, each on its own floor (an officer can come up by the lift, #269).
   * Upstairs, only the aliens up there are looked at; the deck's are left as they were.
   */
  show(escape: Escape, player: Seen, seconds: number, dt: number, floor?: Floor): void;
  /** Dev only: draw each watching alien's pink sight cone, for tuning (#270); off in play. */
  setCones(on: boolean): void;
  /** Put the markers over the aliens' heads, on screen. Call after the camera has moved. */
  project(camera: Camera, width: number, height: number): void;
  wakeDrone(dock: number): void;
  /** A cleaning drone's body, by its dock: the second goes upstairs on its errand (#232), drawn there. */
  droneBody(dock: number): DroneBody | undefined;
  /** Something clattered down: a ring on the floor out to how far it carries. */
  showNoise(noise: Noise): void;
  dispose(): void;
}

/** Whether `object` and every group it's in is shown: one in a room that's hidden (Danilo upstairs, #233) isn't. */
function isShown(object: Object3D): boolean {
  for (let at: Object3D | null = object; at; at = at.parent) if (!at.visible) return false;
  return true;
}

/**
 * A noise, drawn: a ring on the floor spreading out to the noise's reach, so
 * you see who's inside it. Under reduced motion it doesn't spread, it shows
 * at full size and fades.
 */
function noiseRings(rootAt: (x: number, z: number) => Group, reducedMotion: boolean) {
  const geometry = new RingGeometry(0.94, 1, 48);
  const rings: Array<{ mesh: Mesh; material: MeshBasicMaterial; age: number; reach: number }> = [];
  return {
    add(noise: Noise) {
      const material = new MeshBasicMaterial({ color: NIGHT_LAB.paper, transparent: true, depthWrite: false });
      const mesh = new Mesh(geometry, material);
      mesh.rotation.x = -Math.PI / 2;
      mesh.position.set(noise.x, 0.05, noise.z);
      mesh.userData.noInk = true;
      rootAt(noise.x, noise.z).add(mesh);
      rings.push({ mesh, material, age: 0, reach: noise.reach });
    },
    step(dt: number) {
      for (const ring of [...rings]) {
        ring.age += dt;
        const spread = reducedMotion ? 1 : Math.min(1, ring.age / NOISE_SECONDS);
        ring.mesh.scale.setScalar(Math.max(0.2, ring.reach * (1 - (1 - spread) ** 2)));
        const fade = Math.max(0, ring.age - NOISE_SECONDS) / NOISE_HOLD_SECONDS;
        ring.material.opacity = 0.55 * (1 - Math.min(1, fade));
        if (fade < 1) continue;
        ring.mesh.removeFromParent();
        ring.material.dispose();
        rings.splice(rings.indexOf(ring), 1);
      }
    },
    dispose() {
      for (const ring of rings) ring.material.dispose();
      geometry.dispose();
    }
  };
}

/**
 * The ship deck's moving parts (#145): the researcher and the officer with
 * their alert markers (and, dev only, their sight cones: `setCones`), the cleaning drones, the light gem.
 * Rendered from the core's `Escape`; no rules here.
 */
export function createDeckActors(
  deck: BuiltRoom,
  plan: EscapePlan,
  overlay: HTMLElement,
  upper: BuiltRoom | null = null
): DeckActors {
  const { kit } = deck;
  const buzzMaterial = new LineBasicMaterial({ color: NIGHT_LAB.fluid });
  const boltMaterial = new LineBasicMaterial({ color: NIGHT_LAB.alert });
  const guards: GuardView[] = plan.guards.map(({ kind, route: { posts } }) => {
    const alien = kind === 'officer' ? insectOfficer(kit) : insectResearcher(kit);
    // Yaw first, then any tip over in its own frame: so it falls on its back whichever way it faced.
    alien.root.rotation.order = 'YXZ';
    const buzz = buzzLine(buzzMaterial);
    alien.root.add(buzz);
    const { cone, sees, fan } = sightCone();
    cone.visible = false;
    const bolt = boltLine(boltMaterial);
    deck.rootAt(posts[0].x, posts[0].z).add(alien.root, cone, bolt);
    return {
      floor: 'deck' as Floor,
      kind,
      alien,
      shade: shadeAlien(alien.root),
      cone,
      seesFan: sees,
      fan,
      ...guardMarker(overlay),
      shownState: 'patrol',
      callLeft: 0,
      stride: 0,
      last: null,
      sees: SIGHT[kind].darkSight,
      hits: 0,
      buzzing: 0,
      down: -1,
      buzz,
      shots: 0,
      boltLeft: 0,
      bolt
    };
  });
  const drones: DroneBody[] = plan.drones.docks.map((dock, i) => {
    const drone = droneBody(kit, i);
    drone.root.position.set(dock.x, 0, dock.z);
    drone.root.rotation.y = turnFor(0);
    deck.root.add(drone.root);
    return drone;
  });
  const gem = lightGem(overlay);
  const rings = noiseRings(deck.rootAt, kit.reducedMotion);
  const heads = guards.map(() => new Vector3());
  const tint = new Color();
  let cones = false;
  /**
   * A watching alien's pink cone (dev only, #270): how far it would make Danilo
   * out where he stands, as `visible` as he is there, the colour of its state.
   */
  const showCone = (
    view: GuardView,
    guard: Guard,
    escape: Escape,
    room: RealWorldRoom,
    player: { x: number; z: number },
    visible: number,
    dt: number
  ) => {
    view.cone.visible = cones;
    if (!cones) return;
    const { x, z, yaw } = guard.patrol;
    const sight = sightOf(escape);
    const sees = sightRange(view.kind, visible, sight);
    view.sees += (sees - view.sees) * Math.min(1, dt * CONE_EASE);
    view.cone.position.set(x, 0, z);
    view.cone.rotation.y = yaw;
    // Only Danilo opens a sliding door for the cone, as for the look itself: it never shows sight you're safe from.
    const clear = sightFan(room, escape.doorOpen, view.kind, guard.patrol, [player], CONE_RAYS, sight);
    shapeFan(view.seesFan, SIGHT[view.kind].halfAngle, clear, view.sees);
    tint.setHex(STAGE[guard.state].colour);
    view.fan.color.lerp(tint, Math.min(1, dt * CONE_TINT));
    view.fan.opacity = CONE_OPACITY + guard.alert * CONE_ALERT_OPACITY;
  };

  /** Into whichever part of the deck (x, z) is in, or the research floor, to show and hide with it. */
  const moveIn = (view: GuardView, x: number, z: number) => {
    const home = view.floor === 'upper' && upper ? upper.root : deck.rootAt(x, z);
    if (view.alien.root.parent !== home) home.add(view.alien.root, view.cone, view.bolt);
  };

  /**
   * Stand an alien at (x, z) facing `yaw`, walking if it moved; or sit it (in
   * the pilot seat), or set it scurrying in a panic. Moved into whichever part
   * of the deck it's in, to show and hide with it.
   */
  const place = (
    view: GuardView,
    x: number,
    z: number,
    yaw: number,
    twitch: number,
    seconds: number,
    how: AlienPose = 'standing'
  ) => {
    const moved = view.last ? Math.hypot(x - view.last.x, z - view.last.z) : 0;
    view.last = { x, z };
    view.stride = moved > 1e-4 ? view.stride + moved * STRIDE_PER_UNIT : 0;
    moveIn(view, x, z);
    const still = kit.reducedMotion;
    const body = bodyAt(x, z, yaw, how, still ? 0 : seconds);
    view.alien.root.position.set(body.x, body.y, body.z);
    view.alien.root.rotation.set(0, turnFor(yaw), body.roll);
    if (still) view.alien.pose(0, 0, 0, how === 'panic' ? 'standing' : how);
    else view.alien.pose(view.stride, twitch, seconds, how);
  };

  /**
   * Not on `floor`, where Danilo is (#269): left as it was, hidden with its own
   * floor; just ridden off this one in the lift, moved into its room on the other.
   */
  const offThisFloor = (view: GuardView, guard: Guard, floor: Floor, seconds: number) => {
    if (guard.floor === floor) {
      view.floor = floor;
      return false;
    }
    if (view.floor !== floor) return true;
    view.floor = guard.floor;
    place(view, guard.patrol.x, guard.patrol.z, guard.patrol.yaw, 0, seconds);
    view.cone.visible = false;
    view.marker.style.display = 'none';
    return true;
  };

  /** Stunned in the pilot seat: slumped forward in it, out of it, until it's tipped out onto the floor. */
  const slump = (view: GuardView, guard: Guard, seconds: number) => {
    // Already down: tipped out, it lies there rather than spinning down again.
    view.down = FLOP_END;
    view.cone.visible = false;
    view.marker.style.display = 'none';
    const { x, z, yaw } = guard.patrol;
    place(view, x, z, yaw, 0, seconds, 'slumped');
  };

  /** A hit buzzes it; a hit that stuns it starts the flop. */
  const buzz = (view: GuardView, guard: Guard, seconds: number, dt: number) => {
    if (guard.hits > view.hits) view.buzzing = guard.state === 'stunned' ? BUZZ_STUN : BUZZ_HIT;
    view.hits = guard.hits;
    view.buzzing = Math.max(0, view.buzzing - dt);
    view.buzz.visible = view.buzzing > 0;
    if (view.buzzing > 0 && !kit.reducedMotion) crackle(view.buzz, seconds);
  };

  /**
   * Its stun bolts at Danilo: a red streak from its chest to his, each time
   * `volley` (the rule that fires them) counts another shot.
   */
  const fireBolts = (view: GuardView, guard: Guard, player: { x: number; z: number }, dt: number) => {
    const shots = shotsFired(guard.fight);
    if (shots > view.shots) {
      view.boltLeft = BOLT_SECONDS;
      const position = view.bolt.geometry.getAttribute('position') as BufferAttribute;
      position.setXYZ(0, guard.patrol.x, BLASTER.chest, guard.patrol.z);
      position.setXYZ(1, player.x, DANILO_CHEST, player.z);
      position.needsUpdate = true;
    }
    view.shots = shots;
    view.boltLeft = Math.max(0, view.boltLeft - dt);
    view.bolt.visible = view.boltLeft > 0;
  };

  /** On a change of state, what it calls out (`callFor`, #267), shown over its marker for `CALL_SECONDS`. */
  const showCall = (view: GuardView, guard: Guard, dt: number) => {
    const said = callFor(view.shownState, guard);
    view.shownState = guard.state;
    if (said) {
      view.call.textContent = said;
      view.callLeft = CALL_SECONDS;
    }
    view.callLeft = Math.max(0, view.callLeft - dt);
    view.call.style.display = view.callLeft > 0 ? 'block' : 'none';
    return view.callLeft > 0;
  };

  /**
   * The "?" over its head and its meter, coloured by state: gone to look at a
   * noise, a "?" with nothing filled yet; drawing on Danilo (the tell), a big
   * blinking "!". Back on its round but still wary after a search (#267), a faint "?".
   */
  const showMarker = (view: GuardView, guard: Guard, seconds: number, dt: number) => {
    const stage = STAGE[guard.state];
    const calling = showCall(view, guard, dt);
    const wary = stillWary(guard);
    view.marker.style.display = wary || calling || alerted(guard) ? 'flex' : 'none';
    view.marker.firstChild!.textContent = stage.mark;
    view.marker.style.color = stage.css;
    const blink = guard.state === 'drawing' && !kit.reducedMotion && Math.sin(seconds * TELL_BLINK * 2 * Math.PI) < 0;
    view.marker.style.opacity = blink ? '0.35' : wary ? '0.45' : '1';
    // Drawing or firing, the "!" stands out bigger.
    view.marker.style.scale = isFighting(guard) ? TELL_SCALE : '1';
    view.fill.style.background = STAGE[meterStage(guard.alert)].css;
    view.fill.style.transform = `scaleX(${guard.alert})`;
  };

  /** Down on one knee by the body, leaning over it, rocking it. */
  const kneel = (view: GuardView, seconds: number) => {
    const root = view.alien.root;
    root.position.y = -KNEEL.drop;
    root.rotation.x = KNEEL.lean;
    if (!kit.reducedMotion) root.rotation.z = Math.sin(seconds * KNEEL.rockRate) * KNEEL.rock;
  };

  /** Up and about: standing, seated at the controls, or fleeing in a panic; kneeling by a body; jolted by a hit. */
  const poseUpright = (view: GuardView, guard: Guard, seated: boolean, seconds: number) => {
    view.down = -1;
    const { x, z, yaw } = guard.patrol;
    const fleeing = guard.state === 'fleeing';
    const how = fleeing ? 'panic' : seated ? 'seated' : 'standing';
    place(view, x, z, yaw, fleeing ? 1 : twitchFor(guard), seconds, how);
    if (kneeling(guard)) kneel(view, seconds);
    // Buzzing from a hit that didn't stun it: a jolt.
    if (view.buzzing > 0 && !kit.reducedMotion) view.alien.root.rotation.z = Math.sin(seconds * 70) * 0.06;
  };

  /** Stunned: seize up, spin, flop over on its back, and lie there. */
  const flop = (view: GuardView, guard: Guard, seconds: number, dt: number) => {
    view.down = view.down < 0 ? 0 : view.down + dt;
    view.cone.visible = false;
    view.marker.style.display = 'none';
    const { x, z, yaw } = guard.patrol;
    const root = view.alien.root;
    moveIn(view, x, z);
    if (kit.reducedMotion) {
      root.position.set(x, FLOP.lie, z);
      root.rotation.set(-Math.PI / 2, turnFor(yaw), 0);
      view.alien.pose(0, 0, 0);
      return;
    }
    const t = view.down;
    const seizing = t < FLOP.seize;
    const spin = Math.min(1, Math.max(0, (t - FLOP.seize) / FLOP.spin));
    const fall = Math.min(1, Math.max(0, (t - FLOP.seize - FLOP.spin) / FLOP.fall));
    root.position.set(x, FLOP.lie * fall, z);
    root.rotation.set(
      -(Math.PI / 2) * fall * fall,
      turnFor(yaw) + FLOP.turns * (1 - (1 - spin) ** 2),
      seizing ? Math.sin(seconds * 70) * 0.08 : 0
    );
    // Seized up: everything twitching; then still, once it's down.
    view.alien.pose(0, t < FLOP_END ? 3 : 0, t < FLOP_END ? seconds : 0);
  };

  return {
    showGlimpse(glimpse, seconds) {
      const [researcher, ...others] = guards;
      const [skylight] = plan.room.skylights ?? [{ x: 0, z: 0 }];
      // Under reduced motion it just stands under the grate, reading its clipboard.
      const along = kit.reducedMotion ? GLIMPSE.stop : glimpse.along;
      const standing = glimpse.phase === 'lingering';
      place(researcher, skylight.x + 0.5, skylight.z + along, Math.PI, standing ? 1 : 0.2, seconds);
      researcher.alien.root.visible = glimpse.phase !== 'offstage' || kit.reducedMotion;
      others.forEach((other, i) => {
        const post = plan.guards[i + 1].route.posts[0];
        place(other, post.x, post.z, post.look ?? 0, 0.2, seconds);
      });
      for (const view of guards) {
        view.cone.visible = false;
        view.marker.style.display = 'none';
        // Looked down on through the grate, lit by its skylight: drawn as built.
        view.shade.show(1, 1);
      }
      gem.show(null);
    },
    show(escape, player, seconds, dt, floor = 'deck') {
      // The floor as it stands: the service passage's door open once it's been hacked, for the cones as for the look;
      // the armoury's light on once its door is open; the emergency beacons on at alarm.
      const room = floorRoom(plan, escape, floor);
      // How visible Danilo is (crouched, less, #304): the cones and the eye read what the aliens do.
      const visible = visibilityOf(room, player);
      const sitter = inSeat(plan.bridge, escape.guards);
      escape.guards.forEach((guard, i) => {
        const view = guards[i];
        if (offThisFloor(view, guard, floor, seconds)) return;
        // Gone in its pod: nothing left of it here.
        view.alien.root.visible = guard.state !== 'gone';
        if (guard.state === 'gone') {
          view.cone.visible = false;
          view.marker.style.display = 'none';
          return;
        }
        buzz(view, guard, seconds, dt);
        fireBolts(view, guard, player, dt);
        shadeAsSeen(view, guard, room, player);
        if (guard.state === 'stunned')
          return sitter === i ? slump(view, guard, seconds) : flop(view, guard, seconds, dt);
        poseUpright(view, guard, sitter === i, seconds);
        // Dozing: it sees nothing, so it shows no cone.
        if (isDozing(guard)) {
          view.cone.visible = false;
          return showMarker(view, guard, seconds, dt);
        }
        // Dev only (#270): in play, its attention reads from the alien itself and its marker.
        showCone(view, guard, escape, room, player, visible, dt);
        showMarker(view, guard, seconds, dt);
      });
      if (floor !== 'deck') return;
      const drone = escape.drone;
      if (drone) {
        const body = drones[drone.dock];
        body.root.position.set(drone.patrol.x, 0, drone.patrol.z);
        body.root.rotation.y = turnFor(drone.patrol.yaw);
        body.pose(seconds, drone.patrol.moving);
      }
      if (escape.doorOpen) deck.serviceDoor?.setOpen(true);
      rings.step(dt);
      gem.show(visible);
    },
    project(camera, width, height) {
      guards.forEach((view, i) => {
        if (view.marker.style.display === 'none') return;
        const head = heads[i].set(view.alien.root.position.x, HEAD_HEIGHT, view.alien.root.position.z);
        deck.root.localToWorld(head);
        head.project(camera);
        // Upstairs, the deck's hidden: no marker shows through the floor.
        const onScreen = isShown(view.alien.root) && head.z < 1 && Math.abs(head.x) < 1.2 && Math.abs(head.y) < 1.2;
        view.marker.style.visibility = onScreen ? 'visible' : 'hidden';
        view.marker.style.left = `${((head.x + 1) / 2) * width}px`;
        view.marker.style.top = `${((1 - head.y) / 2) * height}px`;
      });
    },
    setCones(on) {
      cones = on;
    },
    wakeDrone(dock) {
      drones[dock]?.wake();
    },
    droneBody: (dock) => drones[dock],
    showNoise(noise) {
      rings.add(noise);
    },
    dispose() {
      rings.dispose();
      buzzMaterial.dispose();
      boltMaterial.dispose();
      for (const view of guards) view.buzz.geometry.dispose();
      for (const view of guards) view.bolt.geometry.dispose();
      for (const view of guards) view.marker.remove();
      for (const view of guards) view.shade.dispose();
      gem.gem.remove();
      gem.shade.remove();
    }
  };
}
