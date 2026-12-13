import { BoxGeometry, CanvasTexture, CylinderGeometry, Group, PlaneGeometry, SRGBColorSpace } from 'three';
import { paintedTexture } from './analysisProps';
import { mesh, noInk, type PropKit } from './labProps';
import { glyphs } from './laundryProps';
import { NIGHT_LAB, seededRandom } from './toon';

/**
 * The research floor's landing (#232): a delivery for the gowning room on its
 * trolley, and the rota and the ward list on the wall. Each builder's front
 * faces +z, its footprint centred on the origin; a piece on a wall has its
 * back at -depth/2.
 */

const COAT = 0xe8ecf4;

/**
 * A delivery on its way to the gowning room: a flat trolley, crates of pod
 * fluid (the same glow as in the pods), clean coats folded on top.
 */
export function deliveryCart(kit: PropKit) {
  const group = new Group();
  const steel = kit.toon(NIGHT_LAB.steel);
  group.add(mesh(new BoxGeometry(2, 0.08, 1), steel, 0, 0.3));
  for (const x of [-0.85, 0.85])
    for (const z of [-0.4, 0.4])
      group.add(
        mesh(new CylinderGeometry(0.08, 0.08, 0.06, 10), kit.toon(NIGHT_LAB.ink), x, 0.08, z).rotateX(Math.PI / 2)
      );
  // A push bar at the back end.
  group.add(mesh(new BoxGeometry(0.06, 0.7, 0.9), steel, -0.97, 0.65));
  // Two crates of pod fluid, bottles showing over their sides.
  for (const x of [-0.45, 0.25]) {
    group.add(mesh(new BoxGeometry(0.6, 0.35, 0.8), kit.toon(NIGHT_LAB.crate), x, 0.52));
    for (const dz of [-0.22, 0, 0.22])
      group.add(mesh(new CylinderGeometry(0.06, 0.06, 0.2, 8), kit.toon(NIGHT_LAB.fluid), x, 0.79, dz));
  }
  // Clean coats, folded, a short stack.
  for (let i = 0; i < 3; i++) group.add(mesh(new BoxGeometry(0.5, 0.07, 0.6), kit.toon(COAT), 0.72, 0.38 + i * 0.075));
  return group;
}

const SHEET = { w: 256, h: 160 };

/**
 * The rota and the ward list, side by side in the ship's script: the ward
 * list's four subjects, one line just flagged (his).
 */
function drawWardList(g: CanvasRenderingContext2D) {
  const random = seededRandom(232);
  g.fillStyle = '#1d2340';
  g.fillRect(0, 0, SHEET.w, SHEET.h);
  // The rota: a grid of shifts.
  g.fillStyle = '#f4efe2';
  g.fillRect(10, 10, 110, 140);
  glyphs(g, 16, 16, 98, 1, random);
  g.strokeStyle = '#8b8fa8';
  g.lineWidth = 1;
  for (let row = 0; row < 7; row++) g.strokeRect(16, 32 + row * 16, 98, 16);
  for (let row = 0; row < 7; row++) glyphs(g, 20, 34 + row * 16, 60, 1, random);
  // The ward list: four subjects, a line each.
  g.fillStyle = '#f4efe2';
  g.fillRect(136, 10, 110, 140);
  glyphs(g, 142, 16, 98, 1, random);
  for (let line = 0; line < 4; line++) {
    const y = 40 + line * 26;
    if (line === 2) {
      // Just flagged: a red band behind it, a mark in the margin.
      g.fillStyle = '#ff5b4a';
      g.globalAlpha = 0.35;
      g.fillRect(138, y - 4, 106, 20);
      g.globalAlpha = 1;
      g.fillRect(238, y - 2, 6, 14);
    }
    glyphs(g, 144, y, 88, 1, random);
  }
}

/** The rota and the ward list on the landing's wall, by the lift. */
export function wardList(kit: PropKit) {
  const canvas = document.createElement('canvas');
  canvas.width = SHEET.w;
  canvas.height = SHEET.h;
  const g = canvas.getContext('2d');
  if (g) drawWardList(g);
  const texture = new CanvasTexture(canvas);
  texture.colorSpace = SRGBColorSpace;
  const group = new Group();
  group.add(mesh(new BoxGeometry(1.6, 1, 0.04), kit.toon(NIGHT_LAB.steel), 0, 1.5, -0.005));
  group.add(mesh(new PlaneGeometry(1.52, 0.95), kit.toon(0xffffff, { map: texture }), 0, 1.5, 0.017));
  return group;
}

/**
 * The goods-in bay's shelving (#257): what came up the lift, waiting to go
 * on. Crates of pod fluid (the pods' glow) on the lower shelves, clean coats
 * folded on the top one.
 */
export function goodsShelf(kit: PropKit) {
  const group = new Group();
  const steel = kit.toon(NIGHT_LAB.steel);
  for (const x of [-1.25, 1.25]) group.add(mesh(new BoxGeometry(0.06, 2.2, 0.7), steel, x, 1.1, 0));
  const shelves = [0.15, 0.85, 1.55];
  for (const y of shelves) group.add(mesh(new BoxGeometry(2.56, 0.05, 0.68), steel, 0, y, 0));
  // Pod fluid, two crates a shelf on the lower two.
  for (const y of shelves.slice(0, 2))
    for (const x of [-0.6, 0.6]) {
      group.add(mesh(new BoxGeometry(0.9, 0.38, 0.55), kit.toon(NIGHT_LAB.crate), x, y + 0.215, 0));
      for (const dx of [-0.25, 0, 0.25])
        group.add(mesh(new CylinderGeometry(0.06, 0.06, 0.18, 8), kit.toon(NIGHT_LAB.fluid), x + dx, y + 0.47, 0));
    }
  // Folded coats, short stacks along the top shelf.
  for (const x of [-0.8, 0, 0.8])
    for (let i = 0; i < 3; i++)
      group.add(mesh(new BoxGeometry(0.55, 0.07, 0.5), kit.toon(COAT), x, 1.61 + i * 0.075, 0));
  return group;
}

