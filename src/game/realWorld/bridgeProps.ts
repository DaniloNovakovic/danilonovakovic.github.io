import {
  BoxGeometry,
  CanvasTexture,
  CapsuleGeometry,
  CircleGeometry,
  CylinderGeometry,
  DoubleSide,
  Group,
  MeshBasicMaterial,
  PlaneGeometry,
  SRGBColorSpace,
  TorusGeometry
} from 'three';
import { glass, mesh, noInk, type PropKit } from './labProps';
import { NIGHT_LAB, seededRandom } from './toon';

/**
 * The control room's pieces (#189): the pilot seat, the helm under the
 * window, the navigator's consoles, the escape pods' hatches, the window and
 * the stars past it. Every builder turns its front to +z, length along x,
 * standing on y = 0.
 */
const SEAT = 0x3a2f55;
const SEAT_DARK = 0x231c38;
const CONSOLE = 0x2e3a66;
const SCREEN_GLOW = 0x9fe8c8;
const HAZARD = 0xd9a63a;

/** How high the seat's cushion is: whoever sits in it sits here. */
export const SEAT_HEIGHT = 0.55;

/** The pilot seat: a low-backed chair on a swivel post, armrests with a stick on each. */
export function pilotSeat(kit: PropKit) {
  const group = new Group();
  const body = kit.toon(SEAT);
  const dark = kit.toon(SEAT_DARK);
  const steel = kit.toon(NIGHT_LAB.steel);
  group.add(mesh(new CylinderGeometry(0.4, 0.45, 0.06, 12), steel, 0, 0.03));
  group.add(mesh(new CylinderGeometry(0.07, 0.07, 0.42, 8), steel, 0, 0.27));
  group.add(mesh(new BoxGeometry(0.85, 0.12, 0.8), body, 0, SEAT_HEIGHT - 0.04));
  // The back, behind the cushion (-z), leaning back a little: low, so whoever's in it shows over it.
  const back = mesh(new BoxGeometry(0.85, 0.6, 0.12), body, 0, SEAT_HEIGHT + 0.32, -0.38);
  back.rotation.x = -0.12;
  group.add(back, mesh(new BoxGeometry(0.85, 0.06, 0.16), dark, 0, SEAT_HEIGHT + 0.64, -0.4));
  for (const side of [-1, 1]) {
    group.add(mesh(new BoxGeometry(0.1, 0.06, 0.6), dark, side * 0.47, SEAT_HEIGHT + 0.25, 0.02));
    group.add(mesh(new BoxGeometry(0.06, 0.25, 0.06), steel, side * 0.47, SEAT_HEIGHT + 0.12, 0.05));
    // A flight stick at the end of each arm, a red button on top.
    group.add(mesh(new CylinderGeometry(0.03, 0.035, 0.2, 6), dark, side * 0.47, SEAT_HEIGHT + 0.38, 0.24));
    group.add(
      mesh(
        new CylinderGeometry(0.03, 0.03, 0.03, 6),
        new MeshBasicMaterial({ color: NIGHT_LAB.alert }),
        side * 0.47,
        SEAT_HEIGHT + 0.49,
        0.24
      )
    );
  }
  return group;
}

/** A console's screen: lines of glowing readout, a little sweep. Our own, nothing to read. */
function readout(seed: number) {
  const canvas = document.createElement('canvas');
  canvas.width = 128;
  canvas.height = 64;
  const g = canvas.getContext('2d');
  if (g) {
    g.fillStyle = '#0d1430';
    g.fillRect(0, 0, 128, 64);
    const random = seededRandom(seed);
    g.fillStyle = '#9fe8c8';
    for (let y = 8; y < 60; y += 8) g.fillRect(8, y, 20 + random() * 70, 3);
    g.strokeStyle = '#ff9fbf';
    g.lineWidth = 2;
    g.beginPath();
    g.arc(104, 32, 16, 0, Math.PI * 2);
    g.moveTo(104, 32);
    g.lineTo(104 + 16 * Math.cos(seed), 32 + 16 * Math.sin(seed));
    g.stroke();
  }
  const texture = new CanvasTexture(canvas);
  texture.colorSpace = SRGBColorSpace;
  return texture;
}

/** A sloped console: a desk-high cabinet, its top tilted towards whoever stands at its front, a screen on it. */
export function slopedConsole(kit: PropKit, width: number, seed: number) {
  const group = new Group();
  group.add(mesh(new BoxGeometry(width, 0.85, 0.8), kit.toon(CONSOLE), 0, 0.425));
  const top = new Group();
  top.position.set(0, 0.95, 0);
  top.rotation.x = 0.45;
  top.add(mesh(new BoxGeometry(width, 0.08, 0.85), kit.toon(NIGHT_LAB.ceiling)));
  top.add(
    noInk(
      mesh(
        new PlaneGeometry(width * 0.55, 0.45),
        new MeshBasicMaterial({ map: readout(seed) }),
        -width * 0.15,
        0.045,
        0
      ).rotateX(-Math.PI / 2)
    )
  );
  // A row of chunky switches beside the screen.
  for (let i = 0; i < 4; i++) {
    const colour = i % 2 ? SCREEN_GLOW : HAZARD;
    top.add(
      mesh(
        new BoxGeometry(0.08, 0.05, 0.12),
        new MeshBasicMaterial({ color: colour }),
        width * 0.22 + i * 0.13,
        0.06,
        0.1
      )
    );
  }
  group.add(top);
  return group;
}

