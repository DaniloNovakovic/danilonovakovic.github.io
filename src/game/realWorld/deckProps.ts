import {
  BoxGeometry,
  CanvasTexture,
  CapsuleGeometry,
  CircleGeometry,
  Color,
  CylinderGeometry,
  Group,
  MeshBasicMaterial,
  PlaneGeometry,
  SphereGeometry,
  SRGBColorSpace,
  TorusGeometry,
  Vector3
} from 'three';
import { CAMERA_TILT } from '@/game/core/realWorld';
import { glass, mesh, noInk, type PropKit } from './labProps';
import { NIGHT_LAB, seededRandom } from './toon';

/**
 * The ship deck's rooms (#145): the crew's break room, the laundry, the
 * security post and the armoury's release button, the storeroom's service door. Every
 * builder turns its front to +z, length along x, standing on y = 0.
 */
const COAT = 0xe4e2ee;
/** The officers' uniform blue. */
export const UNIFORM = 0x26305c;
const LOCKER = 0x6f7d9e;
const LOCKER_DARK = 0x3a4466;
const HAZARD = 0xd9a63a;
const SCREEN_GLOW = 0x9fe8c8;
const SCREEN_CSS = '#9fe8c8';
const BLASTER = 0x4a5578;

/** The crew's table: benches either side, mugs, a tray, someone's wrapper. */
export function messTable(kit: PropKit) {
  const group = new Group();
  const top = kit.toon(NIGHT_LAB.ceiling);
  const steel = kit.toon(NIGHT_LAB.steel);
  group.add(mesh(new BoxGeometry(3, 0.08, 0.75), top, 0, 0.76));
  for (const x of [-1.3, 1.3]) group.add(mesh(new BoxGeometry(0.08, 0.72, 0.5), steel, x, 0.36));
  // Benches, low and long: these people sit hunched.
  for (const z of [-0.5, 0.5]) {
    group.add(mesh(new BoxGeometry(2.8, 0.06, 0.24), top, 0, 0.45, z));
    for (const x of [-1.2, 1.2]) group.add(mesh(new BoxGeometry(0.06, 0.42, 0.18), steel, x, 0.21, z));
  }
  const random = seededRandom(19);
  for (let i = 0; i < 4; i++) {
    const mug = mesh(new CylinderGeometry(0.07, 0.06, 0.14, 8), kit.toon(i % 2 ? NIGHT_LAB.paper : NIGHT_LAB.crate));
    mug.position.set(-1.1 + i * 0.7 + random() * 0.2, 0.87, (random() - 0.5) * 0.4);
    group.add(mug);
  }
  group.add(mesh(new BoxGeometry(0.5, 0.03, 0.34), kit.toon(LOCKER_DARK), 0.2, 0.815, 0.05));
  const wrapper = mesh(new BoxGeometry(0.16, 0.02, 0.1), kit.toon(NIGHT_LAB.alert), 0.9, 0.81, 0.15);
  wrapper.rotation.y = 0.7;
  group.add(wrapper);
  return group;
}

/**
 * The break room's galley, against the wall: cupboards under a steel counter,
 * a sink with its tap, washed plates drying in a rack, bowls stacked, wall
 * cupboards over it (one ajar on the crockery), mugs on hooks. 3 m long.
 */
