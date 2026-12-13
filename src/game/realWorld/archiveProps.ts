import {
  BoxGeometry,
  ConeGeometry,
  CylinderGeometry,
  Group,
  PlaneGeometry,
  PointLight,
  SphereGeometry,
  type Material
} from 'three';
import { paintedTexture } from './analysisProps';
import { lumpyGeometry, mesh, noInk, sketchTexture, type PropKit } from './labProps';
import { glyphs } from './laundryProps';
import { NIGHT_LAB, seededRandom } from './toon';

/**
 * The research floor's reference store and the lead researcher's office
 * (#233). The store: what came with each subject, tagged, and scanned on the
 * bench to build their simulations. The office: the one room about the
 * aliens themselves. Each builder's front faces +z, its footprint centred on
 * the origin; a piece on a wall has its back at -depth/2. A desk faces the
 * way whoever sits at it looks: they sit at -z.
 */

/**
 * The conclusion on the lead's desk, crossed out and started again, and
 * again (#233). Its wording is Danilo's to sign off.
 */
const CONCLUSION = {
  struck: ['Subject 3 is a pattern.', 'Subject 3 is a tool-user.', 'Subject 3 behaves as'],
  standing: 'Subject 3'
} as const;

const INK = '#1a1a1a';
const PAPER = '#f4efe2';

/** A paper tag: the ship's script, and the subject's number, which reads the same in any script. */
function drawTag(g: CanvasRenderingContext2D, subject: number) {
  g.fillStyle = PAPER;
  g.fillRect(0, 0, 64, 40);
  glyphs(g, 4, 4, 34, 2, seededRandom(subject * 7));
  g.fillStyle = INK;
  g.font = 'bold 26px monospace';
  g.textBaseline = 'middle';
  g.fillText(String(subject), 42, 22);
}

/** A tag on a thing, flat and face up at (x, y, z). */
function tag(kit: PropKit, subject: number, x: number, y: number, z: number) {
  const map = paintedTexture(64, 40, (g) => drawTag(g, subject));
  const label = noInk(mesh(new PlaneGeometry(0.16, 0.1), kit.toon(0xffffff, { map }), x, y, z));
  label.rotation.x = -Math.PI / 2;
  return label;
}

/** Dust: a colour greyed toward the pale film that settles on anything left out long enough. */
function dusty(color: number, amount = 0.35) {
  const dust = 0xb8b4a8;
  const mix = (shift: number) => {
    const a = (color >> shift) & 0xff;
    const b = (dust >> shift) & 0xff;
    return Math.round(a + (b - a) * amount) << shift;
  };
  return mix(16) | mix(8) | mix(0);
}

/** A film of dust, speckled and see-through, laid over a top `w` × `d`. */
function dustFilm(kit: PropKit, w: number, d: number, seed: number) {
  const map = paintedTexture(Math.round(w * 160), Math.round(d * 160), (g) => {
    const { width, height } = g.canvas;
    const random = seededRandom(seed);
    g.fillStyle = 'rgba(200,196,184,0.35)';
    g.fillRect(0, 0, width, height);
    for (let i = 0; i < width * height * 0.02; i++) {
      g.fillStyle = `rgba(214,210,198,${0.3 + random() * 0.5})`;
      g.fillRect(random() * width, random() * height, 1 + random() * 2, 1 + random() * 2);
    }
  });
  const film = noInk(mesh(new PlaneGeometry(w, d), kit.toon(0xffffff, { map, transparent: true, depthWrite: false })));
  film.rotation.x = -Math.PI / 2;
  return film;
}

/** A claw hammer lying on its side, dusty. */
function hammer(kit: PropKit) {
  const group = new Group();
  const handle = mesh(new CylinderGeometry(0.025, 0.03, 0.4, 6), kit.toon(dusty(0x8a5a3a)), 0, 0.03, 0);
  handle.rotation.z = Math.PI / 2;
  group.add(handle);
  group.add(mesh(new BoxGeometry(0.06, 0.05, 0.16), kit.toon(dusty(NIGHT_LAB.steel)), 0.22, 0.03, 0));
  return group;
}

