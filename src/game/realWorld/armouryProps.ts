import {
  BoxGeometry,
  CanvasTexture,
  CylinderGeometry,
  Group,
  MeshBasicMaterial,
  PlaneGeometry,
  SRGBColorSpace
} from 'three';
import { mesh, noInk, type PropKit } from './labProps';
import { hangingCoat, securityCamera, UNIFORM } from './deckProps';
import { glyphs } from './laundryProps';
import { NIGHT_LAB, seededRandom } from './toon';

/**
 * The armoury off the security post (#212): the officers' spare uniforms, the
 * blaster's charging pegs, the sealed crate of the ship's other blasters, its
 * camera hanging dead on the post's wall, and the work order on the desk to
 * fix it. Each builder's front faces +z, its footprint centred on the origin;
 * a piece on a wall has its back at -depth/2.
 */

const HAZARD = 0xffc23d;
const CRATE = 0x3e4a6e;

/** The officers' spare uniforms on a wall rail, caps on a shelf over them. */
export function uniformRack(kit: PropKit) {
  const group = new Group();
  const steel = kit.toon(NIGHT_LAB.steel);
  group.add(mesh(new CylinderGeometry(0.025, 0.025, 2.1, 6), steel, 0, 1.9, -0.05).rotateZ(Math.PI / 2));
  for (const x of [-1.02, 1.02]) group.add(mesh(new BoxGeometry(0.05, 0.05, 0.35), steel, x, 1.9, -0.17));
  group.add(mesh(new BoxGeometry(2.1, 0.04, 0.4), steel, 0, 2.2, -0.15));
  const random = seededRandom(212);
  for (let i = 0; i < 5; i++) {
    const coat = hangingCoat(kit, UNIFORM, -0.8 + i * 0.4, (random() - 0.5) * 0.3);
    coat.position.z = -0.05;
    coat.add(mesh(new BoxGeometry(0.07, 0.08, 0.02), kit.toon(HAZARD), 0.08, -0.25, 0.14));
    group.add(coat);
    // A cap on the shelf for each.
    group.add(mesh(new CylinderGeometry(0.13, 0.14, 0.08, 10), kit.toon(UNIFORM), -0.8 + i * 0.4, 2.26, -0.15));
  }
  return group;
}

/**
 * The blaster's charging pegs on the back wall: a plate, two pegs, and a
 * charge bar that breathes while it's charging. The blaster on them is drawn
 * by the armoury, so it can go when it's taken.
 */
export function chargingPegs(kit: PropKit) {
  const group = new Group();
  group.add(mesh(new BoxGeometry(1.4, 0.9, 0.06), kit.toon(NIGHT_LAB.cable), 0, 1.35, -0.145));
  group.add(mesh(new BoxGeometry(1.4, 0.05, 0.08), kit.toon(HAZARD), 0, 0.88, -0.14));
  for (const x of [-0.25, 0.25])
    group.add(
      mesh(new CylinderGeometry(0.025, 0.025, 0.22, 5), kit.toon(NIGHT_LAB.steel), x, 1.22, -0.03).rotateX(Math.PI / 2)
    );
  const charge = new MeshBasicMaterial({ color: NIGHT_LAB.fluid });
  group.add(noInk(mesh(new BoxGeometry(0.9, 0.05, 0.02), charge, 0, 1.7, -0.11)));
  if (!kit.reducedMotion) kit.animate((t) => charge.color.setHex(Math.sin(t * 1.6) > 0 ? NIGHT_LAB.fluid : 0x3f8f7f));
  return group;
}

/** The ship's other blasters, sealed in a crate, uncharged: hazard-banded, a red seal on its lid. */
export function blasterCrate(kit: PropKit) {
  const group = new Group();
  group.add(mesh(new BoxGeometry(1.6, 0.76, 1), kit.toon(CRATE), 0, 0.38));
  group.add(mesh(new BoxGeometry(1.64, 0.06, 1.04), kit.toon(NIGHT_LAB.steel), 0, 0.79));
  group.add(mesh(new BoxGeometry(1.62, 0.1, 1.02), kit.toon(HAZARD), 0, 0.5));
  group.add(mesh(new BoxGeometry(0.16, 0.05, 0.16), kit.toon(NIGHT_LAB.alert), 0.5, 0.83, 0.3));
  return group;
}

/** How far the dead camera hangs off true: drooped (as any camera that's off), and rolled on its mount. */
const DEAD_ROLL = 0.35;

/**
 * The armoury's camera, out of order: drooped, lens dark, rolled off true on
 * its mount, a cable hanging loose. `back` is the way to the wall it's on;
 * `yaw`, the way it was aimed.
 */
export function deadCamera(kit: PropKit, back: number, yaw: number) {
  const camera = securityCamera(kit, back);
  camera.aim(yaw, false);
  camera.head.rotation.z = DEAD_ROLL;
  const cable = new Group();
  cable.rotation.y = back;
  cable.add(mesh(new CylinderGeometry(0.015, 0.015, 0.55, 5), kit.toon(NIGHT_LAB.ink), 0.06, -0.2, -0.3).rotateZ(0.2));
  camera.root.add(cable);
  return camera;
}

const ORDER_W = 128;
const ORDER_H = 176;

/** The work order: a sheet of alien writing, the camera sketched on it, a red "tomorrow" stamp. */
function drawWorkOrder(g: CanvasRenderingContext2D) {
  g.fillStyle = '#f4efe2';
  g.fillRect(0, 0, ORDER_W, ORDER_H);
  const random = seededRandom(1212);
  glyphs(g, 10, 12, ORDER_W - 20, 2, random);
  // The camera, sketched, crossed out.
  g.strokeStyle = '#2a2f4a';
  g.lineWidth = 2;
  g.strokeRect(36, 44, 44, 24);
  g.beginPath();
  g.moveTo(80, 50);
  g.lineTo(94, 46);
  g.lineTo(94, 66);
  g.lineTo(80, 62);
  g.stroke();
  g.strokeStyle = '#ff5b4a';
  g.beginPath();
  g.moveTo(30, 40);
  g.lineTo(100, 74);
  g.stroke();
  glyphs(g, 10, 90, ORDER_W - 20, 4, random);
  g.save();
  g.translate(ORDER_W / 2, 150);
  g.rotate(-0.12);
  g.strokeStyle = '#ff5b4a';
  g.lineWidth = 3;
  g.strokeRect(-40, -12, 80, 24);
  g.restore();
}

/** The work order on the desk, on a clipboard: the armoury camera, to be fixed tomorrow. Lies flat. */
export function workOrder(kit: PropKit) {
  const canvas = document.createElement('canvas');
  canvas.width = ORDER_W;
  canvas.height = ORDER_H;
  const g = canvas.getContext('2d');
  if (g) drawWorkOrder(g);
  const texture = new CanvasTexture(canvas);
  texture.colorSpace = SRGBColorSpace;
  const group = new Group();
  group.add(mesh(new BoxGeometry(0.24, 0.012, 0.32), kit.toon(0x8a6a4a), 0, 0.006));
  group.add(mesh(new BoxGeometry(0.1, 0.02, 0.03), kit.toon(NIGHT_LAB.steel), 0, 0.016, -0.14));
  const sheet = mesh(new PlaneGeometry(0.21, 0.29), kit.toon(0xffffff, { map: texture }), 0, 0.014, 0.01);
  sheet.rotation.x = -Math.PI / 2;
  group.add(noInk(sheet));
  return group;
}
