import {
  BoxGeometry,
  ConeGeometry,
  CylinderGeometry,
  Group,
  PlaneGeometry,
  SphereGeometry,
  TorusGeometry
} from 'three';
import { paintedTexture } from './analysisProps';
import { hangingCoat } from './deckProps';
import { mesh, noInk, type PropKit } from './labProps';
import { drawStreet } from './labScreens';
import { NIGHT_LAB, seededRandom } from './toon';

/**
 * The lead researcher's office (#260): the room shows the lead coming round
 * to subject 3 being a person, not a specimen. The corkboard of its own
 * drawings, pinned in order as evidence; the reading corner where the lead
 * studies them. (The desk, the books and the whiteboard are in
 * `archiveProps`.) Each builder's front faces +z, its footprint centred on
 * the origin; a piece on a wall has its back at -depth/2.
 */

/**
 * The lead's notes under the drawings, first to last (#260): from a reflex to
 * someone who draws. Their wording is Danilo's to sign off.
 */
const CORKBOARD_NOTES = [
  'stimulus response?',
  'its own rooms, from memory. why?',
  'nothing in the sim prompted this.',
  'it draws for itself.'
] as const;

const INK = '#1a1a1a';
const PAPER = '#f4efe2';
const MARKER = '#1d2a6a';
const STRING = '#c0392b';
const HAND = '"Segoe Print", "Bradley Hand", "Comic Sans MS", cursive';

/** The corkboard's canvas: 500 px a metre across its 3 m × 1.2 m. */
const BOARD = { w: 1500, h: 600, metresW: 3, metresH: 1.2 } as const;
/** Each drawing's page on it: where it's pinned (its top middle), and its tilt. */
const PAGES = [
  { x: 330, y: 46, tilt: -0.03 },
  { x: 625, y: 58, tilt: 0.025 },
  { x: 920, y: 44, tilt: -0.02 },
  { x: 1215, y: 54, tilt: 0.035 }
] as const;
const PAGE = { w: 230, h: 290 } as const;
/** The photo of pod 3, where the string starts. */
const PHOTO = { x: 100, y: 70, w: 140, h: 170 } as const;

/** Cicka, Danilo's cat in the Ridge, from the sketchbook's own sheet: a frame is 128 × 96, twelve in a row. */
const CICKA_SHEET = `${import.meta.env.BASE_URL}assets/ridge/cicka/cicka-spritesheet.png`;
const CICKA_FRAME = { w: 128, h: 96 } as const;
/** Sitting up, looking out; curled up asleep. */
const CICKA_SITTING = 0;
const CICKA_ASLEEP = 11;

function stroke(g: CanvasRenderingContext2D, points: ReadonlyArray<readonly [number, number]>) {
  g.beginPath();
  points.forEach(([x, y], i) => (i ? g.lineTo(x, y) : g.moveTo(x, y)));
  g.stroke();
}

/** The hobbies room, in ink: the room from its doorway, an easel, a guitar against the wall, a bag hanging. */
function drawHobbiesRoom(g: CanvasRenderingContext2D, w: number, h: number) {
  g.strokeStyle = INK;
  g.lineWidth = 2.5;
  g.lineJoin = 'round';
  // The back wall, and the floor and ceiling running to the corners.
  const back = { x0: w * 0.25, y0: h * 0.22, x1: w * 0.78, y1: h * 0.66 };
  g.strokeRect(back.x0, back.y0, back.x1 - back.x0, back.y1 - back.y0);
  stroke(g, [
    [0, h * 0.04],
    [back.x0, back.y0]
  ]);
  stroke(g, [
    [w, h * 0.04],
    [back.x1, back.y0]
  ]);
  stroke(g, [
    [0, h * 0.95],
    [back.x0, back.y1]
  ]);
  stroke(g, [
    [w, h * 0.95],
    [back.x1, back.y1]
  ]);
  // The easel, a canvas on it with a scribble.
  stroke(g, [
    [w * 0.15, h * 0.88],
    [w * 0.24, h * 0.36],
    [w * 0.33, h * 0.88]
  ]);
  g.strokeRect(w * 0.13, h * 0.4, w * 0.22, h * 0.22);
  stroke(g, [
    [w * 0.16, h * 0.55],
    [w * 0.2, h * 0.46],
    [w * 0.25, h * 0.56],
    [w * 0.31, h * 0.47]
  ]);
  // The guitar against the back wall.
  g.beginPath();
  g.ellipse(w * 0.5, h * 0.6, w * 0.06, h * 0.06, 0, 0, Math.PI * 2);
  g.ellipse(w * 0.5, h * 0.5, w * 0.045, h * 0.045, 0, 0, Math.PI * 2);
  g.stroke();
  stroke(g, [
    [w * 0.5, h * 0.46],
    [w * 0.53, h * 0.28]
  ]);
  // The bag, hanging from the ceiling on its chain.
  stroke(g, [
    [w * 0.72, h * 0.1],
    [w * 0.72, h * 0.3]
  ]);
  g.strokeRect(w * 0.67, h * 0.3, w * 0.1, h * 0.32);
}

