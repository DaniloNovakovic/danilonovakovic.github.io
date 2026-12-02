import {
  BoxGeometry,
  CanvasTexture,
  CylinderGeometry,
  Group,
  PlaneGeometry,
  RingGeometry,
  SRGBColorSpace,
  TorusGeometry
} from 'three';
import { mesh, noInk, type PropKit } from './labProps';
import { glyphs } from './laundryProps';
import { NIGHT_LAB, seededRandom } from './toon';

/**
 * The spine and the rooms off it (#211): the lift lobby's drone pad, the
 * spine's directory and emergency locker, the crew landing's boot bench, the
 * service passage's pipes, breaker panel and drone gear, the washroom. Each
 * builder's front faces +z, its footprint centred on the origin; a piece on a
 * wall has its back at -depth/2.
 */

const HAZARD = 0xffc23d;
const RED = 0xc0392b;
const PORCELAIN = 0xe8ecf4;
const PARTITION = 0x7d8fc4;
const TOOLBOX = 0xd9822b;
const WOOD = 0x8a6a4a;

/** Hazard stripes: a band of yellow and ink blocks, `length` long along x, at (x, y, z). */
function hazardBand(kit: PropKit, length: number, x: number, y: number, z: number, along: 'x' | 'z' = 'x') {
  const group = new Group();
  const blocks = Math.max(2, Math.round(length / 0.2));
  for (let i = 0; i < blocks; i++) {
    const at = -length / 2 + (i + 0.5) * (length / blocks);
    const size = length / blocks;
    const geometry = along === 'x' ? new BoxGeometry(size, 0.012, 0.1) : new BoxGeometry(0.1, 0.012, size);
    const block = mesh(
      geometry,
      kit.toon(i % 2 ? NIGHT_LAB.ink : HAZARD),
      along === 'x' ? at : 0,
      0,
      along === 'x' ? 0 : at
    );
    group.add(block);
  }
  group.position.set(x, y, z);
  return group;
}

/** The lift lobby's pad: a plate flush with the floor, hazard-edged, a ring where a drone parks. */
export function dronePad(kit: PropKit) {
  const group = new Group();
  group.add(mesh(new BoxGeometry(1.6, 0.04, 1.6), kit.toon(NIGHT_LAB.cable), 0, 0.02));
  for (const side of [-1, 1]) {
    group.add(hazardBand(kit, 1.6, 0, 0.045, side * 0.75));
    group.add(hazardBand(kit, 1.4, side * 0.75, 0.045, 0, 'z'));
  }
  const ring = noInk(mesh(new RingGeometry(0.38, 0.46, 24), kit.toon(NIGHT_LAB.crate), 0, 0.046));
  ring.rotation.x = -Math.PI / 2;
  group.add(ring);
  return group;
}

/** The crew call panel by the lift, at hand height: a plate, a speaker grille, two call buttons (one lit). */
export function callPanel(kit: PropKit) {
  const group = new Group();
  group.add(mesh(new BoxGeometry(0.36, 0.5, 0.04), kit.toon(NIGHT_LAB.steel), 0, 1.25, -0.01));
  for (const y of [1.36, 1.32, 1.28])
    group.add(mesh(new BoxGeometry(0.2, 0.015, 0.01), kit.toon(NIGHT_LAB.ink), 0, y, 0.015));
  group.add(
    noInk(
      mesh(new CylinderGeometry(0.04, 0.04, 0.02, 12), kit.toon(NIGHT_LAB.fluid), 0, 1.16, 0.02).rotateX(Math.PI / 2)
    )
  );
  group.add(
    mesh(new CylinderGeometry(0.04, 0.04, 0.02, 12), kit.toon(NIGHT_LAB.paper), 0, 1.06, 0.02).rotateX(Math.PI / 2)
  );
  return group;
}

const DIRECTORY = { w: 256, h: 192 };