/** A sketchbook, shut, the hammer page tucked in so a corner shows; dust on the cover. */
function sketchbook(kit: PropKit) {
  const group = new Group();
  group.add(mesh(new BoxGeometry(0.3, 0.03, 0.38), kit.toon(dusty(0x2a2f4a, 0.45)), 0, 0.015, 0));
  const page = noInk(
    mesh(new PlaneGeometry(0.24, 0.3), kit.toon(dusty(0xffffff, 0.2), { map: sketchTexture() }), 0.04, 0.032, -0.03)
  );
  page.rotation.x = -Math.PI / 2;
  group.add(page);
  return group;
}

/**
 * The intake tag, long since filled in (#261): the paper gone yellow, a line
 * of the ship's script, the subject's number, and a tick beside it for
 * "scanned". No date anyone could read: how long ago is left open.
 */
function drawIntakeTag(g: CanvasRenderingContext2D) {
  g.fillStyle = '#e4d7b4';
  g.fillRect(0, 0, 96, 48);
  glyphs(g, 4, 4, 52, 3, seededRandom(261));
  g.fillStyle = INK;
  g.font = 'bold 26px monospace';
  g.textBaseline = 'middle';
  g.fillText('3', 60, 24);
  g.strokeStyle = '#2a7a4a';
  g.lineWidth = 3.5;
  g.beginPath();
  g.moveTo(76, 24);
  g.lineTo(82, 32);
  g.lineTo(92, 12);
  g.stroke();
}

/** The scan printout (#261): the same hammer, drawn as the scanner saw it, a wireframe on gridded paper. */
function drawScanPrintout(g: CanvasRenderingContext2D) {
  const { width: w, height: h } = g.canvas;
  g.fillStyle = '#eef0e8';
  g.fillRect(0, 0, w, h);
  g.strokeStyle = 'rgba(90,120,170,0.25)';
  g.lineWidth = 1;
  for (let x = 0; x < w; x += 12) g.strokeRect(x, 0, 0, h);
  for (let y = 0; y < h; y += 12) g.strokeRect(0, y, w, 0);
  g.strokeStyle = '#2a4a8a';
  g.lineWidth = 1.5;
  // A box drawn as a wireframe: its two faces, their corners joined, and a diagonal across each face.
  const box = (x: number, y: number, bw: number, bh: number, dx: number, dy: number) => {
    g.strokeRect(x, y, bw, bh);
    g.strokeRect(x + dx, y - dy, bw, bh);
    g.beginPath();
    for (const [cx, cy] of [
      [x, y],
      [x + bw, y],
      [x, y + bh],
      [x + bw, y + bh]
    ]) {
      g.moveTo(cx, cy);
      g.lineTo(cx + dx, cy - dy);
    }
    g.moveTo(x, y);
    g.lineTo(x + bw, y + bh);
    g.moveTo(x + dx, y - dy);
    g.lineTo(x + bw + dx, y + bh - dy);
    g.stroke();
  };
  // The handle, long and thin, and the head across its end, with the claw.
  box(w * 0.12, h * 0.46, w * 0.56, h * 0.08, 10, 8);
  box(w * 0.66, h * 0.26, w * 0.12, h * 0.46, 10, 8);
  g.beginPath();
  g.moveTo(w * 0.78, h * 0.3);
  g.quadraticCurveTo(w * 0.9, h * 0.24, w * 0.9, h * 0.12);
  g.stroke();
  // A line of script at the foot, and the subject's number.
  glyphs(g, 8, h - 22, w * 0.6, 1, seededRandom(3));
  g.fillStyle = INK;
  g.font = 'bold 16px monospace';
  g.textBaseline = 'middle';
  g.fillText('3', w - 22, h - 14);
}

/** A sheet of paper `w` × `d` lying flat, face up, painted by `paint`. */
function paperFlat(kit: PropKit, w: number, d: number, paint: (g: CanvasRenderingContext2D) => void) {
  const map = paintedTexture(Math.round(w * 640), Math.round(d * 640), paint);
  const sheet = noInk(mesh(new PlaneGeometry(w, d), kit.toon(0xffffff, { map })));
  sheet.rotation.x = -Math.PI / 2;
  return sheet;
}

/**
 * The scanning bench by the door: a ring that passes over what's laid under
 * it. On it, tagged subject 3: a hammer and a sketchbook, what Danilo had on
 * him when he was taken (#261). The bench reads as long finished, not
 * tonight's work: dust over everything, the ring parked at the end of its
 * rails under a dust cover with its lamp dark, an old intake tag with a
 * "scanned" tick, and the scan's printout by the hammer, the same hammer as a
 * wireframe: the sim's hammer was built from it.
 */