/** A cat, in a few lines: what the page shows until the sketchbook's own drawing has loaded. */
function drawCatOutline(g: CanvasRenderingContext2D, w: number, h: number) {
  g.strokeStyle = INK;
  g.lineWidth = 2.5;
  g.beginPath();
  g.ellipse(w * 0.5, h * 0.62, w * 0.22, h * 0.16, 0, 0, Math.PI * 2);
  g.moveTo(w * 0.72, h * 0.42);
  g.arc(w * 0.64, h * 0.42, w * 0.08, 0, Math.PI * 2);
  g.stroke();
}

/** A sketchbook page torn out: paper, a perforated edge along the top, `draw` in its middle. */
function drawPage(g: CanvasRenderingContext2D, draw: (g: CanvasRenderingContext2D, w: number, h: number) => void) {
  g.fillStyle = PAPER;
  g.fillRect(0, 0, PAGE.w, PAGE.h);
  g.fillStyle = 'rgba(0,0,0,0.12)';
  for (let x = 4; x < PAGE.w; x += 9) g.fillRect(x, 3, 4, 3);
  g.save();
  g.translate(15, 30);
  draw(g, PAGE.w - 30, PAGE.h - 60);
  g.restore();
}

/** The street from the sim, on a page: the 320 × 200 drawing, scaled to fit. */
function streetOn(g: CanvasRenderingContext2D, w: number, h: number) {
  const scale = Math.min(w / 320, h / 200);
  g.save();
  g.translate(0, (h - 200 * scale) / 2);
  g.scale(scale, scale);
  drawStreet(g);
  g.restore();
}

/** Cicka's frame `frame` of the sheet, on a page; a few lines in its place until the sheet has loaded. */
const cickaOn =
  (sheet: HTMLImageElement | null, frame: number) => (g: CanvasRenderingContext2D, w: number, h: number) => {
    if (!sheet) return drawCatOutline(g, w, h);
    const scale = w / CICKA_FRAME.w;
    const tall = CICKA_FRAME.h * scale;
    g.drawImage(sheet, frame * CICKA_FRAME.w, 0, CICKA_FRAME.w, CICKA_FRAME.h, 0, (h - tall) / 2, w, tall);
  };

/** A note on an index card in marker, under its page; the last underlined twice. */
function drawCard(g: CanvasRenderingContext2D, x: number, y: number, text: string, last: boolean, tilt: number) {
  g.save();
  g.translate(x, y);
  g.rotate(tilt);
  g.fillStyle = '#fbf8ef';
  g.fillRect(-110, 0, 220, 96);
  g.fillStyle = 'rgba(90,120,170,0.35)';
  g.fillRect(-110, 18, 220, 2);
  g.fillStyle = MARKER;
  g.font = `bold 24px ${HAND}`;
  g.textAlign = 'center';
  g.textBaseline = 'middle';
  // Broken over two lines where it's long.
  const words = text.split(' ');
  const half = Math.ceil(words.length / 2);
  const lines =
    g.measureText(text).width > 200 ? [words.slice(0, half).join(' '), words.slice(half).join(' ')] : [text];
  lines.forEach((line, i) => g.fillText(line, 0, 50 + (i - (lines.length - 1) / 2) * 28));
  if (last) {
    g.strokeStyle = MARKER;
    g.lineWidth = 3;
    for (const dy of [70, 77])
      stroke(g, [
        [-80, dy],
        [80, dy - 2]
      ]);
  }
  g.restore();
}