export function galley(kit: PropKit) {
  const group = new Group();
  const cupboard = kit.toon(LOCKER);
  const dark = kit.toon(LOCKER_DARK);
  const steel = kit.toon(NIGHT_LAB.steel);
  const crockery = kit.toon(NIGHT_LAB.paper);
  // Under the counter: four doors, a kick plate.
  group.add(mesh(new BoxGeometry(3, 0.84, 0.62), cupboard, 0, 0.47, -0.04));
  group.add(mesh(new BoxGeometry(3, 0.08, 0.56), dark, 0, 0.04, -0.06));
  for (let i = 0; i < 4; i++) {
    group.add(mesh(new BoxGeometry(0.68, 0.7, 0.03), cupboard, -1.12 + i * 0.75, 0.48, 0.28));
    group.add(mesh(new BoxGeometry(0.12, 0.03, 0.03), dark, -1.12 + i * 0.75 + (i % 2 ? -0.24 : 0.24), 0.74, 0.31));
  }
  group.add(mesh(new BoxGeometry(3.04, 0.05, 0.7), steel, 0, 0.915));
  // The sink: a dark basin set into the counter, a gooseneck tap behind it.
  group.add(mesh(new BoxGeometry(0.7, 0.02, 0.42), kit.toon(NIGHT_LAB.cable), -0.55, 0.945, 0.02));
  group.add(mesh(new CylinderGeometry(0.025, 0.025, 0.3, 6), steel, -0.55, 1.09, -0.26));
  group.add(mesh(new CylinderGeometry(0.02, 0.02, 0.2, 6), steel, -0.55, 1.23, -0.17).rotateX(Math.PI / 2));
  // The drying rack: plates on edge, a mug upside down.
  group.add(mesh(new BoxGeometry(0.6, 0.04, 0.36), steel, 0.25, 0.96, 0));
  for (let i = 0; i < 5; i++) {
    const plate = mesh(new CylinderGeometry(0.15, 0.15, 0.02, 12), crockery, 0.05 + i * 0.1, 1.11, 0);
    plate.rotation.z = Math.PI / 2;
    group.add(plate);
  }
  group.add(mesh(new CylinderGeometry(0.06, 0.07, 0.12, 8), kit.toon(NIGHT_LAB.crate), 0.47, 1.04, 0.1));
  // Bowls stacked at the far end.
  for (let i = 0; i < 4; i++)
    group.add(mesh(new CylinderGeometry(0.13, 0.08, 0.06, 10), crockery, 1.1, 0.97 + i * 0.05, -0.05));
  // Wall cupboards over it, against the wall; the middle one open on its crockery.
  for (const x of [-1, 1]) group.add(mesh(new BoxGeometry(0.96, 0.7, 0.36), cupboard, x, 2.15, -0.17));
  for (const [y, height] of [
    [1.81, 0.03],
    [2.49, 0.03]
  ])
    group.add(mesh(new BoxGeometry(0.96, height, 0.36), cupboard, 0, y, -0.17));
  for (const x of [-0.465, 0.465]) group.add(mesh(new BoxGeometry(0.03, 0.7, 0.36), cupboard, x, 2.15, -0.17));
  group.add(mesh(new BoxGeometry(0.9, 0.66, 0.02), dark, 0, 2.15, -0.34));
  group.add(mesh(new BoxGeometry(0.9, 0.02, 0.32), cupboard, 0, 2.15, -0.17));
  // Plates stood on the shelf, cups on the cupboard's floor.
  for (let i = 0; i < 4; i++) {
    const plate = mesh(new CylinderGeometry(0.12, 0.12, 0.02, 10), crockery, -0.2 + i * 0.05, 2.28, -0.22);
    plate.rotation.z = Math.PI / 2;
    group.add(plate);
  }
  for (const x of [-0.25, 0, 0.25])
    group.add(mesh(new CylinderGeometry(0.06, 0.05, 0.12, 8), kit.toon(NIGHT_LAB.crate), x, 1.885, -0.15));
  // Its door, swung open on the hinge at its right-hand edge.
  const swing = 1.2;
  const door = mesh(
    new BoxGeometry(0.94, 0.7, 0.03),
    cupboard,
    0.48 - 0.47 * Math.cos(swing),
    2.15,
    0.02 + 0.47 * Math.sin(swing)
  );
  door.rotation.y = swing;
  group.add(door);
  // Mugs on hooks under the wall cupboards.
  for (let i = 0; i < 3; i++) {
    const mug = mesh(new CylinderGeometry(0.06, 0.05, 0.12, 8), kit.toon(i % 2 ? NIGHT_LAB.alert : NIGHT_LAB.paper));
    mug.position.set(-1.25 + i * 0.25, 1.7, -0.22);
    group.add(mug, mesh(new BoxGeometry(0.015, 0.06, 0.015), steel, -1.25 + i * 0.25, 1.78, -0.22));
  }
  return group;
}

/** A drinks machine: a lit front of jars in rows, fizzy and glowing. */
export function vendingMachine(kit: PropKit) {
  const group = new Group();
  const body = kit.toon(LOCKER_DARK);
  group.add(mesh(new BoxGeometry(1.3, 2.3, 0.9), body, 0, 1.15));
  const panel = new MeshBasicMaterial({ color: 0x3b4a7a });
  group.add(mesh(new PlaneGeometry(0.9, 1.5), panel, -0.1, 1.35, 0.455));
  const colours = [NIGHT_LAB.fluid, NIGHT_LAB.brain, HAZARD, NIGHT_LAB.glass];
  for (let row = 0; row < 4; row++) {
    for (let i = 0; i < 4; i++) {
      const jar = mesh(new CapsuleGeometry(0.06, 0.12, 3, 6), new MeshBasicMaterial({ color: colours[(row + i) % 4] }));
      jar.position.set(-0.4 + i * 0.2, 0.8 + row * 0.36, 0.42);
      group.add(jar);
    }
  }
  group.add(noInk(mesh(new PlaneGeometry(0.9, 1.5), glass(NIGHT_LAB.glass, 0.18), -0.1, 1.35, 0.47)));
  // Buttons, a slot, the tray at the bottom.
  for (let i = 0; i < 4; i++)
    group.add(mesh(new BoxGeometry(0.1, 0.07, 0.04), kit.toon(NIGHT_LAB.steel), 0.5, 1.7 - i * 0.14, 0.46));
  group.add(mesh(new BoxGeometry(0.8, 0.22, 0.1), kit.toon(NIGHT_LAB.ink), -0.1, 0.35, 0.44));
  return group;
}