export function scanBench(kit: PropKit) {
  const group = new Group();
  const steel = kit.toon(dusty(NIGHT_LAB.steel, 0.2));
  group.add(mesh(new BoxGeometry(3.4, 0.08, 0.9), kit.toon(dusty(NIGHT_LAB.wall, 0.15)), 0, 0.9));
  for (const sx of [-1.55, 1.55]) group.add(mesh(new BoxGeometry(0.12, 0.86, 0.8), steel, sx, 0.43));
  const film = dustFilm(kit, 3.36, 0.86, 261);
  film.position.y = 0.942;
  group.add(film);
  // The scanning ring, parked at the end of its rails, its lamp off.
  const ring = new Group();
  ring.position.set(1.35, 0.94, 0);
  for (const sz of [-0.4, 0.4]) ring.add(mesh(new BoxGeometry(0.08, 0.6, 0.06), steel, 0, 0.3, sz));
  ring.add(mesh(new BoxGeometry(0.08, 0.08, 0.86), steel, 0, 0.6, 0));
  ring.add(mesh(new BoxGeometry(0.02, 0.02, 0.7), kit.toon(NIGHT_LAB.cable), -0.05, 0.55, 0));
  // Its dust cover: a cloth sagging over the frame, hanging past the sides.
  const cloth = kit.toon(dusty(0x6a7a9a, 0.4));
  ring.add(mesh(new BoxGeometry(0.24, 0.05, 0.98), cloth, 0, 0.66, 0));
  for (const sz of [-0.47, 0.47]) {
    const drape = mesh(new BoxGeometry(0.22, 0.46, 0.04), cloth, 0, 0.42, sz);
    drape.rotation.x = sz > 0 ? 0.08 : -0.08;
    ring.add(drape);
  }
  group.add(ring);
  const tool = hammer(kit);
  tool.position.set(0.25, 0.94, 0.05);
  tool.rotation.y = 0.3;
  const book = sketchbook(kit);
  book.position.set(-0.5, 0.94, 0);
  book.rotation.y = -0.2;
  const printout = paperFlat(kit, 0.3, 0.21, drawScanPrintout);
  printout.position.set(0.8, 0.945, 0.12);
  printout.rotation.z = -0.12;
  const intake = paperFlat(kit, 0.18, 0.09, drawIntakeTag);
  intake.position.set(0.3, 0.946, 0.3);
  intake.rotation.z = 0.15;
  group.add(tool, book, printout, intake, tag(kit, 3, -0.22, 0.98, 0.15));
  return group;
}

/** A shelving unit `width` across: uprights and four boards, the first at the floor. */
function shelving(kit: PropKit, width: number) {
  const group = new Group();
  const steel = kit.toon(NIGHT_LAB.steel);
  const posts = Math.round(width / 2);
  for (let i = 0; i <= posts; i++)
    for (const sz of [-0.4, 0.4])
      group.add(mesh(new BoxGeometry(0.05, 2.2, 0.05), steel, -width / 2 + (i * width) / posts, 1.1, sz));
  for (const y of [0.1, 0.65, 1.2, 1.75, 2.18]) group.add(mesh(new BoxGeometry(width, 0.04, 0.85), steel, 0, y));
  return group;
}

/** Tagged boxes along a shelf at height `y`, front to +z, leaving gaps where `skip` says. */
function boxes(kit: PropKit, width: number, y: number, seed: number, skip: (x: number) => boolean = () => false) {
  const group = new Group();
  const random = seededRandom(seed);
  const colours = [NIGHT_LAB.crate, 0x8b7a6a, NIGHT_LAB.paper, 0x6a7fb0];
  for (let x = -width / 2 + 0.35; x < width / 2 - 0.3; x += 0.55 + random() * 0.2) {
    if (skip(x) || random() < 0.2) continue;
    const h = 0.2 + random() * 0.25;
    group.add(mesh(new BoxGeometry(0.42, h, 0.5), kit.toon(colours[Math.floor(random() * 4)]), x, y + h / 2, 0));
    group.add(tag(kit, 1 + Math.floor(random() * 4), x, y + h + 0.002, 0.12));
  }
  return group;
}

