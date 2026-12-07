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
import { glyphs } from './laundryProps';
import { NIGHT_LAB, seededRandom } from './toon';

/**
 * The bridge checkpoint (#213): the visitors' log on the sign-in desk, the
 * guards' weapon rack, the coffee station the runner works at, the visitors'
 * bench, the comms panel to the bridge. Each builder's front faces +z, its
 * footprint centred on the origin; a piece on a wall has its back at -depth/2.
 */

const HAZARD = 0xffc23d;
const WOOD = 0x8a6a4a;
const RIFLE = 0x4a5578;

const LOG_W = 256;
const LOG_H = 192;
const INK = '#2a2f4a';
const RED = '#ff5b4a';
const ROW_H = 18;
const FIRST_ROW = 26;
/** Where the in and out columns start on a page, from its left edge. */
const IN_AT = 66;
const OUT_AT = 96;
/** The row on the right-hand page whose visitor never signed out. */
const OPEN_ROW = 6;

/** A page's ruling: a header of three column marks, a rule under it, the column lines down it. */
function rulePage(g: CanvasRenderingContext2D, x: number, random: () => number) {
  const w = LOG_W / 2;
  g.strokeStyle = '#c9c2ae';
  g.lineWidth = 1;
  for (let y = FIRST_ROW + ROW_H; y < LOG_H - 4; y += ROW_H) {
    g.beginPath();
    g.moveTo(x + 4, y);
    g.lineTo(x + w - 4, y);
    g.stroke();
  }
  for (const at of [IN_AT - 4, OUT_AT - 4]) {
    g.beginPath();
    g.moveTo(x + at, 8);
    g.lineTo(x + at, LOG_H - 6);
    g.stroke();
  }
  g.strokeStyle = INK;
  g.lineWidth = 1.5;
  g.beginPath();
  g.moveTo(x + 4, FIRST_ROW - 2);
  g.lineTo(x + w - 4, FIRST_ROW - 2);
  g.stroke();
  // The headers, no words: a scribble over the names, an arrow in, an arrow out.
  glyphs(g, x + 6, 8, IN_AT - 14, 1, random);
  arrow(g, x + IN_AT + 2, 15, 1);
  arrow(g, x + OUT_AT + 2, 15, -1);
}

/** A little header arrow into the page (`dir` 1) or out of it (-1), with a bar for the door. */
function arrow(g: CanvasRenderingContext2D, x: number, y: number, dir: 1 | -1) {
  const [from, to] = dir === 1 ? [x, x + 16] : [x + 16, x];
  g.beginPath();
  g.moveTo(from, y);
  g.lineTo(to, y);
  g.moveTo(to - dir * 5, y - 4);
  g.lineTo(to, y);
  g.lineTo(to - dir * 5, y + 4);
  g.moveTo(x + 20, y - 6);
  g.lineTo(x + 20, y + 6);
  g.stroke();
}

/** A time scribbled in a cell: two strokes, a colon, two strokes. */
function time(g: CanvasRenderingContext2D, x: number, y: number, random: () => number) {
  g.strokeStyle = INK;
  g.lineWidth = 1.5;
  for (const at of [0, 6, 16, 22]) {
    g.beginPath();
    g.moveTo(x + at + random() * 2, y + 4);
    g.quadraticCurveTo(x + at + 4, y - 4 - random() * 3, x + at + 1 + random() * 3, y + 7);
    g.stroke();
  }
  g.fillStyle = INK;
  g.fillRect(x + 12, y, 1.5, 1.5);
  g.fillRect(x + 12, y + 4, 1.5, 1.5);
}

/** The empty out cell, ringed twice in red ink by someone who noticed. */
function ringBlank(g: CanvasRenderingContext2D, cx: number, cy: number) {
  g.strokeStyle = RED;
  g.lineWidth = 2.5;
  g.beginPath();
  g.ellipse(cx, cy, 17, 10, -0.08, 0.2, Math.PI * 2 + 0.6);
  g.stroke();
  g.lineWidth = 1.5;
  g.beginPath();
  g.ellipse(cx + 1, cy - 1, 19, 12, 0.06, 0, Math.PI * 2);
  g.stroke();
}

/**
 * The visitors' log: two facing pages ruled in columns, a name, a time in and
 * a time out on every row, but one row near the bottom of the right-hand page:
 * whoever signed in there never signed out, and its empty out cell is ringed.
 */
function drawLog(g: CanvasRenderingContext2D) {
  g.fillStyle = '#f4efe2';
  g.fillRect(0, 0, LOG_W, LOG_H);
  const random = seededRandom(213);
  const rows = Math.floor((LOG_H - FIRST_ROW - 6) / ROW_H);
  for (const page of [0, 1]) {
    const x = page * (LOG_W / 2);
    rulePage(g, x, random);
    const filled = page === 0 ? rows : OPEN_ROW + 2;
    for (let row = 0; row < filled; row++) {
      const y = FIRST_ROW + row * ROW_H + 4;
      glyphs(g, x + 6, y, IN_AT - 14, 1, random);
      time(g, x + IN_AT + 1, y + 2, random);
      if (page === 1 && row === OPEN_ROW) ringBlank(g, x + OUT_AT + 12, y + 5);
      else time(g, x + OUT_AT + 1, y + 2, random);
    }
  }
  // The spine between the pages.
  g.strokeStyle = '#a89f88';
  g.lineWidth = 2;
  g.beginPath();
  g.moveTo(LOG_W / 2, 0);
  g.lineTo(LOG_W / 2, LOG_H);
  g.stroke();
}

