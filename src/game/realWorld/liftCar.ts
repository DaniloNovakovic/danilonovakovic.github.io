import {
  BoxGeometry,
  CanvasTexture,
  Group,
  MeshBasicMaterial,
  PlaneGeometry,
  RepeatWrapping,
  SRGBColorSpace,
  type Material
} from 'three';
import {
  carOpenings,
  LIFT_RIDE_SECONDS,
  liftIndicator,
  liftShownOpen,
  REAL_WORLD_CELL as CELL,
  REAL_WORLD_WALL_HEIGHT as H,
  type CarOpening,
  type Floor,
  type Lift,
  type LiftIndicator,
  type LiftPlan
} from '@/game/core/realWorld';
import { mesh, noInk, type PropKit } from './labProps';
import { NIGHT_LAB } from './toon';

/** The steel lining's inner face, in from the car's edge: the car's doors slide in the slot behind it. */
const LINE = 0.18;
const LINING = 0.08;
/** The car's doorways: a drone and a cart through them, with room to spare. */
const OPEN = 2;
const OPEN_HEIGHT = 2.6;
/** The car's doors: in the slot behind the lining, a touch past the doorway each side. */
const LEAF = { depth: 0.06, z: 0.05, overlap: 0.04 };
const DOOR_SLIDE_SECONDS = 0.9;
const BUMPER = 0xd9a63a;
const LINING_STEEL = 0x7d8299;
const DOOR_STEEL = 0x666b85;
/** The bumper rails along the walls: where a cart's corner or a drone's skirt would hit. */
const BUMPER_HEIGHTS = [0.32, 0.95];
/** Ribs up the lining, about this far apart. */
const RIB_SPACING = 1.5;
/** Landings' light seen through the doors' seam on the way: this many go by in a ride. */
const PASSES = 3;
const FLOOR_LABEL: Readonly<Record<Floor, string>> = { deck: '1', upper: '2' };

export interface LiftCarView {
  /** The car, at its corner on its floor: add it to the floor's room. */
  root: Group;
  /** The car as the lift stands: its doors on this floor, the indicators, light going by the doors' seam on the way. */
  show(lift: Lift): void;
  /** Slide its doors to `seconds`. */
  update(seconds: number): void;
}

/** One of the car's walls, in its own frame: x along it from its start, +z into the car. */
interface Side {
  length: number;
  frame: Group;
  /** The doorways in it, by how far along. */
  openings: Array<{ u: number; floor: Floor }>;
}

/** The car's four walls, each with whichever floor's doorways are in it. */
function sidesOf(width: number, depth: number, openings: Readonly<Record<Floor, CarOpening>>): Side[] {
  const outs: ReadonlyArray<readonly [number, number]> = [
    [-1, 0],
    [1, 0],
    [0, -1],
    [0, 1]
  ];
  return outs.map(([dx, dz]) => {
    const yaw = Math.atan2(-dx, -dz);
    const along = { x: Math.cos(yaw), z: -Math.sin(yaw) };
    const length = dx ? depth : width;
    const start = {
      x: width / 2 + (dx * width) / 2 - (along.x * length) / 2,
      z: depth / 2 + (dz * depth) / 2 - (along.z * length) / 2
    };
    const frame = new Group();
    frame.position.set(start.x, 0, start.z);
    frame.rotation.y = yaw;
    const here = (['deck', 'upper'] as const).filter((floor) => {
      const { out } = openings[floor];
      return out[0] === dx && out[1] === dz;
    });
    const at = ({ x, z }: CarOpening) => (x - start.x) * along.x + (z - start.z) * along.z;
    return { length, frame, openings: here.map((floor) => ({ u: at(openings[floor]), floor })) };
  });
}

/** [a, b] with the doorways cut out of it. */
function spansAround(a: number, b: number, openings: Side['openings']): Array<[number, number]> {
  const spans: Array<[number, number]> = [];
  let from = a;
  for (const { u } of [...openings].sort((p, q) => p.u - q.u)) {
    if (u - OPEN / 2 > from) spans.push([from, u - OPEN / 2]);
    from = Math.max(from, u + OPEN / 2);
  }
  if (b > from) spans.push([from, b]);
  return spans;
}