/** The deck as a sign: each room a coloured bar with its name in the ship's script, an arrow forward. */
function drawDirectory(g: CanvasRenderingContext2D) {
  const random = seededRandom(211);
  g.fillStyle = '#1d2340';
  g.fillRect(0, 0, DIRECTORY.w, DIRECTORY.h);
  g.strokeStyle = '#8b8fa8';
  g.lineWidth = 6;
  g.strokeRect(3, 3, DIRECTORY.w - 6, DIRECTORY.h - 6);
  glyphs(g, 20, 16, 120, 1, random);
  const rooms = ['#ffd36e', '#7fe0c8', '#ff9fbf', '#9fb4ff', '#ff8a3d', '#c9cde0'];
  rooms.forEach((colour, i) => {
    const y = 42 + i * 23;
    g.fillStyle = colour;
    g.fillRect(20, y, 14, 14);
    g.save();
    g.strokeStyle = '#f4efe2';
    glyphs(g, 44, y + 2, 120, 1, random);
    g.restore();
    // Its deck section, a little number-ish mark.
    g.fillStyle = '#f4efe2';
    g.fillRect(200, y + 4, 4 + (i % 3) * 4, 6);
  });
  // You are here, and forward is that way.
  g.fillStyle = '#ff5b4a';
  g.beginPath();
  g.arc(222, 30, 7, 0, Math.PI * 2);
  g.fill();
  g.fillStyle = '#ffd36e';
  g.beginPath();
  g.moveTo(186, 168);
  g.lineTo(236, 168);
  g.lineTo(236, 158);
  g.lineTo(250, 174);
  g.lineTo(236, 188);
  g.lineTo(236, 178);
  g.lineTo(186, 178);
  g.fill();
}

/** Where the spine starts: a deck directory on the wall, for the crew who don't come forward often. */
export function deckDirectory(kit: PropKit) {
  const canvas = document.createElement('canvas');
  canvas.width = DIRECTORY.w;
  canvas.height = DIRECTORY.h;
  const g = canvas.getContext('2d');
  if (g) drawDirectory(g);
  const texture = new CanvasTexture(canvas);
  texture.colorSpace = SRGBColorSpace;
  const group = new Group();
  group.add(mesh(new BoxGeometry(1.4, 1.05, 0.05), kit.toon(NIGHT_LAB.steel), 0, 1.55, -0.015));
  group.add(mesh(new PlaneGeometry(1.32, 0.99), kit.toon(0xffffff, { map: texture }), 0, 1.55, 0.012));
  return group;
}

/** A bench to sit and pull boots on: a slab on two legs, a pair of boots left under it. */
export function bootBench(kit: PropKit) {
  const group = new Group();
  const steel = kit.toon(NIGHT_LAB.steel);
  group.add(mesh(new BoxGeometry(2, 0.06, 0.45), kit.toon(WOOD), 0, 0.42));
  for (const x of [-0.85, 0.85]) group.add(mesh(new BoxGeometry(0.06, 0.39, 0.4), steel, x, 0.195));
  const boot = kit.toon(NIGHT_LAB.ink);
  for (const x of [0.3, 0.48]) {
    group.add(mesh(new BoxGeometry(0.14, 0.26, 0.16), boot, x, 0.13, -0.05));
    group.add(mesh(new BoxGeometry(0.14, 0.08, 0.3), boot, x, 0.04, 0.02));
  }
  return group;
}

/** What every ship corridor has: a red cabinet on the wall, a window in its door, a pull handle. */
export function emergencyLocker(kit: PropKit) {
  const group = new Group();
  group.add(mesh(new BoxGeometry(1.2, 1.9, 0.36), kit.toon(RED), 0, 0.95, -0.02));
  group.add(mesh(new BoxGeometry(0.7, 0.5, 0.02), kit.toon(NIGHT_LAB.glass), 0, 1.35, 0.17));
  // A white cross on the window, and a pull handle.
  group.add(mesh(new BoxGeometry(0.3, 0.08, 0.02), kit.toon(NIGHT_LAB.paper), 0, 1.35, 0.185));
  group.add(mesh(new BoxGeometry(0.08, 0.3, 0.02), kit.toon(NIGHT_LAB.paper), 0, 1.35, 0.185));
  group.add(mesh(new BoxGeometry(0.06, 0.3, 0.06), kit.toon(NIGHT_LAB.steel), 0.45, 0.95, 0.19));
  group.add(hazardBand(kit, 1.2, 0, 0.12, 0.17));
  return group;
}

