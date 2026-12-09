import {
  BoxGeometry,
  CanvasTexture,
  CylinderGeometry,
  Group,
  MeshBasicMaterial,
  PlaneGeometry,
  PointLight,
  SRGBColorSpace
} from 'three';
import { mesh, noInk, researcherChair, type PropKit } from './labProps';
import { oldWorldScreen } from './labScreens';
import { glyphs } from './laundryProps';
import { NIGHT_LAB, seededRandom } from './toon';

/**
 * The research floor's analysis room (#233): the monitor wall, a screen per
 * subject; the workstations facing it; the lead's desk; the logger and its
 * printer; the files. Each builder's front faces +z, its footprint centred
 * on the origin. A desk faces the way whoever sits at it looks: they sit at
 * -z, their screens at +z turned back to them.
 */

/** The name of the logger's screen, for the step-up to find it (#233). */
export const LOGGER_SCREEN_MESH = 'loggerScreen';

/** A canvas `w` × `h` painted by `paint`, as a texture. */
export function paintedTexture(w: number, h: number, paint: (g: CanvasRenderingContext2D) => void) {
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const g = canvas.getContext('2d');
  if (g) paint(g);
  const texture = new CanvasTexture(canvas);
  texture.colorSpace = SRGBColorSpace;
  return texture;
}

/** The glow of the screens: cold, the analysis room's only light at night. */
const SCREEN_GLOW = 0x9fd8ff;

/** Another subject's simulation, still running: a horizon and a few shapes in its own tint, under scanlines. */
function drawOtherWorld(g: CanvasRenderingContext2D, subject: number) {
  const random = seededRandom(233 + subject);
  const tints = ['#c8e6ff', '#ffe3c8', '#d8ffd0', '#f0d8ff'];
  g.fillStyle = tints[subject % tints.length];
  g.fillRect(0, 0, 320, 200);
  g.strokeStyle = '#1a1a1a';
  g.lineWidth = 3;
  const horizon = 110 + random() * 40;
  g.beginPath();
  g.moveTo(0, horizon);
  g.lineTo(320, horizon);
  g.stroke();
  for (let i = 0; i < 4; i++) {
    const w = 20 + random() * 50;
    const h = 20 + random() * 60;
    g.strokeRect(20 + i * 75, horizon - h, w, h);
  }
  g.fillStyle = 'rgba(11,14,28,0.28)';
  for (let y = 0; y < 200; y += 4) g.fillRect(0, y, 320, 2);
}

/** The monitor wall: a screen per subject, four in a row; the third (his) the broken drawn street. */
export function monitorWall(kit: PropKit) {
  const group = new Group();
  group.add(mesh(new BoxGeometry(13, 2.3, 0.3), kit.toon(NIGHT_LAB.cable), 0, 1.55, -0.05));
  const street = oldWorldScreen(kit.reducedMotion);
  kit.animate((t) => street.tick(t));
  [-4.8, -1.6, 1.6, 4.8].forEach((x, i) => {
    const map = i === 2 ? street.texture : paintedTexture(320, 200, (g) => drawOtherWorld(g, i));
    group.add(noInk(mesh(new PlaneGeometry(2.8, 1.75), new MeshBasicMaterial({ map }), x, 1.6, 0.11)));
    // Under each, its subject's number plate.
    group.add(mesh(new BoxGeometry(0.5, 0.16, 0.04), kit.toon(NIGHT_LAB.steel), x, 0.55, 0.12));
  });
  const glow = new PointLight(SCREEN_GLOW, 2.6, 11, 1);
  glow.position.set(0, 1.6, 1.6);
  group.add(glow);
  return group;
}

/** A small screen on a stand, turned to whoever sits at it (-z), a dim picture of readouts. */
function deskScreen(kit: PropKit, x: number, y: number, z: number, seed: number) {
  const screen = new Group();
  screen.position.set(x, y, z);
  screen.rotation.y = Math.PI;
  screen.add(mesh(new BoxGeometry(0.06, 0.3, 0.06), kit.toon(NIGHT_LAB.steel), 0, 0.15));
  screen.add(mesh(new BoxGeometry(0.75, 0.48, 0.05), kit.toon(NIGHT_LAB.cable), 0, 0.5));
  const map = paintedTexture(96, 64, (g) => {
    g.fillStyle = '#0b1a17';
    g.fillRect(0, 0, 96, 64);
    g.fillStyle = '#7fe0c8';
    const random = seededRandom(seed);
    for (let row = 0; row < 6; row++) g.fillRect(6, 6 + row * 9, 20 + random() * 60, 4);
  });
  screen.add(noInk(mesh(new PlaneGeometry(0.68, 0.42), new MeshBasicMaterial({ map }), 0, 0.5, 0.03)));
  return screen;
}

/** A desk's top on two pedestals, `width` across, `depth` deep, its top at 0.78. */
function deskTop(kit: PropKit, width: number, depth: number, z = 0) {
  const group = new Group();
  group.add(mesh(new BoxGeometry(width, 0.06, depth), kit.toon(NIGHT_LAB.wall), 0, 0.75, z));
  for (const sx of [-1, 1])
    group.add(
      mesh(new BoxGeometry(0.5, 0.72, depth - 0.1), kit.toon(NIGHT_LAB.ceiling), (sx * (width - 0.5)) / 2, 0.36, z)
    );
  return group;
}