/** A front-loading washer; behind the glass, a lab coat going round (it stops under reduced motion). */
export function washer(kit: PropKit) {
  const group = new Group();
  const white = kit.toon(0xc9cde0);
  group.add(mesh(new BoxGeometry(1, 1.05, 1), white, 0, 0.525));
  // The control strip sits proud of the front and below the top, so it never shares a face with the body.
  group.add(mesh(new BoxGeometry(0.9, 0.12, 0.06), kit.toon(LOCKER_DARK), 0, 0.95, 0.52));
  const door = new Group();
  door.position.set(0, 0.5, 0.5);
  door.add(mesh(new TorusGeometry(0.32, 0.05, 6, 18), kit.toon(NIGHT_LAB.steel)));
  const drum = new Group();
  drum.position.z = -0.04;
  drum.add(mesh(new CircleGeometry(0.3, 16), kit.toon(0x1d2340)));
  // A sleeve flopping round inside.
  const sleeve = mesh(new BoxGeometry(0.34, 0.12, 0.04), kit.toon(COAT), 0.08, 0.06, 0.02);
  sleeve.rotation.z = 0.5;
  drum.add(sleeve);
  door.add(drum, noInk(mesh(new CircleGeometry(0.3, 16), glass(NIGHT_LAB.glass, 0.25), 0, 0, 0.02)));
  group.add(door);
  if (!kit.reducedMotion) kit.animate((t) => (drum.rotation.z = t * 1.4));
  return group;
}

/** A coat-shaped hang: narrow shoulders, long and flared, open down the front. */
export function hangingCoat(kit: PropKit, colour: number, x: number, turn: number) {
  const group = new Group();
  group.position.set(x, 1.85, 0);
  group.rotation.y = turn;
  group.add(mesh(new TorusGeometry(0.06, 0.012, 4, 8, Math.PI), kit.toon(NIGHT_LAB.steel), 0, 0.04));
  group.add(mesh(new BoxGeometry(0.4, 0.04, 0.05), kit.toon(NIGHT_LAB.steel), 0, -0.02));
  const body = mesh(new CylinderGeometry(0.17, 0.3, 1.15, 8, 1, true), kit.toon(colour), 0, -0.62);
  body.scale.z = 0.45;
  group.add(body);
  return group;
}

/**
 * A rail of spare clothes: lab coats the researchers' size, and one officer's
 * uniform jacket among them, a badge on the chest.
 */
export function coatRack(kit: PropKit, seed: number) {
  const group = new Group();
  const steel = kit.toon(NIGHT_LAB.steel);
  group.add(mesh(new CylinderGeometry(0.025, 0.025, 2.6, 6), steel, 0, 1.9).rotateZ(Math.PI / 2));
  for (const x of [-1.25, 1.25]) {
    group.add(mesh(new BoxGeometry(0.05, 1.9, 0.05), steel, x, 0.95));
    group.add(mesh(new BoxGeometry(0.06, 0.05, 0.55), steel, x, 0.03));
  }
  const random = seededRandom(41 + seed * 13);
  for (let i = 0; i < 6; i++) {
    const uniform = seed === 0 && i === 4;
    const coat = hangingCoat(kit, uniform ? UNIFORM : COAT, -1.0 + i * 0.4, (random() - 0.5) * 0.4);
    if (uniform) coat.add(mesh(new BoxGeometry(0.07, 0.08, 0.02), kit.toon(HAZARD), 0.08, -0.25, 0.14));
    group.add(coat);
  }
  return group;
}

/** Three tall lockers, slatted vents, one door left open a crack. */
export function lockers(kit: PropKit) {
  const group = new Group();
  const body = kit.toon(LOCKER);
  const dark = kit.toon(LOCKER_DARK);
  group.add(mesh(new BoxGeometry(2.4, 2.3, 0.55), dark, 0, 1.15, -0.03));
  for (let i = 0; i < 3; i++) {
    const door = new Group();
    door.position.set(-1.2 + i * 0.8, 0, 0.26);
    door.add(mesh(new BoxGeometry(0.76, 2.2, 0.04), body, 0.39, 1.12));
    for (let v = 0; v < 4; v++) door.add(mesh(new BoxGeometry(0.4, 0.03, 0.02), dark, 0.39, 1.95 - v * 0.08, 0.025));
    door.add(mesh(new BoxGeometry(0.04, 0.16, 0.04), kit.toon(NIGHT_LAB.steel), 0.68, 1.1, 0.03));
    if (i === 2) door.rotation.y = -0.35;
    group.add(door);
  }
  return group;
}

const CAMERA_W = 192;
const CAMERA_H = 128;

/** Walls running away to a vanishing point, the strips across the ceiling. */
function drawCorridor(g: CanvasRenderingContext2D) {
  for (const [x0, x1] of [
    [10, 80],
    [182, 112]
  ]) {
    g.moveTo(x0, 120);
    g.lineTo(x1, 64);
    g.moveTo(x0, 8);
    g.lineTo(x1, 44);
  }
  for (const y of [20, 32, 40]) {
    g.moveTo(96 - (44 - y) * 1.2, y);
    g.lineTo(96 + (44 - y) * 1.2, y);
  }
}