/** The signed-for clipboard (#257), hung on a hook by the lift's doors: a sheet of deliveries, each ticked. */
export function clipboard(kit: PropKit) {
  const map = paintedTexture(96, 128, (g) => {
    const random = seededRandom(257);
    g.fillStyle = '#f4efe2';
    g.fillRect(0, 0, 96, 128);
    for (let row = 0; row < 8; row++) {
      glyphs(g, 8, 18 + row * 13, 60, 1, random);
      // Ticked: signed for.
      g.strokeStyle = '#1d6b3a';
      g.lineWidth = 2;
      g.beginPath();
      g.moveTo(76, 22 + row * 13);
      g.lineTo(80, 26 + row * 13);
      g.lineTo(88, 16 + row * 13);
      g.stroke();
    }
  });
  const group = new Group();
  group.add(mesh(new BoxGeometry(0.3, 0.4, 0.02), kit.toon(0x8a6a4a), 0, 1.35, -0.01));
  group.add(noInk(mesh(new PlaneGeometry(0.26, 0.34), kit.toon(0xffffff, { map }), 0, 1.33, 0.002)));
  group.add(mesh(new BoxGeometry(0.12, 0.04, 0.03), kit.toon(NIGHT_LAB.steel), 0, 1.53, 0.005));
  return group;
}

/**
 * The maintenance notice (#257), pinned by the ward list: the corridor's
 * cameras are on night mode, and their breaker is in the service chase. Big
 * enough to read from the middle of the bay. Its wording is Danilo's to sign off.
 */
export const MAINTENANCE_NOTICE = [
  'MAINTENANCE',
  'Corridor cameras:',
  'NIGHT MODE.',
  'Breaker: service',
  'chase, by the',
  'goods-in bay.'
] as const;

export function maintenanceNotice(kit: PropKit) {
  const map = paintedTexture(256, 320, (g) => {
    g.fillStyle = '#ffe27a';
    g.fillRect(0, 0, 256, 320);
    g.fillStyle = '#1a1a1a';
    g.fillRect(0, 0, 256, 52);
    g.fillStyle = '#ffe27a';
    g.font = 'bold 34px sans-serif';
    g.textAlign = 'center';
    g.textBaseline = 'middle';
    g.fillText(MAINTENANCE_NOTICE[0], 128, 27);
    g.fillStyle = '#1a1a1a';
    g.font = 'bold 27px sans-serif';
    MAINTENANCE_NOTICE.slice(1).forEach((line, i) => g.fillText(line, 128, 88 + i * 46));
  });
  const group = new Group();
  group.add(noInk(mesh(new PlaneGeometry(0.64, 0.8), kit.toon(0xffffff, { map }), 0, 1.5, 0.004)));
  group.add(mesh(new CylinderGeometry(0.02, 0.02, 0.02, 6), kit.toon(0xc0392b), 0.27, 1.87, 0.01).rotateX(Math.PI / 2));
  return group;
}

/** The breaker's handle (#263), by name: the runtime drops it while the corridor's power is off. */
export const BREAKER_HANDLE = 'corridorBreakerHandle';
/** Its status lamp, by name: lit while the power's on. */
export const BREAKER_LAMP = 'corridorBreakerLamp';
/** How far the handle swings down, pulled (radians). */
export const BREAKER_PULLED = 2.6;

/**
 * The corridor's maintenance breaker (#263) on the service chase's wall: a
 * grey box, its label (the corridor's cameras and its night lights, in the
 * ship's script and the camera's mark), a status lamp, and the big handle,
 * up for on. Pulled, the handle swings down.
 */
export function corridorBreaker(kit: PropKit) {
  const group = new Group();
  const steel = kit.toon(NIGHT_LAB.steel);
  group.add(mesh(new BoxGeometry(1.2, 1.1, 0.16), kit.toon(NIGHT_LAB.cable), 0, 1.45, -0.02));
  const map = paintedTexture(256, 64, (g) => {
    g.fillStyle = '#f4efe2';
    g.fillRect(0, 0, 256, 64);
    g.fillStyle = '#1a1a1a';
    g.font = 'bold 26px sans-serif';
    g.textBaseline = 'middle';
    g.fillText('CORRIDOR', 10, 20);
    g.font = 'bold 18px sans-serif';
    g.fillText('cameras · night lights', 10, 48);
  });
  group.add(noInk(mesh(new PlaneGeometry(0.9, 0.22), kit.toon(0xffffff, { map }), -0.05, 1.86, 0.062)));
  // Its status lamp: lit while the power's on (the runtime's).
  const lamp = noInk(mesh(new BoxGeometry(0.08, 0.08, 0.03), kit.toon(NIGHT_LAB.fluid), 0.45, 1.86, 0.07));
  lamp.name = BREAKER_LAMP;
  group.add(lamp);
  // The handle on its pivot: a hazard-yellow grip, up for on.
  const handle = new Group();
  handle.name = BREAKER_HANDLE;
  handle.position.set(0.15, 1.35, 0.08);
  handle.add(mesh(new BoxGeometry(0.06, 0.32, 0.06), steel, 0, 0.16, 0.03));
  handle.add(mesh(new BoxGeometry(0.3, 0.08, 0.08), kit.toon(0xffc23d), 0, 0.33, 0.03));
  group.add(mesh(new BoxGeometry(0.16, 0.16, 0.06), steel, 0.15, 1.35, 0.06));
  group.add(handle);
  return group;
}