/** A workstation facing the monitor wall: two screens, a keypad, its chair tucked in behind. */
export function workstation(kit: PropKit, nth: number) {
  const group = new Group();
  group.add(deskTop(kit, 2.6, 0.8, 0.3));
  group.add(deskScreen(kit, -0.45, 0.78, 0.55, nth * 2 + 1), deskScreen(kit, 0.45, 0.78, 0.55, nth * 2 + 2));
  group.add(mesh(new BoxGeometry(0.9, 0.04, 0.3), kit.toon(NIGHT_LAB.cable), 0, 0.8, 0.05));
  const chair = researcherChair(kit);
  chair.position.z = -0.35;
  group.add(chair);
  return group;
}

/** The lead's desk: a screen, pages gone through, a cup gone cold. */
export function leadDesk(kit: PropKit) {
  const group = new Group();
  group.add(deskTop(kit, 2.6, 1));
  group.add(deskScreen(kit, 0.5, 0.78, 0.3, 40));
  const paper = kit.toon(NIGHT_LAB.paper);
  for (let i = 0; i < 3; i++) {
    const page = mesh(new BoxGeometry(0.42, 0.01, 0.56), paper, -0.6 + i * 0.04, 0.79 + i * 0.011, -0.05);
    page.rotation.y = 0.2 - i * 0.25;
    group.add(page);
  }
  group.add(mesh(new CylinderGeometry(0.06, 0.05, 0.14, 8), kit.toon(NIGHT_LAB.glass), -0.05, 0.85, -0.25));
  return group;
}

/** The logger's own screen, idle: rows of what it has taken in, too small to read from across the room. */
function loggerIdle(g: CanvasRenderingContext2D) {
  g.fillStyle = '#0b1a17';
  g.fillRect(0, 0, 160, 120);
  g.fillStyle = '#9fe8c8';
  g.fillRect(0, 0, 160, 12);
  const random = seededRandom(2330);
  g.fillStyle = '#4f7d6d';
  for (let row = 0; row < 9; row++) g.fillRect(8, 20 + row * 10, 30 + random() * 110, 4);
}

/**
 * The logger: a cabinet by the door, its screen on the left (what you step up
 * to), its printer on the right, the night's printout spilling over the front
 * to the floor. A light on the printer blinks while it prints (it's still).
 */
export function logger(kit: PropKit) {
  const group = new Group();
  const body = kit.toon(NIGHT_LAB.ceiling);
  group.add(mesh(new BoxGeometry(2, 0.95, 0.6), body, 0, 0.475, -0.05));
  group.add(mesh(new BoxGeometry(0.95, 0.8, 0.2), kit.toon(NIGHT_LAB.cable), -0.5, 1.35, -0.22));
  const screen = noInk(
    mesh(
      new PlaneGeometry(0.8, 0.6),
      new MeshBasicMaterial({ map: paintedTexture(160, 120, loggerIdle) }),
      -0.5,
      1.35,
      -0.115
    )
  );
  screen.name = LOGGER_SCREEN_MESH;
  group.add(screen);
  group.add(printer(kit));
  return group;
}

/** The printer on the logger's cabinet, and its printout: out the front, over the edge, in folds on the floor. */
function printer(kit: PropKit) {
  const group = new Group();
  group.position.set(0.5, 0.95, 0);
  group.add(mesh(new BoxGeometry(0.75, 0.24, 0.5), kit.toon(NIGHT_LAB.steel), 0, 0.12));
  const paper = kit.toon(NIGHT_LAB.paper);
  // Out of the slot at the front, down the cabinet's front.
  group.add(mesh(new BoxGeometry(0.5, 0.01, 0.06), paper, 0, 0.1, 0.28));
  group.add(mesh(new BoxGeometry(0.5, 1.05, 0.01), paper, 0, -0.425, 0.31));
  for (let i = 0; i < 4; i++) {
    const fold = mesh(new BoxGeometry(0.5, 0.012, 0.32), paper, 0, -0.94 + i * 0.012, 0.48 + i * 0.04);
    fold.rotation.x = (i % 2 ? 1 : -1) * 0.08;
    group.add(fold);
  }
  const light = new MeshBasicMaterial({ color: NIGHT_LAB.fluid });
  const led = mesh(new BoxGeometry(0.05, 0.03, 0.01), light, 0.28, 0.15, 0.255);
  group.add(led);
  if (!kit.reducedMotion) kit.animate((t) => (led.visible = t % 0.8 < 0.45));
  return group;
}

/** Filing cabinets, three abreast, four drawers each, folders stacked on top. */
export function files(kit: PropKit) {
  const group = new Group();
  const body = kit.toon(NIGHT_LAB.steel);
  const handle = kit.toon(NIGHT_LAB.cable);
  for (const x of [-0.8, 0, 0.8]) {
    group.add(mesh(new BoxGeometry(0.78, 1.28, 0.58), body, x, 0.64));
    for (let d = 0; d < 4; d++) group.add(mesh(new BoxGeometry(0.24, 0.04, 0.04), handle, x, 0.2 + d * 0.31, 0.3));
  }
  for (let i = 0; i < 5; i++)
    group.add(
      mesh(new BoxGeometry(0.34, 0.03, 0.46), kit.toon(i % 2 ? NIGHT_LAB.crate : NIGHT_LAB.paper), -0.5, 1.3 + i * 0.03)
    );
  const random = seededRandom(91);
  const labels = paintedTexture(128, 32, (g) => {
    g.fillStyle = '#f4efe2';
    g.fillRect(0, 0, 128, 32);
    glyphs(g, 6, 8, 116, 2, random);
  });
  for (const x of [-0.8, 0, 0.8])
    group.add(noInk(mesh(new PlaneGeometry(0.3, 0.075), kit.toon(0xffffff, { map: labels }), x, 1.15, 0.291)));
  return group;
}