/** Steel checker plate: raised lozenges, chunky, a cell's worth to a tile. */
function plateTexture() {
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = 64;
  const g = canvas.getContext('2d');
  if (g) {
    g.fillStyle = '#5d6178';
    g.fillRect(0, 0, 64, 64);
    g.strokeStyle = '#8f94ad';
    g.lineWidth = 4;
    g.lineCap = 'round';
    for (const [x, y, flip] of [
      [16, 16, 1],
      [48, 16, -1],
      [16, 48, -1],
      [48, 48, 1]
    ]) {
      g.beginPath();
      g.moveTo(x - 7, y - 7 * flip);
      g.lineTo(x + 7, y + 7 * flip);
      g.stroke();
    }
  }
  const texture = new CanvasTexture(canvas);
  texture.colorSpace = SRGBColorSpace;
  texture.wrapS = texture.wrapT = RepeatWrapping;
  return texture;
}

/** A floor indicator: an amber floor number on black, an arrow beside it on the way. */
function indicator(kit: PropKit) {
  const canvas = document.createElement('canvas');
  canvas.width = 128;
  canvas.height = 48;
  const texture = new CanvasTexture(canvas);
  texture.colorSpace = SRGBColorSpace;
  let shown = '';
  const draw = ({ floor, going }: LiftIndicator) => {
    const key = `${floor}:${going}`;
    const g = canvas.getContext('2d');
    if (key === shown || !g) return;
    shown = key;
    g.fillStyle = '#0b0e1c';
    g.fillRect(0, 0, 128, 48);
    g.fillStyle = '#ffb347';
    g.font = 'bold 40px monospace';
    g.textAlign = 'center';
    g.textBaseline = 'middle';
    g.fillText(FLOOR_LABEL[floor], 84, 26);
    if (going) {
      const tip = going === 'up' ? 8 : 40;
      const base = going === 'up' ? 38 : 10;
      g.beginPath();
      g.moveTo(36, tip);
      g.lineTo(22, base);
      g.lineTo(50, base);
      g.closePath();
      g.fill();
    }
    texture.needsUpdate = true;
  };
  const make = () => {
    const group = new Group();
    group.add(mesh(new BoxGeometry(0.66, 0.28, 0.05), kit.toon(NIGHT_LAB.cable), 0, 0, 0));
    group.add(noInk(mesh(new PlaneGeometry(0.56, 0.21), new MeshBasicMaterial({ map: texture }), 0, 0, 0.027)));
    return group;
  };
  return { make, draw };
}

/** The panel by a doorway, inside: a tag reader for a crew card or a drone's tag, a button for each floor. */
function carPanel(kit: PropKit) {
  const group = new Group();
  group.add(mesh(new BoxGeometry(0.24, 0.5, 0.05), kit.toon(NIGHT_LAB.cable), 0, 0, 0));
  group.add(
    noInk(mesh(new PlaneGeometry(0.14, 0.1), new MeshBasicMaterial({ color: NIGHT_LAB.fluid }), 0, 0.13, 0.027))
  );
  for (const y of [-0.04, -0.15])
    group.add(mesh(new BoxGeometry(0.08, 0.07, 0.03), kit.toon(NIGHT_LAB.steel), 0, y, 0.03));
  return group;
}

/** The car's light: the strip in its ceiling, caged, so a cart can't knock it out. */
function lightCage(material: Material, x: number, z: number) {
  const group = new Group();
  group.position.set(x, H, z);
  const low = -0.28;
  for (const side of [-1, 1]) group.add(mesh(new BoxGeometry(1.84, 0.035, 0.035), material, 0, low, side * 0.26));
  for (const hoop of [-0.9, -0.3, 0.3, 0.9]) {
    group.add(mesh(new BoxGeometry(0.035, 0.035, 0.55), material, hoop, low, 0));
    for (const side of [-1, 1])
      group.add(mesh(new BoxGeometry(0.035, -low, 0.035), material, hoop, low / 2, side * 0.26));
  }
  return group;
}

interface CarDoor {
  floor: Floor;
  leaves: Array<{ leaf: Group; side: number; shut: number }>;
  seam: Group;
  glint: Group;
  at: number;
  target: number;
}

/** The car's materials, and its floor indicators' shared picture. */
interface CarKit {
  kit: PropKit;
  lining: Material;
  bumper: Material;
  door: Material;
  dark: Material;
  glow: Material;
  floorNumber: ReturnType<typeof indicator>;
}

/** Just in from the lining's inner face: what's fixed to it. */
const INNER = LINE + 0.002;