/** A pin's head at (x, y). */
function pin(g: CanvasRenderingContext2D, x: number, y: number) {
  g.fillStyle = STRING;
  g.beginPath();
  g.arc(x, y, 7, 0, Math.PI * 2);
  g.fill();
}

/** A marker arrow from one page to the next. */
function arrow(g: CanvasRenderingContext2D, x0: number, x1: number, y: number) {
  g.strokeStyle = MARKER;
  g.lineWidth = 4;
  stroke(g, [
    [x0, y],
    [x1, y - 4]
  ]);
  stroke(g, [
    [x1 - 14, y - 14],
    [x1, y - 4],
    [x1 - 12, y + 8]
  ]);
}

/** The photo of pod 3: the pod, its glass, the number. */
function drawPodPhoto(g: CanvasRenderingContext2D) {
  const { x, y, w, h } = PHOTO;
  g.fillStyle = '#f4f4f0';
  g.fillRect(x, y, w, h);
  g.fillStyle = '#1b2236';
  g.fillRect(x + 10, y + 10, w - 20, h - 50);
  g.fillStyle = '#57c4b8';
  g.beginPath();
  g.ellipse(x + w / 2, y + 70, 30, 48, 0, 0, Math.PI * 2);
  g.fill();
  g.fillStyle = INK;
  g.font = `bold 30px ${HAND}`;
  g.textAlign = 'center';
  g.textBaseline = 'middle';
  g.fillText('3', x + w / 2, y + h - 22);
}

/**
 * The corkboard (#260): the pod 3 photo, then the drawings in the order it
 * made them, a marker arrow from each to the next, the lead's note on a card
 * under each, and the red string from the pod through every pin.
 */
function drawCorkboard(g: CanvasRenderingContext2D, sheet: HTMLImageElement | null) {
  const random = seededRandom(260);
  g.fillStyle = '#b08458';
  g.fillRect(0, 0, BOARD.w, BOARD.h);
  // Cork: a speckle.
  for (let i = 0; i < 2600; i++) {
    g.fillStyle = random() < 0.5 ? 'rgba(90,60,30,0.25)' : 'rgba(220,190,140,0.25)';
    g.fillRect(random() * BOARD.w, random() * BOARD.h, 3, 3);
  }
  g.strokeStyle = '#5a3a24';
  g.lineWidth = 18;
  g.strokeRect(9, 9, BOARD.w - 18, BOARD.h - 18);
  drawPodPhoto(g);
  const drawings = [streetOn, drawHobbiesRoom, cickaOn(sheet, CICKA_SITTING), cickaOn(sheet, CICKA_ASLEEP)];
  PAGES.forEach(({ x, y, tilt }, i) => {
    g.save();
    g.translate(x, y);
    g.rotate(tilt);
    g.translate(-PAGE.w / 2, 0);
    g.shadowColor = 'rgba(0,0,0,0.35)';
    g.shadowOffsetY = 4;
    g.shadowBlur = 6;
    g.fillStyle = PAPER;
    g.fillRect(0, 0, PAGE.w, PAGE.h);
    g.shadowColor = 'transparent';
    drawPage(g, drawings[i]);
    g.restore();
    drawCard(g, x, y + PAGE.h + 18, CORKBOARD_NOTES[i], i === PAGES.length - 1, -tilt);
    if (i) arrow(g, PAGES[i - 1].x + PAGE.w / 2 + 6, x - PAGE.w / 2 - 6, y + PAGE.h / 2);
  });
  // The string: from the pod's photo, through each page's pin, sagging between them.
  const pins = [{ x: PHOTO.x + PHOTO.w / 2, y: PHOTO.y + 10 }, ...PAGES.map(({ x, y }) => ({ x, y: y + 10 }))];
  g.strokeStyle = STRING;
  g.lineWidth = 3;
  g.beginPath();
  pins.forEach((at, i) => {
    if (!i) return g.moveTo(at.x, at.y);
    const from = pins[i - 1];
    g.quadraticCurveTo((from.x + at.x) / 2, Math.max(from.y, at.y) + 30, at.x, at.y);
  });
  g.stroke();
  for (const at of pins) pin(g, at.x, at.y);
}