/** Four pods in a row; the third smashed open, empty. */
function drawPods(g: CanvasRenderingContext2D) {
  for (let i = 0; i < 4; i++) {
    const x = 20 + i * 44;
    g.rect(x, 30, 30, 70);
    if (i !== 2) {
      g.moveTo(x + 22, 50);
      g.arc(x + 15, 50, 7, 0, Math.PI * 2);
      continue;
    }
    g.moveTo(x + 4, 40);
    g.lineTo(x + 14, 55);
    g.lineTo(x + 8, 70);
    g.lineTo(x + 24, 82);
  }
}

/** Scan lines, the camera's label, the red recording dot. */
function drawOverlay(g: CanvasRenderingContext2D, label: string) {
  g.fillStyle = 'rgba(0,0,0,.25)';
  for (let y = 0; y < CAMERA_H; y += 4) g.fillRect(0, y, CAMERA_W, 2);
  g.fillStyle = '#9fe8c8';
  g.font = 'bold 14px monospace';
  g.fillText(label, 8, 18);
  g.fillStyle = '#ff5b4a';
  g.beginPath();
  g.arc(CAMERA_W - 14, 13, 5, 0, Math.PI * 2);
  g.fill();
}

/**
 * A camera feed, drawn once: a grainy green view with its label. One shows
 * the corridor, one the lab's pods, Danilo's among them, empty.
 */
function cameraFeed(view: 'corridor' | 'lab') {
  const canvas = document.createElement('canvas');
  canvas.width = CAMERA_W;
  canvas.height = CAMERA_H;
  const g = canvas.getContext('2d');
  if (g) {
    g.fillStyle = '#16302a';
    g.fillRect(0, 0, CAMERA_W, CAMERA_H);
    g.strokeStyle = '#9fe8c8';
    g.lineWidth = 2;
    g.beginPath();
    if (view === 'corridor') drawCorridor(g);
    else drawPods(g);
    g.stroke();
    drawOverlay(g, view === 'corridor' ? 'CAM 2' : 'CAM 1');
  }
  const texture = new CanvasTexture(canvas);
  texture.colorSpace = SRGBColorSpace;
  return texture;
}

/** The officer's desk: camera screens facing whoever stands in front, a keyboard, a mug, a log. */
export function securityDesk(kit: PropKit) {
  const group = new Group();
  const body = kit.toon(NIGHT_LAB.ceiling);
  group.add(mesh(new BoxGeometry(2.6, 0.08, 1), body, 0, 0.92));
  group.add(mesh(new BoxGeometry(2.5, 0.85, 0.9), kit.toon(LOCKER_DARK), 0, 0.44, -0.04));
  (['lab', 'corridor', 'corridor'] as const).forEach((view, i) => {
    const screen = new Group();
    screen.position.set(-0.85 + i * 0.85, 1.3, -0.25);
    screen.rotation.y = (1 - i) * 0.25;
    screen.add(mesh(new BoxGeometry(0.75, 0.52, 0.08), kit.toon(NIGHT_LAB.cable)));
    screen.add(mesh(new PlaneGeometry(0.66, 0.44), new MeshBasicMaterial({ map: cameraFeed(view) }), 0, 0, 0.045));
    screen.add(mesh(new BoxGeometry(0.08, 0.3, 0.08), kit.toon(NIGHT_LAB.steel), 0, -0.36, -0.02));
    group.add(screen);
  });
  group.add(mesh(new BoxGeometry(0.8, 0.03, 0.25), kit.toon(NIGHT_LAB.steel), 0, 0.975, 0.22));
  group.add(mesh(new CylinderGeometry(0.07, 0.06, 0.14, 8), kit.toon(NIGHT_LAB.paper), 0.9, 1.03, 0.25));
  group.add(mesh(new BoxGeometry(0.3, 0.02, 0.4), kit.toon(NIGHT_LAB.paper), -0.9, 0.97, 0.2));
  // A screen's glow on the desk top: the only light the officer reads by.
  group.add(
    noInk(
      mesh(
        new PlaneGeometry(2, 0.6),
        new MeshBasicMaterial({ color: SCREEN_GLOW, transparent: true, opacity: 0.08 }),
        0,
        0.965,
        0
      ).rotateX(-Math.PI / 2)
    )
  );
  return group;
}

/** Each door the security post answers for, as its board shows it (#272): a name, a lamp, a word. */
const BOARD_DOORS: readonly (readonly [name: string, lamp: string, state: string])[] = [
  ['FREIGHT LIFT', '#d9a63a', 'DECK'],
  ['ARMOURY', '#ff5b4a', 'LOCKED'],
  ['SVC PASSAGE', '#ff5b4a', 'LOCKED'],
  ['STORE SVC', SCREEN_CSS, 'DRONES'],
  ['BULKHEAD', SCREEN_CSS, 'CLOSED']
];