/** The drones' own way into the service passage: a low flap in the wall, hazard-edged, hanging a little ajar. */
export function droneFlap(kit: PropKit) {
  const group = new Group();
  const frame = kit.toon(NIGHT_LAB.steel);
  group.add(mesh(new BoxGeometry(0.8, 0.08, 0.1), frame, 0, 0.58));
  for (const x of [-0.37, 0.37]) group.add(mesh(new BoxGeometry(0.06, 0.58, 0.1), frame, x, 0.29));
  const flap = new Group();
  flap.position.set(0, 0.54, 0.02);
  flap.rotation.x = 0.12;
  flap.add(mesh(new BoxGeometry(0.66, 0.52, 0.03), kit.toon(NIGHT_LAB.cable), 0, -0.26));
  flap.add(hazardBand(kit, 0.66, 0, -0.08, 0.02));
  group.add(flap);
  return group;
}

/** The pipes along the service passage's south wall: three runs on brackets, a valve wheel here and there. */
export function pipeRun(kit: PropKit) {
  const group = new Group();
  const length = 22;
  const runs: Array<[number, number, number, number]> = [
    // [height, out from the wall, radius, colour]
    [0.3, -0.1, 0.14, NIGHT_LAB.steel],
    [0.68, -0.05, 0.1, NIGHT_LAB.crate],
    [1.02, -0.12, 0.08, 0xd9822b]
  ];
  for (const [y, z, radius, colour] of runs) {
    const pipe = mesh(new CylinderGeometry(radius, radius, length, 10), kit.toon(colour), 0, y, z);
    pipe.rotation.z = Math.PI / 2;
    group.add(pipe);
  }
  const bracket = kit.toon(NIGHT_LAB.cable);
  for (let x = -length / 2 + 1; x < length / 2; x += 2.5)
    group.add(mesh(new BoxGeometry(0.08, 1.15, 0.3), bracket, x, 0.6, -0.2));
  for (const x of [-6.5, 4]) {
    const wheel = mesh(new TorusGeometry(0.16, 0.025, 6, 16), kit.toon(RED), x, 0.68, 0.12);
    group.add(wheel);
  }
  return group;
}

/** Where a drone charges: a low plate it rolls onto, a post with a lit contact and a cable to the wall. */
export function droneCharger(kit: PropKit) {
  const group = new Group();
  group.add(mesh(new BoxGeometry(1, 0.05, 0.9), kit.toon(NIGHT_LAB.cable), 0, 0.025));
  group.add(hazardBand(kit, 1, 0, 0.055, 0.42));
  group.add(mesh(new BoxGeometry(0.3, 0.5, 0.18), kit.toon(NIGHT_LAB.steel), 0, 0.25, -0.33));
  group.add(noInk(mesh(new BoxGeometry(0.14, 0.06, 0.02), kit.toon(NIGHT_LAB.fluid), 0, 0.38, -0.235)));
  const cable = mesh(new CylinderGeometry(0.025, 0.025, 0.5, 6), kit.toon(NIGHT_LAB.ink), 0, 0.1, -0.45);
  cable.rotation.x = Math.PI / 2;
  group.add(cable);
  return group;
}