/** A teddy bear, sitting up. */
function teddy(kit: PropKit) {
  const group = new Group();
  const fur = kit.toon(0xa0703a);
  group.add(
    mesh(new SphereGeometry(0.13, 10, 8), fur, 0, 0.13, 0),
    mesh(new SphereGeometry(0.09, 10, 8), fur, 0, 0.32, 0)
  );
  for (const sx of [-1, 1]) group.add(mesh(new SphereGeometry(0.035, 6, 4), fur, sx * 0.07, 0.4, 0));
  return group;
}

/** A rifle laid along the shelf, older than any on the ship. */
function rifle(kit: PropKit) {
  const group = new Group();
  group.add(mesh(new BoxGeometry(0.9, 0.04, 0.05), kit.toon(NIGHT_LAB.ink), 0.1, 0.05, 0));
  group.add(mesh(new BoxGeometry(0.32, 0.09, 0.06), kit.toon(0x6a4a2a), -0.45, 0.06, 0));
  return group;
}

/** A framed picture standing up, `w` × `h`, painted by `paint`. */
function framed(kit: PropKit, w: number, h: number, paint: (g: CanvasRenderingContext2D) => void, frame: number) {
  const group = new Group();
  group.add(mesh(new BoxGeometry(w + 0.04, h + 0.04, 0.02), kit.toon(frame), 0, (h + 0.04) / 2));
  const map = paintedTexture(Math.round(w * 400), Math.round(h * 400), paint);
  group.add(noInk(mesh(new PlaneGeometry(w, h), kit.toon(0xffffff, { map }), 0, (h + 0.04) / 2, 0.011)));
  group.rotation.x = -0.15;
  return group;
}

/** Two people outside a door, one in white: a wedding, gone sepia. */
function drawWedding(g: CanvasRenderingContext2D) {
  const { width: w, height: h } = g.canvas;
  g.fillStyle = '#d9c3a0';
  g.fillRect(0, 0, w, h);
  g.strokeStyle = '#5a4630';
  g.lineWidth = 3;
  g.strokeRect(w * 0.3, h * 0.15, w * 0.4, h * 0.85);
  for (const [x, dress] of [
    [0.38, true],
    [0.62, false]
  ] as const) {
    g.fillStyle = dress ? '#f4efe2' : '#3a2e22';
    g.beginPath();
    g.arc(w * x, h * 0.35, w * 0.06, 0, Math.PI * 2);
    g.fill();
    g.fillRect(w * (x - 0.08), h * 0.45, w * 0.16, h * 0.5);
  }
}

/** A newspaper's front page: a war, in letters across the top. */
function drawHeadline(g: CanvasRenderingContext2D) {
  const { width: w, height: h } = g.canvas;
  g.fillStyle = '#ece6d6';
  g.fillRect(0, 0, w, h);
  g.fillStyle = INK;
  g.font = `bold ${Math.round(h * 0.28)}px serif`;
  g.textAlign = 'center';
  g.textBaseline = 'middle';
  g.fillText('WAR', w / 2, h * 0.24);
  g.fillRect(w * 0.06, h * 0.42, w * 0.88, 3);
  g.fillStyle = '#6a6458';
  for (let row = 0; row < 6; row++)
    for (const x of [0.06, 0.52]) g.fillRect(w * x, h * (0.5 + row * 0.08), w * 0.42, 3);
}

/**
 * The free-standing shelves in the middle of the store, both sides stocked
 * with what came with the subjects, each thing tagged: at eye height on the
 * aisle side, a toy beside a weapon, a wedding photo beside a war headline.
 */
export function storeShelf(kit: PropKit) {
  const group = shelving(kit, 8);
  const mixed = (x: number) => x > -2.4 && x < 1.4;
  for (const [y, seed] of [
    [0.12, 1],
    [0.67, 2],
    [1.77, 4]
  ] as const)
    group.add(boxes(kit, 8, y, seed));
  group.add(boxes(kit, 8, 1.22, 3, mixed));
  const bear = teddy(kit);
  bear.position.set(-1.9, 1.22, 0.15);
  const gun = rifle(kit);
  gun.position.set(-1.0, 1.22, 0.15);
  gun.rotation.y = 0.08;
  const wedding = framed(kit, 0.3, 0.36, drawWedding, 0x8a6a3a);
  wedding.position.set(0.1, 1.22, 0.15);
  const paper = framed(kit, 0.42, 0.56, drawHeadline, NIGHT_LAB.paper);
  paper.position.set(0.75, 1.22, 0.1);
  group.add(bear, gun, wedding, paper, tag(kit, 2, -1.75, 1.24, 0.32), tag(kit, 4, -0.7, 1.24, 0.32));
  return group;
}