/** A stretch of wall from a to b along `frame`: lining, ribs up it, the bumpers along it. */
function addWall(frame: Group, length: number, [a, b]: [number, number], { lining, bumper }: CarKit) {
  frame.add(mesh(new BoxGeometry(b - a, H, LINING), lining, (a + b) / 2, H / 2, LINE - LINING / 2));
  const ribs = Math.floor((b - a) / RIB_SPACING);
  for (let i = 1; i <= ribs; i++) {
    const u = a + ((b - a) * i) / (ribs + 1);
    if (u > LINE + 0.1 && u < length - LINE - 0.1)
      frame.add(mesh(new BoxGeometry(0.1, H, 0.05), lining, u, H / 2, INNER + 0.025));
  }
  const [from, to] = [Math.max(a, LINE), Math.min(b, length - LINE)];
  if (to - from <= 0.05) return;
  for (const y of BUMPER_HEIGHTS)
    frame.add(mesh(new BoxGeometry(to - from, 0.16, 0.1), bumper, (from + to) / 2, y, INNER + 0.05));
}

/** A doorway at u along `frame`: the header with its indicator, a chunky frame round it, the panel by it, the sill. */
function addDoorway(frame: Group, length: number, u: number, materials: CarKit) {
  const { lining, bumper, dark, kit, floorNumber } = materials;
  frame.add(mesh(new BoxGeometry(OPEN, H - OPEN_HEIGHT, LINING), lining, u, (H + OPEN_HEIGHT) / 2, LINE - LINING / 2));
  for (const edge of [-1, 1])
    frame.add(
      mesh(new BoxGeometry(0.12, OPEN_HEIGHT, 0.06), dark, u + edge * (OPEN / 2 + 0.06), OPEN_HEIGHT / 2, INNER + 0.03)
    );
  frame.add(mesh(new BoxGeometry(OPEN + 0.24, 0.12, 0.06), dark, u, OPEN_HEIGHT + 0.06, INNER + 0.03));
  const sign = floorNumber.make();
  sign.position.set(u, (H + OPEN_HEIGHT) / 2 + 0.04, INNER + 0.03);
  frame.add(sign);
  // The panel beside it, on whichever side there's wall for it.
  const panel = carPanel(kit);
  const right = u + OPEN / 2 + 0.2;
  panel.position.set(right + 0.14 < length - LINE ? right : u - OPEN / 2 - 0.2, 1.25, INNER + 0.03);
  frame.add(panel);
  // The sill, hazard yellow, flush with the floor plate.
  frame.add(mesh(new BoxGeometry(OPEN, 0.035, LINE), bumper, u, 0.0175, LINE / 2));
}

/** The car's doors across the doorway at u, in the slot behind the lining; the seam where they meet. */
function addCarDoor(frame: Group, u: number, opensOn: Floor, { door, dark, glow }: CarKit): CarDoor {
  const half = OPEN / 2 + LEAF.overlap;
  const leaves = [-1, 1].map((side) => {
    const leaf = new Group();
    const shut = u + (side * half) / 2;
    leaf.position.set(shut, 0, LEAF.z);
    leaf.add(mesh(new BoxGeometry(half, OPEN_HEIGHT, LEAF.depth), door, 0, OPEN_HEIGHT / 2, 0));
    // A kick plate along its foot, inside.
    leaf.add(mesh(new BoxGeometry(half - 0.1, 0.3, 0.02), dark, 0, 0.25, LEAF.depth / 2 + 0.01));
    frame.add(leaf);
    return { leaf, side, shut };
  });
  // The seam where they meet: dark, and on the way, the landings' light going by it.
  const seam = new Group();
  seam.position.set(u, 0, LEAF.z + LEAF.depth / 2 + 0.004);
  const ink = new MeshBasicMaterial({ color: NIGHT_LAB.ink });
  seam.add(noInk(mesh(new PlaneGeometry(0.035, OPEN_HEIGHT), ink, 0, OPEN_HEIGHT / 2, 0)));
  const glint = new Group();
  glint.add(noInk(mesh(new PlaneGeometry(0.045, 0.5), glow, 0, 0, 0.002)));
  glint.visible = false;
  seam.add(glint);
  frame.add(seam);
  return { floor: opensOn, leaves, seam, glint, at: 0, target: 0 };
}

/** The car's floor: checker plate, wall to wall. */
function floorPlate(kit: PropKit, width: number, depth: number) {
  const plate = plateTexture();
  plate.repeat.set(width / 1.5, depth / 1.5);
  const material = kit.toon(0xffffff, { map: plate });
  return mesh(new BoxGeometry(width - 2 * LINE, 0.03, depth - 2 * LINE), material, width / 2, 0.015, depth / 2);
}