/** The doors board's screen, drawn once: a row per door, its lamp and its state. */
function doorsBoardScreen() {
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 160;
  const g = canvas.getContext('2d');
  if (g) {
    g.fillStyle = '#16302a';
    g.fillRect(0, 0, 256, 160);
    g.fillStyle = SCREEN_CSS;
    g.font = 'bold 14px monospace';
    g.fillText('DOORS  DECK 2', 10, 20);
    g.fillRect(10, 27, 236, 2);
    g.font = 'bold 13px monospace';
    BOARD_DOORS.forEach(([name, lamp, state], i) => {
      const y = 50 + i * 24;
      g.fillStyle = SCREEN_CSS;
      g.fillText(name, 10, y);
      g.fillStyle = lamp;
      g.beginPath();
      g.arc(168, y - 5, 5, 0, Math.PI * 2);
      g.fill();
      g.fillText(state, 180, y);
    });
    g.fillStyle = 'rgba(0,0,0,.25)';
    for (let y = 0; y < 160; y += 4) g.fillRect(0, y, 256, 2);
  }
  const texture = new CanvasTexture(canvas);
  texture.colorSpace = SRGBColorSpace;
  return texture;
}

/** Tonight's watch log on its clipboard: a line per round, each ticked, the last one just now. */
function watchLogSheet() {
  const canvas = document.createElement('canvas');
  canvas.width = 64;
  canvas.height = 96;
  const g = canvas.getContext('2d');
  if (g) {
    g.fillStyle = '#e8e4d6';
    g.fillRect(0, 0, 64, 96);
    g.fillStyle = '#0b0e1c';
    g.fillRect(6, 8, 40, 4);
    for (let i = 0; i < 9; i++) {
      const y = 20 + i * 8;
      g.fillStyle = '#7a7f96';
      g.fillRect(6, y, 34, 2);
      g.fillStyle = '#26305c';
      g.fillRect(46, y - 2, 3, 3);
      g.fillRect(49, y - 4, 3, 3);
    }
  }
  const texture = new CanvasTexture(canvas);
  texture.colorSpace = SRGBColorSpace;
  return texture;
}

/**
 * The security post's doors board (#272), on the wall beside the officer's
 * desk: a screen with every door on the deck the post answers for (the
 * freight lift's floor, the armoury, the service passage, the drones' door,
 * the bulkhead), and tonight's watch log on a clipboard beside it, ticked
 * each round. What the officer turns to between looks at the ways in.
 */
export function doorsBoard(kit: PropKit) {
  const group = new Group();
  const frame = kit.toon(NIGHT_LAB.cable);
  group.add(mesh(new BoxGeometry(1.2, 0.78, 0.06), frame, -0.25, 1.75, 0.03));
  group.add(mesh(new PlaneGeometry(1.1, 0.68), new MeshBasicMaterial({ map: doorsBoardScreen() }), -0.25, 1.75, 0.065));
  // The clipboard on its hook, and the pen on a string.
  group.add(mesh(new BoxGeometry(0.34, 0.46, 0.02), kit.toon(0x8a6a44), 0.65, 1.45, 0.02));
  group.add(mesh(new PlaneGeometry(0.3, 0.42), new MeshBasicMaterial({ map: watchLogSheet() }), 0.65, 1.44, 0.032));
  group.add(mesh(new BoxGeometry(0.12, 0.04, 0.03), kit.toon(NIGHT_LAB.steel), 0.65, 1.69, 0.035));
  group.add(mesh(new CylinderGeometry(0.01, 0.01, 0.16, 6), kit.toon(UNIFORM), 0.84, 1.3, 0.04));
  return group;
}

/** A drone pictogram on a hazard plate: what the door answers to. */
function droneSign() {
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = 64;
  const g = canvas.getContext('2d');
  if (g) {
    g.fillStyle = '#d9a63a';
    g.fillRect(0, 0, 64, 64);
    g.fillStyle = '#0b0e1c';
    g.beginPath();
    g.ellipse(32, 38, 20, 12, 0, Math.PI, 0);
    g.fill();
    g.fillRect(10, 38, 44, 5);
    for (const x of [14, 24, 40, 50]) g.fillRect(x - 2, 43, 4, 8);
    g.fillStyle = '#d9a63a';
    g.beginPath();
    g.arc(32, 32, 3, 0, Math.PI * 2);
    g.fill();
  }
  const texture = new CanvasTexture(canvas);
  texture.colorSpace = SRGBColorSpace;
  return texture;
}

export interface ServiceDoorView {
  root: Group;
  /** Slide open (or shut): it eases there, or jumps under reduced motion. */
  setOpen(open: boolean): void;
  update(seconds: number): void;
}

const DOOR_SLIDE_SECONDS = 0.9;
/**
 * How far each half slides: a touch past the frame, so its meeting edge (and
 * the hazard stripes on it) ends up inside the jamb, not flush with it.
 */
const DOOR_OVERTRAVEL = 0.1;

/**
 * A sliding door in its doorway's own frame (+z out of the room it belongs
 * to): two halves that slide apart into the wall, hazard stripes where they
 * meet, a lamp over it that goes from red to green. The storeroom's service
 * door carries a drone on a hazard plate (`signed`: what it answers to) and
 * its lamp shows red until it opens, like the camera corridor's locked door
 * (#188); the laundry's open for anyone (`forAnyone`), so their lamps are always green.
 */