/** Someone's repair, unfinished: the breaker panel on the wall, its door swung open, rows of breakers, loose wires. */
export function breakerPanel(kit: PropKit) {
  const group = new Group();
  const steel = kit.toon(NIGHT_LAB.steel);
  group.add(mesh(new BoxGeometry(1.1, 1, 0.16), kit.toon(NIGHT_LAB.cable), 0, 1.5, -0.02));
  for (let row = 0; row < 4; row++) {
    for (let col = 0; col < 6; col++) {
      const off = (row * 6 + col) % 7 === 3;
      const breaker = mesh(
        new BoxGeometry(0.1, 0.14, 0.05),
        kit.toon(off ? RED : NIGHT_LAB.paper),
        -0.4 + col * 0.16,
        1.82 - row * 0.21,
        0.07
      );
      group.add(breaker);
    }
  }
  // The door, open on its hinge at the left edge.
  const door = new Group();
  door.position.set(-0.55, 1.5, 0.06);
  // Swung right back, nearly flat to the wall beside it: open, not in the way.
  door.rotation.y = -2.8;
  door.add(mesh(new BoxGeometry(1.1, 1, 0.03), steel, 0.55, 0));
  door.add(hazardBand(kit, 1.1, 0.55, 0.44, 0.02));
  group.add(door);
  // Wires pulled out, hanging.
  const wire = kit.toon(NIGHT_LAB.crate);
  for (const [x, length] of [
    [0.1, 0.5],
    [0.22, 0.35]
  ] as const) {
    group.add(mesh(new CylinderGeometry(0.015, 0.015, length, 5), wire, x, 1.0 - length / 2 + 0.02, 0.07));
  }
  return group;
}

/** A stepladder under the open panel, a toolbox beside it, a mug left on the box. */
export function ladderToolbox(kit: PropKit) {
  const group = new Group();
  const rail = kit.toon(NIGHT_LAB.steel);
  const ladder = new Group();
  ladder.position.set(-0.3, 0, 0);
  for (const side of [-1, 1]) {
    // Splayed at the foot, meeting at the top.
    const leg = new Group();
    leg.position.z = side * 0.3;
    leg.rotation.x = -side * 0.21;
    for (const x of [-0.22, 0.22]) leg.add(mesh(new BoxGeometry(0.05, 1.4, 0.05), rail, x, 0.7, 0));
    if (side > 0) for (const y of [0.35, 0.7, 1.05]) leg.add(mesh(new BoxGeometry(0.44, 0.03, 0.1), rail, 0, y, 0));
    ladder.add(leg);
  }
  ladder.add(mesh(new BoxGeometry(0.5, 0.05, 0.3), kit.toon(HAZARD), 0, 1.37, 0));
  group.add(ladder);
  const box = new Group();
  box.position.set(0.38, 0, 0.1);
  box.add(mesh(new BoxGeometry(0.5, 0.24, 0.26), kit.toon(TOOLBOX), 0, 0.12));
  box.add(mesh(new BoxGeometry(0.3, 0.04, 0.04), kit.toon(NIGHT_LAB.ink), 0, 0.3));
  for (const x of [-0.15, 0.15]) box.add(mesh(new BoxGeometry(0.03, 0.06, 0.03), kit.toon(NIGHT_LAB.ink), x, 0.27));
  box.add(mesh(new CylinderGeometry(0.045, 0.04, 0.1, 10), kit.toon(NIGHT_LAB.paper), 0.17, 0.29, 0.05));
  group.add(box);
  return group;
}

/** Cable on spools: one lying on its side, one stood on end. */
export function cableSpools(kit: PropKit) {
  const group = new Group();
  const flange = kit.toon(WOOD);
  const coil = kit.toon(NIGHT_LAB.crate);
  const spool = (radius: number) => {
    const one = new Group();
    for (const y of [-0.22, 0.22]) one.add(mesh(new CylinderGeometry(radius, radius, 0.04, 16), flange, 0, y));
    one.add(mesh(new CylinderGeometry(radius * 0.75, radius * 0.75, 0.4, 16), coil));
    return one;
  };
  const lying = spool(0.42);
  lying.rotation.z = Math.PI / 2;
  lying.position.set(-0.25, 0.42, 0.1);
  group.add(lying);
  const standing = spool(0.3);
  standing.position.set(0.3, 0.24, -0.25);
  group.add(standing);
  return group;
}