/** The helm, under the window: a long console, a wheel of a yoke in the middle. */
export function helm(kit: PropKit) {
  const group = slopedConsole(kit, 4, 3);
  group.add(mesh(new TorusGeometry(0.22, 0.03, 6, 16), kit.toon(NIGHT_LAB.steel), 0.9, 1.15, 0.35));
  return group;
}

/** The navigator's console, against the wall. */
export function navConsole(kit: PropKit, nth: number) {
  return slopedConsole(kit, 2.4, 7 + nth * 5);
}

export interface PodHatchView {
  root: Group;
  /** Launched: the hatch shuts, its lamp goes red, and it gives a jolt (none under reduced motion). */
  launch(): void;
  update(seconds: number, dt: number): void;
}

/** A launch's jolt: how long, and how far the hatch rattles. */
const JOLT = { seconds: 0.45, size: 0.05 };

/**
 * An escape pod's hatch, set into the wall (+z into the room): a round door
 * in a hazard-striped frame, a porthole onto the pod inside, a lamp over it,
 * green while the pod's there.
 */
export function podHatch(kit: PropKit): PodHatchView {
  const root = new Group();
  const frame = mesh(new TorusGeometry(0.95, 0.12, 8, 24), kit.toon(HAZARD), 0, 1.3, 0.02);
  root.add(frame);
  const door = new Group();
  door.position.set(0, 1.3, 0.04);
  door.add(mesh(new CircleGeometry(0.88, 24), kit.toon(NIGHT_LAB.steel)));
  // The porthole: the pod's lit cabin, seen through it.
  const cabin = new MeshBasicMaterial({ color: SCREEN_GLOW });
  door.add(noInk(mesh(new CircleGeometry(0.28, 16), cabin, 0, 0.25, 0.01)));
  door.add(mesh(new TorusGeometry(0.3, 0.04, 6, 16), kit.toon(NIGHT_LAB.cable), 0, 0.25, 0.02));
  door.add(mesh(new BoxGeometry(0.5, 0.08, 0.06), kit.toon(NIGHT_LAB.cable), 0, -0.35, 0.03));
  root.add(door);
  const lampMaterial = new MeshBasicMaterial({ color: SCREEN_GLOW });
  root.add(mesh(new BoxGeometry(0.3, 0.12, 0.08), lampMaterial, 0, 2.45, 0.04));
  let jolt = 0;
  return {
    root,
    launch() {
      lampMaterial.color.setHex(NIGHT_LAB.alert);
      // Empty now: the porthole goes dark, onto space.
      cabin.color.setHex(NIGHT_LAB.background);
      jolt = kit.reducedMotion ? 0 : JOLT.seconds;
    },
    update(seconds, dt) {
      jolt = Math.max(0, jolt - dt);
      const shake = jolt > 0 ? Math.sin(seconds * 80) * JOLT.size * (jolt / JOLT.seconds) : 0;
      door.position.x = shake;
      frame.position.x = shake * 0.5;
    }
  };
}

/** A pod, flying: a stubby capsule, a porthole, a thruster's glow behind it. */
export function flyingPod(kit: PropKit) {
  const group = new Group();
  const shell = mesh(new CapsuleGeometry(0.45, 0.6, 4, 10), kit.toon(NIGHT_LAB.steel));
  shell.rotation.z = Math.PI / 2;
  group.add(shell, mesh(new BoxGeometry(0.1, 0.25, 0.25), kit.toon(HAZARD), 0.2, 0, 0.42));
  group.add(
    noInk(
      mesh(
        new CircleGeometry(0.35, 12),
        new MeshBasicMaterial({ color: 0xffb35c, side: DoubleSide }),
        -0.78,
        0,
        0
      ).rotateY(Math.PI / 2)
    )
  );
  return group;
}

/** Stars on a dark sky, as a canvas: our own scatter, a few bigger and a few tinted. */
function starTexture() {
  const canvas = document.createElement('canvas');
  canvas.width = 2048;
  canvas.height = 1024;
  const g = canvas.getContext('2d');
  if (g) {
    g.fillStyle = '#070a18';
    g.fillRect(0, 0, 2048, 1024);
    const random = seededRandom(41);
    const tints = ['#ffffff', '#ffffff', '#ffffff', '#ffd36e', '#9fb4ff', '#ff9fbf'];
    for (let i = 0; i < 1800; i++) {
      const big = random() > 0.9;
      g.fillStyle = tints[Math.floor(random() * tints.length)];
      g.globalAlpha = 0.4 + random() * 0.6;
      g.beginPath();
      g.arc(random() * 2048, random() * 1024, big ? 4 : 2, 0, Math.PI * 2);
      g.fill();
    }
    g.globalAlpha = 1;
  }
  const texture = new CanvasTexture(canvas);
  texture.colorSpace = SRGBColorSpace;
  return texture;
}

/**
 * Space past the window: a wide field of stars, out of the fog (so the far
 * dark never swallows it) and without ink. Front +z, towards the window.
 */
export function starField(width: number, height: number) {
  const material = new MeshBasicMaterial({ map: starTexture(), fog: false });
  return noInk(mesh(new PlaneGeometry(width, height), material));
}

/** The glass in a window cell: faint, no ink, so the stars show through clean. */
export function windowGlass(width: number, height: number) {
  return noInk(mesh(new PlaneGeometry(width, height), glass(NIGHT_LAB.glass, 0.12)));
}