export function serviceDoor(
  kit: PropKit,
  width: number,
  { forAnyone = false, signed = !forAnyone }: { forAnyone?: boolean; signed?: boolean } = {}
): ServiceDoorView {
  const root = new Group();
  const frame = kit.toon(NIGHT_LAB.ceiling);
  const half = width / 2;
  const panelWidth = half - 0.25;
  for (const side of [-1, 1]) root.add(mesh(new BoxGeometry(0.25, 2.8, 0.3), frame, side * (half - 0.125), 1.4));
  root.add(mesh(new BoxGeometry(width, 0.4, 0.3), frame, 0, 3));
  const panels = [-1, 1].map((side) => {
    const panel = new Group();
    panel.position.x = (side * panelWidth) / 2;
    panel.add(mesh(new BoxGeometry(panelWidth, 2.75, 0.1), kit.toon(NIGHT_LAB.wall), 0, 1.375));
    // Hazard stripes along the meeting edge, on both faces.
    for (const face of [-1, 1]) {
      for (let i = 0; i < 5; i++) {
        const stripe = mesh(
          new BoxGeometry(0.1, 0.35, 0.02),
          kit.toon(HAZARD),
          -side * (panelWidth / 2 - 0.08),
          0.4 + i * 0.5,
          face * 0.06
        );
        stripe.rotation.z = 0.5 * side;
        panel.add(stripe);
      }
    }
    root.add(panel);
    return { panel, side, shut: panel.position.x };
  });
  if (signed) {
    const plate = mesh(new PlaneGeometry(0.4, 0.4), new MeshBasicMaterial({ map: droneSign() }), 0.55, 1.7, 0.07);
    panels[1].panel.add(plate);
    plate.position.x -= panels[1].shut;
  }
  const lamp = new MeshBasicMaterial({ color: forAnyone ? NIGHT_LAB.fluid : NIGHT_LAB.alert });
  for (const face of [-1, 1]) root.add(mesh(new BoxGeometry(0.3, 0.1, 0.06), lamp, 0, 2.95, face * 0.17));
  let target = 0;
  let at = 0;
  let last = -1;
  const slide = (t: number) => {
    const eased = t * t * (3 - 2 * t);
    for (const { panel, side, shut } of panels) panel.position.x = shut + side * (panelWidth + DOOR_OVERTRAVEL) * eased;
  };
  return {
    root,
    setOpen(open) {
      target = open ? 1 : 0;
      if (!forAnyone) lamp.color.setHex(open ? NIGHT_LAB.fluid : NIGHT_LAB.alert);
      if (kit.reducedMotion && at !== target) slide((at = target));
    },
    update(seconds) {
      const dt = last < 0 ? 0 : seconds - last;
      last = seconds;
      if (at === target) return;
      const step = dt / DOOR_SLIDE_SECONDS;
      at = target > at ? Math.min(target, at + step) : Math.max(target, at - step);
      slide(at);
    }
  };
}

/** A chunky alien stun blaster: a bulb of an emitter ringed with coils, a fat grip. Its muzzle points +x. */
export function blaster(kit: PropKit) {
  const group = new Group();
  const body = kit.toon(BLASTER);
  const coil = new MeshBasicMaterial({ color: NIGHT_LAB.fluid });
  group.add(mesh(new BoxGeometry(0.75, 0.2, 0.18), body, 0, 0));
  group.add(mesh(new BoxGeometry(0.16, 0.3, 0.14), body, -0.18, -0.2).rotateZ(0.25));
  const emitter = mesh(new SphereGeometry(0.14, 10, 8), kit.toon(NIGHT_LAB.steel), 0.42, 0.02);
  emitter.scale.x = 1.3;
  group.add(emitter);
  for (const x of [0.12, 0.24, 0.36])
    group.add(mesh(new TorusGeometry(0.11, 0.025, 5, 12), coil, x, 0).rotateY(Math.PI / 2));
  group.add(mesh(new CylinderGeometry(0.03, 0.03, 0.3, 6), kit.toon(NIGHT_LAB.ink), 0.62, 0.02).rotateZ(Math.PI / 2));
  if (!kit.reducedMotion) kit.animate((t) => coil.color.setHex(Math.sin(t * 2.2) > 0 ? NIGHT_LAB.fluid : 0x3f8f7f));
  return group;
}

/** The armoury's release on the officer's desk (#212): a red mushroom button on a hazard-striped base. */
export function releaseButton(kit: PropKit) {
  const root = new Group();
  root.add(mesh(new BoxGeometry(0.2, 0.04, 0.2), kit.toon(HAZARD), 0, 0.02));
  const cap = mesh(new CylinderGeometry(0.06, 0.07, 0.05, 10), new MeshBasicMaterial({ color: NIGHT_LAB.alert }));
  cap.position.y = 0.065;
  root.add(cap);
  return {
    root,
    /** Pressed in: the armoury is open. */
    setPressed(pressed: boolean) {
      cap.position.y = pressed ? 0.045 : 0.065;
    }
  };
}