/** The washroom's sink: a counter on the wall, a basin and tap, the mirror over it. */
export function sinkMirror(kit: PropKit) {
  const group = new Group();
  group.add(mesh(new BoxGeometry(1.6, 0.08, 0.6), kit.toon(PORCELAIN), 0, 0.86));
  group.add(mesh(new BoxGeometry(1.5, 0.78, 0.04), kit.toon(PARTITION), 0, 0.43, -0.26));
  group.add(mesh(new CylinderGeometry(0.22, 0.18, 0.06, 16), kit.toon(NIGHT_LAB.steel), 0, 0.89, 0.02));
  group.add(mesh(new BoxGeometry(0.05, 0.2, 0.05), kit.toon(NIGHT_LAB.steel), 0, 1.0, -0.2));
  group.add(mesh(new BoxGeometry(0.05, 0.05, 0.16), kit.toon(NIGHT_LAB.steel), 0, 1.09, -0.13));
  // The mirror: a pale, cool pane in a thin frame, on the wall over the basin.
  group.add(mesh(new BoxGeometry(1.1, 0.8, 0.03), kit.toon(NIGHT_LAB.steel), 0, 1.65, -0.285));
  group.add(noInk(mesh(new PlaneGeometry(1.02, 0.72), kit.toon(0xbfd0ff), 0, 1.65, -0.268)));
  return group;
}

/** A hand dryer on the wall, at hand height. */
export function handDryer(kit: PropKit) {
  const group = new Group();
  group.add(mesh(new BoxGeometry(0.4, 0.3, 0.2), kit.toon(PORCELAIN), 0, 1.15, -0.02));
  group.add(mesh(new BoxGeometry(0.16, 0.06, 0.1), kit.toon(NIGHT_LAB.steel), 0, 0.97, 0.02));
  return group;
}

/** A stall: two side panels raised off the floor, its door shut, a little green "free" mark by the latch. */
export function stall(kit: PropKit) {
  const group = new Group();
  const panel = kit.toon(PARTITION);
  for (const x of [-0.68, 0.68]) group.add(mesh(new BoxGeometry(0.04, 1.8, 1.4), panel, x, 1.05));
  group.add(mesh(new BoxGeometry(1.32, 1.8, 0.04), panel, 0, 1.05, 0.68));
  group.add(mesh(new BoxGeometry(0.08, 0.03, 0.03), kit.toon(NIGHT_LAB.fluid), 0.5, 1.05, 0.71));
  group.add(mesh(new BoxGeometry(0.42, 0.42, 0.6), kit.toon(PORCELAIN), 0, 0.21, -0.35));
  return group;
}

/** The cleaners' wet-floor sign, still out: a yellow A-frame with a slipping figure. */
export function wetFloorSign(kit: PropKit) {
  const group = new Group();
  const yellow = kit.toon(HAZARD);
  for (const side of [-1, 1]) {
    const leaf = new Group();
    leaf.position.z = side * 0.15;
    leaf.rotation.x = -side * 0.25;
    leaf.add(mesh(new BoxGeometry(0.4, 0.6, 0.02), yellow, 0, 0.3, 0));
    // The figure, slipping: a tilted bar and a dot.
    const body = mesh(new BoxGeometry(0.05, 0.2, 0.01), kit.toon(NIGHT_LAB.ink), 0, 0.32, side * 0.015);
    body.rotation.z = 0.6;
    leaf.add(body, mesh(new BoxGeometry(0.06, 0.06, 0.01), kit.toon(NIGHT_LAB.ink), 0.07, 0.45, side * 0.015));
    group.add(leaf);
  }
  return group;
}