/** The sketchbook's sheet, loaded once for every corkboard built: Cicka's drawings come from it. */
let cickaSheet: Promise<HTMLImageElement> | null = null;
function loadCickaSheet() {
  cickaSheet ??= new Promise((resolve, reject) => {
    const image = new Image();
    image.onload = () => resolve(image);
    image.onerror = reject;
    image.src = CICKA_SHEET;
  });
  return cickaSheet;
}

/**
 * The corkboard on the wall opposite the desk (#260), where the lead looks up
 * at it: subject 3's own drawings from the sim, pinned in order as evidence
 * (the street, the hobbies room, Cicka, Cicka asleep), the lead's notes under
 * them, a red string from the photo of pod 3 through every pin.
 */
export function pinboard(kit: PropKit) {
  const group = new Group();
  group.add(mesh(new BoxGeometry(BOARD.metresW, BOARD.metresH, 0.04), kit.toon(0x8a6a4a), 0, 1.5, -0.005));
  const map = paintedTexture(BOARD.w, BOARD.h, (g) => drawCorkboard(g, null));
  group.add(noInk(mesh(new PlaneGeometry(BOARD.metresW, BOARD.metresH), kit.toon(0xffffff, { map }), 0, 1.5, 0.016)));
  // Cicka's pages, once the sketchbook's sheet is in.
  loadCickaSheet()
    .then((sheet) => {
      const g = (map.image as HTMLCanvasElement).getContext('2d');
      if (!g) return;
      drawCorkboard(g, sheet);
      map.needsUpdate = true;
    })
    .catch(() => {});
  const pinMaterial = kit.toon(NIGHT_LAB.alert);
  const toWorld = (px: number, py: number) => [
    (px / BOARD.w - 0.5) * BOARD.metresW,
    1.5 + (0.5 - py / BOARD.h) * BOARD.metresH
  ];
  for (const { x, y } of [{ x: PHOTO.x + PHOTO.w / 2, y: PHOTO.y }, ...PAGES]) {
    const [wx, wy] = toWorld(x, y + 10);
    group.add(mesh(new SphereGeometry(0.018, 6, 4), pinMaterial, wx, wy, 0.03));
  }
  return group;
}

/** A sheet of paper `w` × `d` lying flat, face up, painted by `paint` on a canvas `px` across. */
function sheetFlat(kit: PropKit, w: number, d: number, px: number, paint: (g: CanvasRenderingContext2D) => void) {
  const map = paintedTexture(px, Math.round((px * d) / w), paint);
  const sheet = noInk(mesh(new PlaneGeometry(w, d), kit.toon(0xffffff, { map })));
  sheet.rotation.x = -Math.PI / 2;
  return sheet;
}

/**
 * The lead's armchair, where it reads (#260): tall in the back, for its kind,
 * deep in the seat, upholstered in the ship's muted plum.
 */
export function readingChair(kit: PropKit) {
  const group = new Group();
  const cloth = kit.toon(0x5a4a6a);
  const dark = kit.toon(0x3e3250);
  group.add(mesh(new BoxGeometry(0.85, 0.36, 0.8), dark, 0, 0.2));
  group.add(mesh(new BoxGeometry(0.66, 0.14, 0.7), cloth, 0, 0.45, 0.04));
  const back = mesh(new BoxGeometry(0.85, 1.3, 0.18), cloth, 0, 0.95, -0.33);
  back.rotation.x = -0.1;
  group.add(back);
  for (const sx of [-0.36, 0.36]) group.add(mesh(new BoxGeometry(0.13, 0.32, 0.78), dark, sx, 0.5, 0));
  return group;
}