/** What the PA panel's screen shows: the PA idle, being hijacked (and how far), break time called. */
export type PaScreen = 'idle' | 'hijacking' | 'break';

/** Words on the PA panel's screen, from the i18n messages. */
export type PaWords = Readonly<Record<PaScreen, string>>;

/**
 * A wall panel's little screen (+z out of the wall): a word, and a bar filling
 * while it's worked. Redrawn only when what it shows changes.
 */
function panelScreen(x: number, y: number, z = 0.052) {
  const canvas = document.createElement('canvas');
  canvas.width = 128;
  canvas.height = 96;
  const texture = new CanvasTexture(canvas);
  texture.colorSpace = SRGBColorSpace;
  const screen = noInk(mesh(new PlaneGeometry(0.24, 0.18), new MeshBasicMaterial({ map: texture }), x, y, z));
  let drawn = '';
  /** Show `word`, lit up as an `alarm` or calm; `progress` (0..1, or null for none) fills the bar. */
  const show = (word: string, alarm: boolean, progress: number | null) => {
    // Steps of a tenth.
    const step = progress === null ? -1 : Math.floor(progress * 10);
    const key = `${word}${alarm}${step}`;
    if (key === drawn) return;
    drawn = key;
    const g = canvas.getContext('2d');
    if (!g) return;
    g.fillStyle = alarm ? '#2a0f14' : '#0b1a17';
    g.fillRect(0, 0, 128, 96);
    g.fillStyle = alarm ? '#ff9fbf' : SCREEN_CSS;
    g.font = 'bold 16px monospace';
    g.textAlign = 'center';
    g.fillText(word, 64, 40);
    if (step >= 0) {
      g.strokeStyle = '#ff9fbf';
      g.strokeRect(14, 58, 100, 14);
      g.fillRect(16, 60, (96 * step) / 10, 10);
    }
    texture.needsUpdate = true;
  };
  return { screen, show };
}

/**
 * The PA panel on the wall by the galley sink (+z out of the wall): a grille
 * and a small screen. Hijacking it shows on the screen, a bar filling;
 * `screen` is its glass, to step up to (#202).
 */
export function paPanel(kit: PropKit, words: PaWords) {
  const root = new Group();
  root.add(mesh(new BoxGeometry(0.46, 0.4, 0.05), kit.toon(NIGHT_LAB.cable), 0, 0, 0.025));
  for (let i = 0; i < 4; i++)
    root.add(mesh(new BoxGeometry(0.12, 0.02, 0.01), kit.toon(NIGHT_LAB.steel), -0.13, -0.1 + i * 0.05, 0.055));
  const { screen, show: draw } = panelScreen(0.08, 0.04);
  root.add(screen);
  /** Show `screen`; while hijacking, `progress` (0..1) fills the bar. */
  const show = (shown: PaScreen, progress = 0) =>
    draw(words[shown], shown !== 'idle', shown === 'hijacking' ? progress : null);
  show('idle');
  return { root, screen, show };
}

/** What an alarm panel's screen shows (#187): armed, being hacked (and how far), hacked off, the ship on alarm. */
export type AlarmScreen = 'idle' | 'hacking' | 'hacked' | 'alert';

/** Words on an alarm panel's screen, from the i18n messages. */
export type AlarmWords = Readonly<Record<AlarmScreen, string>>;

/**
 * An alarm panel on a wall (+z out of the wall): hazard-striped, a red lamp
 * on top, a big red push-plate an alien slaps, a small screen. On alarm
 * the lamp flashes (lit steady under reduced motion); hacked, it's dark.
 */
export function alarmPanel(kit: PropKit, words: AlarmWords) {
  const root = new Group();
  root.add(mesh(new BoxGeometry(0.42, 0.5, 0.05), kit.toon(HAZARD), 0, 0, 0.025));
  root.add(mesh(new BoxGeometry(0.34, 0.42, 0.01), kit.toon(NIGHT_LAB.cable), 0, 0, 0.052));
  const plate = new MeshBasicMaterial({ color: NIGHT_LAB.alert });
  root.add(mesh(new BoxGeometry(0.16, 0.12, 0.03), plate, 0, -0.12, 0.065));
  const lamp = new MeshBasicMaterial({ color: NIGHT_LAB.alert });
  root.add(mesh(new CylinderGeometry(0.05, 0.06, 0.06, 10), lamp, 0, 0.29, 0.03));
  // Just proud of the backplate (its face is at 0.057).
  const { screen, show: draw } = panelScreen(0, 0.08, 0.06);
  screen.scale.setScalar(0.8);
  root.add(screen);
  const dark = new Color(0x3a1a1e);
  const lit = new Color(NIGHT_LAB.alert);
  /** Show `shown`; hacking, `progress` (0..1) fills the bar; `seconds` on the game clock flashes the lamp. */
  const show = (shown: AlarmScreen, progress: number, seconds: number) => {
    draw(words[shown], shown === 'alert', shown === 'hacking' ? progress : null);
    const flashing = shown === 'alert' && (kit.reducedMotion || Math.sin(seconds * Math.PI * 3) > 0);
    lamp.color.copy(flashing ? lit : dark);
    plate.color.copy(shown === 'hacked' ? dark : lit);
  };
  show('idle', 0, 0);
  return {
    root,
    show,
    dispose() {
      plate.dispose();
      lamp.dispose();
    }
  };
}

