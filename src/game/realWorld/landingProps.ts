import { BoxGeometry, CanvasTexture, CylinderGeometry, Group, PlaneGeometry, SRGBColorSpace } from 'three';
import { mesh, type PropKit } from './labProps';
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