/** A thumbnail of the street, as the lead printed it to take home: on the stack by the chair. */
function drawPrintedStreet(g: CanvasRenderingContext2D) {
  const { width: w, height: h } = g.canvas;
  g.fillStyle = PAPER;
  g.fillRect(0, 0, w, h);
  g.save();
  g.translate(w * 0.06, h * 0.3);
  g.scale((w * 0.88) / 320, (w * 0.88) / 320);
  drawStreet(g);
  g.restore();
}

/** A mug left on the table: a skin on what's in it, long gone cold, no steam. */
function coldMug(kit: PropKit) {
  const group = new Group();
  group.add(mesh(new CylinderGeometry(0.045, 0.04, 0.1, 10), kit.toon(0xc8b4c6), 0, 0.05));
  group.add(mesh(new TorusGeometry(0.025, 0.008, 4, 8), kit.toon(0xc8b4c6), 0.05, 0.05).rotateY(Math.PI / 2));
  const drink = mesh(new CylinderGeometry(0.04, 0.04, 0.004, 10), kit.toon(0x3a2a20), 0, 0.09);
  group.add(drink);
  return group;
}

/** A reading lamp, switched off: the lead turned it off going home; the desk lamp it forgot. */
function readingLamp(kit: PropKit) {
  const group = new Group();
  const steel = kit.toon(NIGHT_LAB.steel);
  group.add(mesh(new CylinderGeometry(0.07, 0.08, 0.03, 8), steel, 0, 0.015));
  group.add(mesh(new CylinderGeometry(0.012, 0.012, 0.4, 5), steel, 0, 0.22));
  group.add(mesh(new ConeGeometry(0.13, 0.16, 10, 1, true), kit.toon(0x6a5a7a), 0, 0.44));
  return group;
}

/**
 * The side table by the armchair (#260): its lamp (off), a cold mug, the
 * printed sketches in a stack. The lead's notebook, open on it, is a page to
 * read (`readables`), laid in front of them.
 */
export function sideTable(kit: PropKit) {
  const group = new Group();
  const wood = kit.toon(0x6a4a3a);
  group.add(mesh(new BoxGeometry(1.1, 0.04, 0.6), wood, 0, 0.6));
  for (const [sx, sz] of [
    [-0.5, -0.25],
    [0.5, -0.25],
    [-0.5, 0.25],
    [0.5, 0.25]
  ])
    group.add(mesh(new BoxGeometry(0.04, 0.58, 0.04), wood, sx, 0.29, sz));
  const lamp = readingLamp(kit);
  lamp.position.set(-0.4, 0.62, -0.15);
  const mug = coldMug(kit);
  mug.position.set(0.43, 0.62, 0.18);
  group.add(lamp, mug);
  // The printed sketches, squared up roughly, the street on top.
  const random = seededRandom(2600);
  for (let i = 0; i < 5; i++) {
    const top = i === 4;
    const sheet = top
      ? sheetFlat(kit, 0.2, 0.26, 160, drawPrintedStreet)
      : noInk(mesh(new PlaneGeometry(0.2, 0.26), kit.toon(NIGHT_LAB.paper)));
    sheet.rotation.x = -Math.PI / 2;
    sheet.rotation.z = (random() - 0.5) * 0.3;
    sheet.position.set(0.33, 0.622 + i * 0.003, -0.14);
    group.add(sheet);
  }
  return group;
}

/** The coat stand by the door, the lead's lab coat hung on it at the end of its day. */
export function coatStand(kit: PropKit) {
  const group = new Group();
  const wood = kit.toon(0x4a3428);
  group.add(mesh(new CylinderGeometry(0.025, 0.03, 1.9, 6), wood, 0, 0.95));
  for (let i = 0; i < 3; i++) {
    const foot = mesh(new BoxGeometry(0.05, 0.04, 0.5), wood, 0, 0.02, 0);
    foot.rotation.y = (i / 3) * Math.PI;
    group.add(foot);
  }
  group.add(hangingCoat(kit, 0xe4e2ee, 0, 0.3));
  return group;
}