/** What a terminal's screen shows (#188): waiting, being logged into (and how far), Danilo at it. */
export type TerminalScreen = 'idle' | 'login' | 'open';

/** Words on a terminal's screen, from the i18n messages. */
export type TerminalWords = Readonly<Record<TerminalScreen, string>>;

/**
 * A terminal on a wall (+z out of the wall): a slab of a console with a
 * keyboard ledge and a bigger screen than the panels', a green lamp. Logging
 * in shows on the screen, a bar filling. `screen` is its glass, to step up to.
 */
export function terminal(kit: PropKit, words: TerminalWords) {
  const root = new Group();
  root.add(mesh(new BoxGeometry(0.62, 0.56, 0.08), kit.toon(NIGHT_LAB.cable), 0, 0, 0.04));
  root.add(mesh(new BoxGeometry(0.62, 0.05, 0.26), kit.toon(NIGHT_LAB.steel), 0, -0.32, 0.13));
  for (let i = 0; i < 3; i++)
    root.add(mesh(new BoxGeometry(0.5, 0.012, 0.04), kit.toon(NIGHT_LAB.cable), 0, -0.29, 0.06 + i * 0.065));
  const lamp = new MeshBasicMaterial({ color: NIGHT_LAB.fluid });
  root.add(mesh(new CylinderGeometry(0.03, 0.03, 0.03, 8), lamp, 0.24, 0.22, 0.085));
  const { screen, show: draw } = panelScreen(0, 0.03, 0.082);
  screen.scale.setScalar(1.8);
  root.add(screen);
  /** Show `shown`; logging in, `progress` (0..1) fills the bar. */
  const show = (shown: TerminalScreen, progress = 0) => draw(words[shown], false, shown === 'login' ? progress : null);
  show('idle');
  return { root, screen, show, dispose: () => lamp.dispose() };
}

/** How far a camera's head droops, switched off or shot. */
const CAMERA_DROOP = 0.55;

/** Where the lens sits in its housing. */
const CAMERA_LENS_AT = -0.31;

/**
 * A security camera (#188) at its lens, high on a wall: `back` is the way
 * into the wall (a yaw, 0 for -z), its bracket reaching back to it. A pan
 * joint, then the housing with a red lens that glows while it's watching,
 * tipped down `CAMERA_TILT` like its feed (#298). Its head turns with
 * `aim(yaw)` (0 faces -z); off or dead, it droops and the lens goes dark.
 */
export function securityCamera(kit: PropKit, back: number) {
  const root = new Group();
  const bracket = new Group();
  bracket.rotation.y = back;
  bracket.add(mesh(new BoxGeometry(0.08, 0.08, 0.42), kit.toon(NIGHT_LAB.steel), 0, 0.12, -0.21));
  bracket.add(mesh(new BoxGeometry(0.2, 0.26, 0.04), kit.toon(NIGHT_LAB.cable), 0, 0.12, -0.42));
  root.add(bracket);
  root.add(mesh(new CylinderGeometry(0.05, 0.05, 0.14, 8), kit.toon(NIGHT_LAB.steel), 0, 0.07, 0));
  const head = new Group();
  // Turned about its own pan, tilted down at the middle of the floor it watches.
  head.rotation.order = 'YXZ';
  const housing = new Group();
  housing.rotation.x = -CAMERA_TILT;
  housing.add(mesh(new BoxGeometry(0.2, 0.18, 0.42), kit.toon(NIGHT_LAB.paper), 0, 0, -0.08));
  housing.add(mesh(new BoxGeometry(0.24, 0.03, 0.46), kit.toon(NIGHT_LAB.cable), 0, 0.105, -0.08));
  const lens = new MeshBasicMaterial({ color: NIGHT_LAB.alert });
  const glassy = mesh(new CylinderGeometry(0.06, 0.07, 0.06, 12), lens, 0, 0, CAMERA_LENS_AT);
  glassy.rotation.x = Math.PI / 2;
  housing.add(glassy);
  head.add(housing);
  root.add(head);
  const dark = new Color(0x2a1a22);
  const lit = new Color(NIGHT_LAB.alert);
  return {
    root,
    /** The lens, in the camera's frame: where sparks fly from. */
    lens: new Vector3(0, 0, CAMERA_LENS_AT).applyAxisAngle(new Vector3(1, 0, 0), -CAMERA_TILT),
    /** The housing, its lens looking down its -z. */
    housing,
    head,
    /** Face `yaw`, watching (lens lit) or not (drooped, dark). */
    aim(yaw: number, watching: boolean) {
      head.rotation.set(watching ? 0 : -CAMERA_DROOP, yaw, 0);
      lens.color.copy(watching ? lit : dark);
    },
    dispose: () => lens.dispose()
  };
}