/** Over the landing's doors outside, an indicator on their header beside the lamp, in the car's own metres. */
function landingIndicator(plan: LiftPlan, floor: Floor, out: CarOpening['out'], sign: Group) {
  const { car, doors } = plan[floor];
  const reach = CELL / 2 - 0.2;
  const landing = new Group();
  landing.position.set(doors.x - car.x0 + out[0] * reach, 3, doors.z - car.z0 + out[1] * reach);
  landing.rotation.y = Math.atan2(out[0], out[1]);
  sign.position.set(0.75, 0, 0.18);
  landing.add(sign);
  return landing;
}

/** The doors at `at` (0 shut, 1 open), eased; the seam shows only shut. */
function slide(each: CarDoor) {
  const eased = each.at * each.at * (3 - 2 * each.at);
  for (const { leaf, side, shut } of each.leaves) leaf.position.x = shut + side * (OPEN / 2 + 0.1) * eased;
  each.seam.visible = each.at === 0;
}

/** Where the landings' light is on the seam, `t` seconds into the ride: going up it goes down past it, going down, up. */
function glintHeight(t: number, up: boolean) {
  const pass = (Math.min(1, t / LIFT_RIDE_SECONDS) * PASSES) % 1;
  return up ? OPEN_HEIGHT * (1 - pass) : OPEN_HEIGHT * pass;
}

/**
 * The freight lift's car on `floor` (#256): a closed steel box the same on
 * both floors, so nothing changes round Danilo as he rides. Steel lining
 * ribbed and railed with bumpers, a checker plate floor, a caged light, and a
 * doorway for each floor's doors (`carOpenings`), its own doors across it: only
 * this floor's open, and only here. Over each doorway a floor indicator, by it
 * a panel that reads a crew or a drone tag; over the landing's doors outside,
 * an indicator too. On the way, the light of the landings goes by the doors'
 * seam (not under reduced motion: the ride is a cut), and the indicator
 * changes floor halfway.
 */
export function liftCar(kit: PropKit, plan: LiftPlan, floor: Floor): LiftCarView {
  const { car } = plan[floor];
  const width = car.x1 - car.x0;
  const depth = car.z1 - car.z0;
  const root = new Group();
  root.position.set(car.x0, 0, car.z0);
  const openings = carOpenings(plan);
  const materials: CarKit = {
    kit,
    lining: kit.toon(LINING_STEEL),
    bumper: kit.toon(BUMPER),
    door: kit.toon(DOOR_STEEL),
    dark: kit.toon(NIGHT_LAB.cable),
    glow: new MeshBasicMaterial({ color: NIGHT_LAB.strip }),
    floorNumber: indicator(kit)
  };
  const carDoors: CarDoor[] = [];
  for (const { frame, length, openings: doorways } of sidesOf(width, depth, openings)) {
    root.add(frame);
    for (const span of spansAround(0, length, doorways)) addWall(frame, length, span, materials);
    for (const { u, floor: opensOn } of doorways) {
      addDoorway(frame, length, u, materials);
      carDoors.push(addCarDoor(frame, u, opensOn, materials));
    }
  }
  root.add(floorPlate(kit, width, depth));
  root.add(lightCage(materials.dark, width / 2, depth / 2));
  root.add(landingIndicator(plan, floor, openings[floor].out, materials.floorNumber.make()));
  let last = -1;

  return {
    root,
    show(lift) {
      materials.floorNumber.draw(liftIndicator(lift));
      const riding = lift.doors === 'moving' && lift.floor === floor && !kit.reducedMotion;
      const y = glintHeight(lift.t, floor === 'upper');
      const open = liftShownOpen(lift, floor);
      for (const each of carDoors) {
        each.target = each.floor === floor && open ? 1 : 0;
        if (kit.reducedMotion && each.at !== each.target) slide(Object.assign(each, { at: each.target }));
        each.glint.visible = riding;
        each.glint.position.y = y;
      }
    },
    update(seconds) {
      const dt = last < 0 ? 0 : seconds - last;
      last = seconds;
      const step = dt / DOOR_SLIDE_SECONDS;
      for (const each of carDoors) {
        if (each.at === each.target) continue;
        each.at = each.target > each.at ? Math.min(each.target, each.at + step) : Math.max(each.target, each.at - step);
        slide(each);
      }
    }
  };
}