/** The shelves along the store's back wall: tagged boxes, row on row. */
export function storeWallShelf(kit: PropKit) {
  const group = shelving(kit, 10);
  [0.12, 0.67, 1.22, 1.77].forEach((y, i) => group.add(boxes(kit, 10, y, 10 + i)));
  return group;
}

/** The lead's family, as their kind would pose for it: three tall heads close together. */
function drawFamily(g: CanvasRenderingContext2D) {
  const { width: w, height: h } = g.canvas;
  g.fillStyle = '#34407a';
  g.fillRect(0, 0, w, h);
  g.fillStyle = '#c8b4c6';
  for (const [x, scale] of [
    [0.28, 1],
    [0.55, 1.1],
    [0.78, 0.6]
  ] as const) {
    g.beginPath();
    g.ellipse(w * x, h * (0.75 - 0.3 * scale), w * 0.1 * scale, h * 0.22 * scale, 0, 0, Math.PI * 2);
    g.fill();
    g.fillRect(w * (x - 0.05 * scale), h * (0.75 - 0.1 * scale), w * 0.1 * scale, h);
  }
}

/** Marker ink on the whiteboard. */
const MARKER = '#1d2a6a';

/** A line of the conclusion in marker; struck through, the pen gone over it more than once. */
function writeLine(g: CanvasRenderingContext2D, text: string, y: number, struck: boolean) {
  g.fillStyle = MARKER;
  g.fillText(text, 36, y);
  if (!struck) return;
  const w = g.measureText(text).width;
  g.strokeStyle = MARKER;
  g.lineWidth = 5;
  for (const dy of [-4, 3]) {
    g.beginPath();
    g.moveTo(28, y + dy);
    g.lineTo(44 + w, y - dy);
    g.stroke();
  }
}

/** The conclusion it keeps crossing out: three tries struck through, the fourth stopped at the subject. */
function drawConclusion(g: CanvasRenderingContext2D) {
  g.fillStyle = '#eef0f4';
  g.fillRect(0, 0, 640, 420);
  glyphs(g, 36, 24, 300, 2, seededRandom(233));
  g.font = 'italic bold 44px sans-serif';
  g.textBaseline = 'middle';
  CONCLUSION.struck.forEach((line, i) => writeLine(g, line, 110 + i * 80, true));
  writeLine(g, CONCLUSION.standing, 110 + CONCLUSION.struck.length * 80, false);
}

/**
 * The whiteboard on the wall by its books: the conclusion it keeps crossing
 * out, written up big, where it can see it from the desk.
 */
export function whiteboard(kit: PropKit) {
  const group = new Group();
  group.add(mesh(new BoxGeometry(1.9, 1.3, 0.03), kit.toon(NIGHT_LAB.steel), 0, 1.5, -0.01));
  const map = paintedTexture(640, 420, drawConclusion);
  group.add(noInk(mesh(new PlaneGeometry(1.8, 1.2), kit.toon(0xffffff, { map }), 0, 1.5, 0.006)));
  // The tray along its foot: a marker or two.
  group.add(mesh(new BoxGeometry(1.6, 0.03, 0.08), kit.toon(NIGHT_LAB.steel), 0, 0.86, 0.03));
  group.add(mesh(new BoxGeometry(0.14, 0.025, 0.025), kit.toon(0x1d2a6a), 0.3, 0.885, 0.03));
  return group;
}

/** Pages balled up and thrown at the bin, missing. */
function crumpled(paper: Material) {
  const group = new Group();
  [
    [0.9, 0.82, -0.2],
    [1.05, 0.82, 0.1],
    [-1.6, 0.07, -0.6]
  ].forEach(([x, y, z], i) => group.add(mesh(lumpyGeometry(0.06, 0.4, 1, i + 5), paper, x, y, z)));
  return group;
}

/** The desk lamp left on, bent over its pages: the office's one light. */
function deskLamp(kit: PropKit) {
  const group = new Group();
  const steel = kit.toon(NIGHT_LAB.steel);
  group.position.set(0.85, 0.78, 0.3);
  group.add(mesh(new CylinderGeometry(0.1, 0.12, 0.04, 8), steel, 0, 0.02));
  const arm = mesh(new CylinderGeometry(0.015, 0.015, 0.5, 5), steel, -0.1, 0.25, -0.05);
  arm.rotation.z = 0.4;
  group.add(arm, mesh(new ConeGeometry(0.11, 0.16, 8, 1, true), steel, -0.22, 0.46, -0.1));
  const light = new PointLight(NIGHT_LAB.strip, 2.4, 5, 1);
  light.position.set(-0.25, 0.38, -0.12);
  group.add(light);
  return group;
}