/** The visitors' log, open on the sign-in desk, a stylus on a cord beside it. */
export function signInLog(kit: PropKit) {
  const canvas = document.createElement('canvas');
  canvas.width = LOG_W;
  canvas.height = LOG_H;
  const g = canvas.getContext('2d');
  if (g) drawLog(g);
  const texture = new CanvasTexture(canvas);
  texture.colorSpace = SRGBColorSpace;
  const group = new Group();
  group.add(mesh(new BoxGeometry(0.4, 0.03, 0.28), kit.toon(0x7a2d2d), 0, 0.975));
  const pages = mesh(new PlaneGeometry(0.38, 0.26), kit.toon(0xffffff, { map: texture }), 0, 0.992);
  pages.rotation.x = -Math.PI / 2;
  group.add(noInk(pages));
  group.add(
    mesh(new CylinderGeometry(0.008, 0.008, 0.14, 5), kit.toon(NIGHT_LAB.ink), 0.24, 0.975, 0.05).rotateX(Math.PI / 2)
  );
  return group;
}

/** The guards' rifles, racked upright on the wall behind a locking bar, one slot empty. */
export function weaponRack(kit: PropKit) {
  const group = new Group();
  const steel = kit.toon(NIGHT_LAB.steel);
  group.add(mesh(new BoxGeometry(2, 1.8, 0.06), kit.toon(NIGHT_LAB.cable), 0, 1, -0.22));
  group.add(mesh(new BoxGeometry(2, 0.12, 0.4), steel, 0, 0.2, -0.05));
  for (let i = 0; i < 5; i++) {
    if (i === 3) continue;
    const x = -0.8 + i * 0.4;
    const rifle = new Group();
    rifle.position.set(x, 0.3, -0.08);
    rifle.add(mesh(new BoxGeometry(0.1, 1.2, 0.14), kit.toon(RIFLE), 0, 0.6));
    rifle.add(mesh(new BoxGeometry(0.08, 0.2, 0.1), kit.toon(NIGHT_LAB.fluid), 0, 1.25));
    group.add(rifle);
  }
  // The locking bar across them, hazard-striped.
  group.add(mesh(new BoxGeometry(2, 0.06, 0.06), kit.toon(HAZARD), 0, 1.1, 0.05));
  return group;
}

/** The bridge's coffee: a counter, a big machine with its lamp lit, a stack of cups, a tray for the pilot. */
export function coffeeStation(kit: PropKit) {
  const group = new Group();
  group.add(mesh(new BoxGeometry(1.6, 0.9, 0.7), kit.toon(NIGHT_LAB.ceiling), 0, 0.45));
  group.add(mesh(new BoxGeometry(1.64, 0.05, 0.74), kit.toon(NIGHT_LAB.steel), 0, 0.92));
  group.add(mesh(new BoxGeometry(0.6, 0.5, 0.45), kit.toon(NIGHT_LAB.ink), -0.35, 1.2, -0.08));
  group.add(
    noInk(mesh(new BoxGeometry(0.12, 0.05, 0.02), new MeshBasicMaterial({ color: NIGHT_LAB.alert }), -0.35, 1.35, 0.15))
  );
  group.add(mesh(new CylinderGeometry(0.05, 0.04, 0.1, 8), kit.toon(NIGHT_LAB.paper), -0.35, 1.0, 0.1));
  for (let i = 0; i < 4; i++)
    group.add(mesh(new CylinderGeometry(0.05, 0.04, 0.03, 8), kit.toon(NIGHT_LAB.paper), 0.3, 0.96 + i * 0.03, -0.1));
  group.add(mesh(new BoxGeometry(0.4, 0.02, 0.28), kit.toon(WOOD), 0.3, 0.955, 0.15));
  return group;
}

/** A bench for visitors waiting to be signed in. */
export function visitorBench(kit: PropKit) {
  const group = new Group();
  const steel = kit.toon(NIGHT_LAB.steel);
  group.add(mesh(new BoxGeometry(2.2, 0.06, 0.5), kit.toon(NIGHT_LAB.ceiling), 0, 0.43));
  group.add(mesh(new BoxGeometry(2.2, 0.5, 0.06), kit.toon(NIGHT_LAB.ceiling), 0, 0.75, -0.24));
  for (const x of [-0.95, 0.95]) group.add(mesh(new BoxGeometry(0.06, 0.4, 0.45), steel, x, 0.2));
  return group;
}

/** The comms panel to the bridge, on the wall by its door: a grille, a handset, a call key lit. */
export function commsPanel(kit: PropKit) {
  const group = new Group();
  group.add(mesh(new BoxGeometry(0.7, 0.6, 0.06), kit.toon(NIGHT_LAB.steel), 0, 1.3, -0.02));
  for (const y of [1.48, 1.44, 1.4, 1.36])
    group.add(mesh(new BoxGeometry(0.4, 0.015, 0.01), kit.toon(NIGHT_LAB.ink), -0.08, y, 0.015));
  group.add(mesh(new BoxGeometry(0.1, 0.32, 0.08), kit.toon(NIGHT_LAB.ink), 0.24, 1.3, 0.05));
  group.add(
    noInk(
      mesh(new BoxGeometry(0.08, 0.05, 0.02), new MeshBasicMaterial({ color: NIGHT_LAB.fluid }), -0.08, 1.18, 0.015)
    )
  );
  return group;
}