/**
 * The lead researcher's desk: the lamp left on over its pages, its family's
 * photo, tries at the conclusion balled up round it.
 */
export function officeDesk(kit: PropKit) {
  const group = new Group();
  const paper = kit.toon(NIGHT_LAB.paper);
  group.add(mesh(new BoxGeometry(2.6, 0.06, 1.1), kit.toon(0x6a4a3a), 0, 0.75));
  for (const sx of [-1.05, 1.05]) group.add(mesh(new BoxGeometry(0.5, 0.72, 1), kit.toon(0x4a3428), sx, 0.36));
  for (let i = 0; i < 3; i++) {
    const page = mesh(new BoxGeometry(0.42, 0.01, 0.56), paper, 0.25 + i * 0.03, 0.79 + i * 0.011, -0.1);
    page.rotation.y = 0.15 - i * 0.2;
    group.add(page);
  }
  const family = framed(kit, 0.22, 0.28, drawFamily, NIGHT_LAB.steel);
  family.position.set(-0.85, 0.78, 0.35);
  family.rotation.y = Math.PI - 0.4;
  group.add(family, deskLamp(kit), crumpled(paper));
  return group;
}

/** Its books, shelf on shelf, in the ship's colours. */
export function bookshelf(kit: PropKit) {
  const group = new Group();
  const wood = kit.toon(0x4a3428);
  group.add(mesh(new BoxGeometry(3, 2, 0.06), wood, 0, 1, -0.27));
  for (const sx of [-1.47, 1.47]) group.add(mesh(new BoxGeometry(0.06, 2, 0.55), wood, sx, 1));
  const random = seededRandom(57);
  const spines = [0x6a7fb0, 0x8b3a4a, 0x57c4b8, 0xc8b4c6, 0x34407a];
  for (const y of [0.05, 0.55, 1.05, 1.55]) {
    group.add(mesh(new BoxGeometry(2.9, 0.04, 0.5), wood, 0, y));
    for (let x = -1.35; x < 1.3; x += 0.08 + random() * 0.05) {
      const h = 0.28 + random() * 0.14;
      group.add(
        mesh(new BoxGeometry(0.07, h, 0.34), kit.toon(spines[Math.floor(random() * 5)]), x, y + 0.02 + h / 2, -0.04)
      );
    }
  }
  return group;
}

/** The hammer sketches pinned on the wall, across from the desk, where it looks up at them. */
export function pinboard(kit: PropKit) {
  const group = new Group();
  group.add(mesh(new BoxGeometry(3, 1.2, 0.04), kit.toon(0x8a6a4a), 0, 1.5, -0.005));
  const sketch = kit.toon(0xffffff, { map: sketchTexture() });
  const pin = kit.toon(NIGHT_LAB.alert);
  const random = seededRandom(41);
  [-1.1, -0.45, 0.2, 0.85].forEach((x, i) => {
    const y = 1.5 + (i % 2 ? -0.15 : 0.12);
    const page = noInk(mesh(new PlaneGeometry(0.4, 0.5), sketch, x, y, 0.02));
    page.rotation.z = (random() - 0.5) * 0.25;
    group.add(page, mesh(new SphereGeometry(0.02, 6, 4), pin, x, y + 0.22, 0.03));
  });
  return group;
}

/** A plant in a pot: not one from any world it studies. */
export function plant(kit: PropKit) {
  const group = new Group();
  group.add(mesh(new CylinderGeometry(0.28, 0.22, 0.45, 10), kit.toon(0x8b7a6a), 0, 0.225));
  const leaf = kit.toon(0x3a8a6a);
  for (let i = 0; i < 6; i++) {
    const angle = (i / 6) * Math.PI * 2;
    const blade = mesh(new ConeGeometry(0.07, 0.75, 5), leaf, Math.cos(angle) * 0.12, 0.8, Math.sin(angle) * 0.12);
    blade.rotation.set(Math.sin(angle) * 0.4, 0, -Math.cos(angle) * 0.4);
    group.add(blade);
  }
  return group;
}
