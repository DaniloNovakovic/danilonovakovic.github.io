import {
  AdditiveBlending,
  BoxGeometry,
  CanvasTexture,
  Color,
  DirectionalLight,
  Group,
  HemisphereLight,
  Mesh,
  MeshBasicMaterial,
  Path,
  PlaneGeometry,
  PointLight,
  SpotLight,
  RepeatWrapping,
  Shape,
  ShapeGeometry,
  SRGBColorSpace,
  type Material,
  type Object3D
} from 'three';
import {
  autoDoorOpen,
  autoDoorsOf,
  cellAt,
  ductCells,
  finishAt,
  finishSpan,
  furnitureOf,
  isInside,
  isSolidAt,
  ARMOURY_DOOR,
  GLASS,
  paneFacesZ,
  lightAt,
  NEIGHBOURS,
  REAL_WORLD_CELL as CELL,
  REAL_WORLD_WALL_HEIGHT as H,
  grateCentre,
  mouthOf,
  FLOOR_LIGHT,
  lightShapeOf,
  STRIP,
  VENT_CELL,
  type Area,
  type AutoDoor,
  type CellCenter,
  type Facing,
  type FurnitureKind,
  type RealWorldMap,
  type RealWorldRoom,
  type Strip,
  type VentDuct,
  type WallFinish,
  RIB_DEPTH,
  RIB_WIDTH,
  wallRibs,
  type WallRib
} from '@/game/core/realWorld';
import { helm, navConsole, pilotSeat, starField, windowGlass } from './bridgeProps';
import { buildVent, type LabVent } from './buildVent';
import {
  bootBench,
  breakerPanel,
  cableSpools,
  callPanel,
  deckDirectory,
  droneCharger,
  droneFlap,
  dronePad,
  emergencyLocker,
  handDryer,
  ladderToolbox,
  pipeRun,
  sinkMirror,
  stall,
  wetFloorSign
} from './spineProps';
import { blasterCrate, chargingPegs, uniformRack } from './armouryProps';
import { coffeeStation, commsPanel, signInLog, visitorBench, weaponRack } from './checkpointProps';
import { captainsChair, commsConsole, emergencySuits } from './opsRoomProps';
import {
  coatRack,
  lockers,
  galley,
  messTable,
  securityDesk,
  doorsBoard,
  serviceDoor,
  vendingMachine,
  washer,
  type ServiceDoorView
} from './deckProps';
import {
  cableTray,
  glass,
  crateStack,
  floorCable,
  instrumentCart,
  jarShelf,
  lifeSupport,
  lockedDoor,
  mesh,
  noInk,
  monitor,
  operatingTable,
  paperBin,
  researcherChair,
  shatteredPod,
  sleeperPod,
  supplyShelf,
  watchDesk,
  type PropKit
} from './labProps';
import { brainScanScreen, oldWorldScreen } from './labScreens';
import { clipboard, corridorBreaker, deliveryCart, goodsShelf, maintenanceNotice, wardList } from './landingProps';
import { files, leadDesk, logger, monitorWall, workstation } from './analysisProps';
import { coatStand, pinboard, readingChair, sideTable } from './officeProps';
import { bookshelf, officeDesk, plant, scanBench, storeShelf, storeWallShelf, whiteboard } from './archiveProps';
import { dryerStack, foldingTable, hamper, linenLine, noticeBoard } from './laundryProps';
import { droneDock, drums, janitorCart, lampShelf, mopBucket } from './storeProps';
import { makeToon, NIGHT_LAB } from './toon';

/** A floor tile a cell across, for a floor laid out in metres (its UVs are its metres). */
function floorTexture() {
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = 128;
  const g = canvas.getContext('2d');
  if (g) {
    g.fillStyle = `#${new Color(NIGHT_LAB.floor).getHexString(SRGBColorSpace)}`;
    g.fillRect(0, 0, 128, 128);
    g.strokeStyle = NIGHT_LAB.panel;
    g.lineWidth = 3;
    g.strokeRect(2, 2, 124, 124);
    g.beginPath();
    g.moveTo(64, 2);
    g.lineTo(64, 126);
    g.moveTo(2, 64);
    g.lineTo(126, 64);
    g.stroke();
  }
  const texture = new CanvasTexture(canvas);
  texture.wrapS = texture.wrapT = RepeatWrapping;
  texture.repeat.set(1 / CELL, 1 / CELL);
  texture.colorSpace = SRGBColorSpace;
  texture.anisotropy = 4;
  return texture;
}

/** The way out of wall cell (cx, cz) into the room: its first open side. */
function openSide(map: RealWorldMap, cx: number, cz: number): readonly [number, number] | null {
  return NEIGHBOURS.find(([dx, dz]) => !isSolidAt(map, cx + dx * CELL, cz + dz * CELL)) ?? null;
}

/** The open sides of cell (cx, cz), the more brightly lit first. */
function openSidesByLight(room: RealWorldRoom, cx: number, cz: number) {
  const light = ([dx, dz]: readonly [number, number]) => lightAt(room, cx + dx * CELL, cz + dz * CELL);
  return NEIGHBOURS.filter(([dx, dz]) => !isSolidAt(room.walls, cx + dx * CELL, cz + dz * CELL)).sort(
    (a, b) => light(b) - light(a)
  );
}

/** Place `object` on the face of wall cell (cx, cz) that looks into the room. */
function onWallFace(map: RealWorldMap, cx: number, cz: number, object: Object3D, inset: number) {
  const side = openSide(map, cx, cz);
  if (!side) return;
  const [dx, dz] = side;
  object.position.set(cx + dx * (CELL / 2 + inset), object.position.y, cz + dz * (CELL / 2 + inset));
  object.rotation.y = Math.atan2(dx, dz);
}

interface Cell {
  char: string;
  cx: number;
  cz: number;
}

interface CellMaterials {
  wall: Material;
  trim: Material;
  strip: Material;
}

/** The monitors take turns: the old world, then a mind being read. The vent's grate comes with the vent. */
function wallFixture(kit: PropKit, char: string, monitors: { count: number }): Object3D | null {
  if (char === 'D') return lockedDoor(kit);
  if (char !== 'M') return null;
  monitors.count += 1;
  return monitor(kit, monitors.count === 1 ? oldWorldScreen(kit.reducedMotion) : brainScanScreen(kit.reducedMotion));
}

/** Room left around the duct where it runs through the wall, so the duct's own sides show as a lip. */
const VENT_HOLE_MARGIN = 0.06;

/**
 * A wall cell with the vent running through it: blocks above, below and
 * either side of a crawl-sized hole, all the way through the cell.
 */
function addVentWallCell(root: Group, cell: Cell, vent: VentDuct, material: Material) {
  const mouth = mouthOf(vent);
  const centre = grateCentre(vent);
  // The hole runs along the mouth's direction; `across` is the other floor axis.
  const acrossIsZ = mouth.dx !== 0;
  const holeMiddle = acrossIsZ ? centre.z - cell.cz : centre.x - cell.cx;
  const halfHole = VENT_CELL / 2 + VENT_HOLE_MARGIN;
  const bottom = vent.floor - VENT_HOLE_MARGIN;
  const top = vent.floor + vent.height + VENT_HOLE_MARGIN;
  // [across offset, across size, y middle, height]
  const near = -CELL / 2;
  const far = CELL / 2;
  const blocks: Array<[number, number, number, number]> = [
    [0, CELL, bottom / 2, bottom],
    [0, CELL, (H + top) / 2, H - top],
    [(near + holeMiddle - halfHole) / 2, holeMiddle - halfHole - near, (bottom + top) / 2, top - bottom],
    [(holeMiddle + halfHole + far) / 2, far - holeMiddle - halfHole, (bottom + top) / 2, top - bottom]
  ];
  for (const [offset, size, y, height] of blocks) {
    if (size <= 0 || height <= 0) continue;
    const block = new Mesh(new BoxGeometry(acrossIsZ ? CELL : size, height, acrossIsZ ? size : CELL), material);
    block.position.set(cell.cx + (acrossIsZ ? 0 : offset), y, cell.cz + (acrossIsZ ? offset : 0));
    root.add(block);
  }
}

/** A window (`W`): how high its opening runs, its mullions, and how thick the hull is round it. */
const WINDOW = { sill: 0.8, top: 2.85, mullion: 0.12, depth: 0.4 };

/**
 * A wall cell that's a window onto space: a thin hull at the room's face,
 * solid below the sill and above the opening, the glass in it; past it,
 * nothing but space. Its neighbours carry the opening on, so a row of them is
 * one long window.
 */
function addWindowCell(root: Group, map: RealWorldMap, cell: Cell, material: Material) {
  const side = openSide(map, cell.cx, cell.cz);
  if (!side) return;
  const frame = new Group();
  frame.position.set(cell.cx, 0, cell.cz);
  frame.rotation.y = Math.atan2(side[0], side[1]);
  const opening = WINDOW.top - WINDOW.sill;
  // [x, y, width, height] in the frame, +z towards the room; each block the hull's depth, at the room's face.
  const blocks: Array<[number, number, number, number]> = [
    [0, WINDOW.sill / 2, CELL, WINDOW.sill],
    [0, (H + WINDOW.top) / 2, CELL, H - WINDOW.top],
    [-(CELL - WINDOW.mullion) / 2, WINDOW.sill + opening / 2, WINDOW.mullion, opening],
    [(CELL - WINDOW.mullion) / 2, WINDOW.sill + opening / 2, WINDOW.mullion, opening]
  ];
  const face = CELL / 2 - WINDOW.depth / 2;
  for (const [x, y, width, height] of blocks)
    frame.add(mesh(new BoxGeometry(width, height, WINDOW.depth), material, x, y, face));
  frame.add(
    windowGlass(CELL, opening)
      .translateY(WINDOW.sill + opening / 2)
      .translateZ(face)
  );
  root.add(frame);
}

/** How far past a window's glass the stars hang, and how big a sky they fill. */
const SKY = { distance: 5, width: 90, height: 50 };

/**
 * Interior glass (`G`, #210, #253): one thin pane down the middle of its cell,
 * along the wall it's set in (the core's `paneFacesZ`), in a slim frame: a
 * waist-high sill under it, a header over it, `depth` thick. Either side of
 * it the cell is floor, each room's own, right up to the glass. A post only
 * where a run of glass ends, so a row of them is one long pane. The face
 * towards the brighter room catches a little of its light: two faint streaks,
 * the way lit glass shows the room back to itself.
 */
const PARTITION = {
  sill: 0.9,
  top: 2.85,
  depth: 0.14,
  post: 0.12,
  rail: 0.06,
  streak: { width: 0.1, height: 1.3, tilt: 0.55 }
};

function addGlassCell(
  root: Group,
  room: RealWorldRoom,
  cell: Cell,
  materials: CellMaterials,
  { pane, sheen }: { pane: Material; sheen: Material }
) {
  const material = materials.wall;
  const map = room.walls;
  const { sill, top, depth } = PARTITION;
  const opening = top - sill;
  const facesZ = paneFacesZ(map, Math.floor(cell.cx / CELL), Math.floor(cell.cz / CELL));
  // Turned so its +z looks into the brighter of the two rooms.
  const sides = openSidesByLight(room, cell.cx, cell.cz).filter(([dx]) => (dx === 0) === facesZ);
  const [lx, lz] = sides[0] ?? (facesZ ? [0, 1] : [1, 0]);
  const frame = new Group();
  frame.position.set(cell.cx, 0, cell.cz);
  frame.rotation.y = Math.atan2(lx, lz);
  frame.add(mesh(new BoxGeometry(CELL, sill, depth), material, 0, sill / 2, 0));
  frame.add(mesh(new BoxGeometry(CELL, H - top, depth), material, 0, (H + top) / 2, 0));
  frame.add(noInk(mesh(new PlaneGeometry(CELL, opening), pane, 0, sill + opening / 2, 0)));
  // A rail along the pane's foot and head, in the trim colour, so the pane reads as set in a frame.
  for (const y of [sill, top])
    frame.add(mesh(new BoxGeometry(CELL, PARTITION.rail, depth + 0.04), materials.trim, 0, y));
  for (const end of [-1, 1] as const) {
    // Along the pane, towards this end, in the world.
    const beyond = { x: cell.cx + lz * end * CELL, z: cell.cz - lx * end * CELL };
    if (cellAt(map, beyond.x, beyond.z) !== GLASS)
      addPaneEnd(frame, end, isSolidAt(map, beyond.x, beyond.z), materials);
  }
  if (sides.length > 1) addSheen(frame, sheen);
  root.add(frame);
}

/**
 * Where a run of glass ends (`end`, -1 or 1 along the pane): a post, and, if
 * a wall carries on past it, the skirting along that wall on each side of the
 * pane, where the floor runs up to it.
 */
function addPaneEnd(frame: Group, end: -1 | 1, walled: boolean, materials: CellMaterials) {
  const { sill, top, depth, post } = PARTITION;
  const opening = top - sill;
  frame.add(mesh(new BoxGeometry(post, opening, depth), materials.wall, (end * (CELL - post)) / 2, sill + opening / 2));
  if (!walled) return;
  const length = CELL / 2 - depth / 2;
  for (const face of [-1, 1]) {
    const skirting = new BoxGeometry(0.25, SKIRTING_HEIGHT, length);
    frame.add(mesh(skirting, materials.trim, end * (CELL / 2 - 0.12), 0.17, face * (depth / 2 + length / 2)));
  }
}

/** Two faint streaks on the pane's face towards the brighter room (the frame's +z). */
function addSheen(frame: Group, sheen: Material) {
  const { sill, top, streak } = PARTITION;
  for (const along of [-0.3, -0.15]) {
    const plane = mesh(
      new PlaneGeometry(streak.width, streak.height),
      sheen,
      along * CELL,
      sill + (top - sill) * 0.55,
      0.02
    );
    plane.rotation.z = streak.tilt;
    frame.add(noInk(plane));
  }
}

/** The stars past a room's windows (if it has any): one sky, facing in through them all. */
function addSky(root: Group, map: RealWorldMap, windows: readonly { cx: number; cz: number }[]) {
  if (!windows.length) return;
  const side = openSide(map, windows[0].cx, windows[0].cz);
  if (!side) return;
  const [dx, dz] = side;
  const middle = windows.reduce(
    (sum, { cx, cz }) => ({ x: sum.x + cx / windows.length, z: sum.z + cz / windows.length }),
    {
      x: 0,
      z: 0
    }
  );
  const sky = starField(SKY.width, SKY.height);
  const out = CELL / 2 + SKY.distance;
  sky.position.set(middle.x - dx * out, H / 2, middle.z - dz * out);
  sky.rotation.y = Math.atan2(dx, dz);
  root.add(sky);
}

function addWallCell(root: Group, map: RealWorldMap, cell: Cell, materials: CellMaterials, fixture: Object3D | null) {
  const wall = new Mesh(new BoxGeometry(CELL, H, CELL), materials.wall);
  wall.position.set(cell.cx, H / 2, cell.cz);
  root.add(wall);
  if (!fixture) return;
  onWallFace(map, cell.cx, cell.cz, fixture, 0.08);
  root.add(fixture);
}

/**
 * A wall cell the vent's duct runs inside (#232: the landing's wall, by the
 * drop grate): only its faces that look into a room, so from inside the
 * duct, crawling up to it, nothing closes the duct off.
 */
function addWallFaces(root: Group, map: RealWorldMap, cell: Cell, materials: CellMaterials) {
  for (const [dx, dz] of NEIGHBOURS) {
    if (isSolidAt(map, cell.cx + dx * CELL, cell.cz + dz * CELL)) continue;
    const face = new Mesh(new PlaneGeometry(CELL, H), materials.wall);
    face.position.set(cell.cx + (dx * CELL) / 2, H / 2, cell.cz + (dz * CELL) / 2);
    face.rotation.y = Math.atan2(dx, dz);
    root.add(face);
  }
}

/** Whether the duct runs through wall cell (cx, cz): any of its cells overlaps it. */
function ductCrosses(duct: VentDuct | undefined, cx: number, cz: number): boolean {
  if (!duct) return false;
  const reach = (CELL + VENT_CELL) / 2;
  return ductCells(duct).some(({ x, z }) => Math.abs(x - cx) < reach && Math.abs(z - cz) < reach);
}

/**
 * A light strip in the ceiling at (x, z): the light the aliens see you in, and
 * the dark between. An emergency one (#214) is a small lamp set in the floor.
 */
function addStrip(root: Group, light: Strip, strip: Material) {
  const { x, z, emergency } = light;
  const shape = lightShapeOf(light);
  const panel = new Mesh(new BoxGeometry(shape.length, emergency ? 0.04 : 0.08, shape.width), strip);
  panel.position.set(x, emergency ? 0.02 : H - 0.05, z);
  root.add(panel);
}

/** The warm of the strips' light, as RGB. */
const STRIP_GLOW = [255, 211, 110] as const;

/**
 * A canvas texture of a strip's glow over a `width` × `depth` patch centred on
 * it: `glow(dx, dz)` gives how bright each point is, 0..1. In the strips' warm
 * light, or `rgb` (white, say, for a material's colour to tint).
 */
export function glowTexture(
  width: number,
  depth: number,
  glow: (dx: number, dz: number) => number,
  rgb: readonly [number, number, number] = STRIP_GLOW
) {
  const canvas = document.createElement('canvas');
  canvas.width = 128;
  canvas.height = Math.max(8, Math.round((128 * depth) / width));
  const g = canvas.getContext('2d');
  if (g) {
    const image = g.createImageData(canvas.width, canvas.height);
    for (let py = 0; py < canvas.height; py++) {
      for (let px = 0; px < canvas.width; px++) {
        const dx = ((px + 0.5) / canvas.width - 0.5) * width;
        const dz = ((py + 0.5) / canvas.height - 0.5) * depth;
        const i = (py * canvas.width + px) * 4;
        image.data[i] = rgb[0];
        image.data[i + 1] = rgb[1];
        image.data[i + 2] = rgb[2];
        image.data[i + 3] = Math.round(255 * glow(dx, dz));
      }
    }
    g.putImageData(image, 0, 0);
  }
  const texture = new CanvasTexture(canvas);
  texture.colorSpace = SRGBColorSpace;
  return texture;
}

/**
 * A strip's own light (#291): a real light shining down and out, falling off
 * as light does (the inverse square), so it lights the floor under it, the
 * walls and whatever stands near, brightest close by, and fades out about
 * where the core's `stripLight` does. A wide downlight, not a bulb: the
 * walls by the panel aren't washed out, the floor under it is lit. One per
 * strip: the deck has a few dozen lit at once, so no more.
 */
const STRIP_LIGHT = {
  /** Warmer than the panel itself: on the navy walls and floor it still reads as the strips' warm light. */
  color: 0xffb050,
  intensity: 70,
  distance: (STRIP.length / 2 + STRIP.reach) * 1.6,
  decay: 2,
  angle: 0.9,
  penumbra: 0.9,
  y: H - 0.1
};
/** An emergency floor light's: low and weak, enough to light legs and the floor round it. */
const FLOOR_LAMP_LIGHT = {
  intensity: 0.9,
  distance: (FLOOR_LIGHT.length / 2 + FLOOR_LIGHT.reach) * 1.8,
  decay: 2,
  y: 0.3
};

/** How far the glow on the ceiling spreads past the panel's edge. */
const CEILING_GLOW = 0.7;

/**
 * Round each strip: a real light, so the floor, the walls and whoever stands
 * near are lit, less so the further off (#291: no painted pool on the floor;
 * the light itself does it), and a glow on the ceiling round the panel, so it
 * reads as giving off light every way rather than down a beam. All of
 * `strips` are one kind: ceiling strips, or emergency floor lights.
 */
function addPools(root: Group, strips: readonly Strip[], tinted: Color[]) {
  if (!strips.length) return;
  const emergency = !!strips[0].emergency;
  const lamp = FLOOR_LAMP_LIGHT;
  const haloSize = { width: STRIP.length + 2 * CEILING_GLOW, depth: STRIP.width + 2 * CEILING_GLOW };
  const halo = new MeshBasicMaterial({
    map: glowTexture(haloSize.width, haloSize.depth, (dx, dz) => {
      const out = Math.hypot(Math.max(0, Math.abs(dx) - STRIP.length / 2), Math.max(0, Math.abs(dz) - STRIP.width / 2));
      const t = Math.max(0, 1 - out / CEILING_GLOW);
      return t * t;
    }),
    transparent: true,
    opacity: 0.35,
    depthWrite: false,
    blending: AdditiveBlending
  });
  const haloGeometry = new PlaneGeometry(haloSize.width, haloSize.depth);
  tinted.push(halo.color);
  for (const { x, z } of strips) {
    if (emergency) {
      const light = new PointLight(NIGHT_LAB.strip, lamp.intensity, lamp.distance, lamp.decay);
      light.position.set(x, lamp.y, z);
      tinted.push(light.color);
      root.add(light);
      continue;
    }
    const { color, intensity, distance, angle, penumbra, decay, y } = STRIP_LIGHT;
    const light = new SpotLight(color, intensity, distance, angle, penumbra, decay);
    light.position.set(x, y, z);
    light.target.position.set(x, 0, z);
    tinted.push(light.color);
    root.add(light, light.target);
    const ceiling = new Mesh(haloGeometry, halo);
    ceiling.rotation.x = Math.PI / 2;
    ceiling.position.set(x, H - 0.012, z);
    ceiling.userData.noInk = true;
    root.add(ceiling);
  }
}

/**
 * A room's own strips, with pools of light under them. Those that wait on a
 * door (`whileOpen`) go in a group of their own for each kind of door, off
 * until it opens: returned by the door's kind. Those on a breaker's circuit
 * (`circuit`, #263) go in one for each circuit, on until it's cut.
 */
function addRoomStrips(root: Group, strips: readonly Strip[], material: Material, tinted: Color[]): Map<string, Group> {
  const gated = new Map<string, Group>();
  const groupFor = (door: string | undefined) => {
    if (!door) return root;
    let group = gated.get(door);
    if (!group) {
      gated.set(door, (group = new Group()));
      group.visible = false;
      root.add(group);
    }
    return group;
  };
  const gateOf = (strip: Strip) => strip.whileOpen ?? strip.circuit;
  for (const strip of strips) addStrip(groupFor(gateOf(strip)), strip, material);
  for (const door of [undefined, ...gated.keys()])
    for (const emergency of [false, true])
      addPools(
        groupFor(door),
        strips.filter((strip) => gateOf(strip) === door && !!strip.emergency === emergency),
        tinted
      );
  for (const { circuit } of strips) if (circuit) groupFor(circuit).visible = true;
  return gated;
}

/** Width of a door's frame; the skirting stops at it. */
const DOOR_WIDTH = 2.6;
const SKIRTING_HEIGHT = 0.35;

/**
 * The skirting along the foot of a wall face, from cell (cx, cz) towards
 * (dx, dz). It stops either side of a `gap` (a door, the vent), so the
 * opening meets the floor.
 */
function addSkirting(
  root: Group,
  cx: number,
  cz: number,
  [dx, dz]: readonly [number, number],
  material: Material,
  gap: number
) {
  const length = gap ? (CELL - gap) / 2 : CELL;
  const offsets = gap ? [-(gap + length) / 2, (gap + length) / 2] : [0];
  for (const offset of offsets) {
    const trim = new Mesh(new BoxGeometry(dx ? 0.25 : length, SKIRTING_HEIGHT, dz ? 0.25 : length), material);
    trim.position.set(
      cx + dx * (CELL / 2 - 0.12) + (dz ? offset : 0),
      0.17,
      cz + dz * (CELL / 2 - 0.12) + (dx ? offset : 0)
    );
    root.add(trim);
  }
}

/** How much of a wall face is left open for what's set in it. */
function skirtingGap(wall: string) {
  if (wall === 'D' || wall === 'S' || wall === 'L' || wall === 'F' || wall === ARMOURY_DOOR) return DOOR_WIDTH;
  if (wall === 'V') return VENT_CELL + 2 * VENT_HOLE_MARGIN;
  return 0;
}

/**
 * How each finish is painted, bottom to top of a wall face (above the
 * skirting): a lower band, a rail, the wall above. Muted, it's night.
 */
const FINISH: Readonly<
  Record<
    WallFinish,
    { lower: string; rail: string; upper: string; band: number; draw?: 'tiles' | 'boards' | 'chevrons' }
  >
> = {
  // The laundry: pale tiles to shoulder height, a teal wall above.
  tiles: { lower: '#7fa9b4', rail: '#3d5f73', upper: '#4b6f8c', band: 0.5, draw: 'tiles' },
  // The break room: warm boards to the dado rail, a dusky mauve above.
  panelling: { lower: '#7a5a5c', rail: '#4a3540', upper: '#5d5584', band: 0.36, draw: 'boards' },
  // Security: cold grey, a red band at eye height, hazard chevrons at the foot.
  security: { lower: '#4b557a', rail: '#b3443f', upper: '#47507a', band: 0.42, draw: 'chevrons' },
  // The storeroom: bare service paint, a yellow stripe.
  service: { lower: '#4a5b92', rail: '#c9a24a', upper: '#4a5b92', band: 0.45 },
  // The bridge: deep blue panels, a glowing teal line at desk height.
  bridge: { lower: '#33406e', rail: '#7fe0c8', upper: '#2a355e', band: 0.34, draw: 'boards' }
};

/** A finish's pattern on its lower band, from `railY` down. */
const PATTERNS: Readonly<
  Record<'tiles' | 'boards' | 'chevrons', (g: CanvasRenderingContext2D, railY: number) => void>
> = {
  tiles(g, railY) {
    for (let y = railY; y < 128; y += 10) g.strokeRect(0, y, 128, 10);
    for (let x = 0; x <= 128; x += 16) line(g, x, railY, x, 128);
  },
  boards(g, railY) {
    for (let x = 8; x < 128; x += 16) line(g, x, railY, x, 128);
  },
  chevrons(g) {
    g.fillStyle = '#c9a24a';
    for (let x = -16; x < 128; x += 16) {
      g.beginPath();
      g.moveTo(x, 128);
      g.lineTo(x + 8, 118);
      g.lineTo(x + 16, 118);
      g.lineTo(x + 8, 128);
      g.fill();
    }
  }
};

function line(g: CanvasRenderingContext2D, x0: number, y0: number, x1: number, y1: number) {
  g.beginPath();
  g.moveTo(x0, y0);
  g.lineTo(x1, y1);
  g.stroke();
}

/** One wall face's worth (a cell wide, skirting to ceiling) of `finish`, as a texture. */
function finishTexture(finish: WallFinish) {
  const { lower, rail, upper, band, draw } = FINISH[finish];
  const canvas = document.createElement('canvas');
  canvas.width = 128;
  canvas.height = 128;
  const g = canvas.getContext('2d');
  if (g) {
    const railY = Math.round(128 * (1 - band));
    g.fillStyle = upper;
    g.fillRect(0, 0, 128, railY);
    g.fillStyle = lower;
    g.fillRect(0, railY, 128, 128 - railY);
    g.strokeStyle = 'rgba(11,14,28,.35)';
    g.lineWidth = 1.5;
    if (draw) PATTERNS[draw](g, railY);
    g.fillStyle = rail;
    g.fillRect(0, railY - 3, 128, 6);
  }
  const texture = new CanvasTexture(canvas);
  texture.colorSpace = SRGBColorSpace;
  return texture;
}

/** Each finish's material, made the first time a room needs it. */
function finishMaterials(kit: PropKit) {
  const made = new Map<WallFinish, Material>();
  return (finish: WallFinish) => {
    let material = made.get(finish);
    if (!material) {
      material = kit.toon(0xffffff, { map: finishTexture(finish) });
      made.set(finish, material);
    }
    return material;
  };
}

/** How far in front of the wall a finish sits: clear of it, behind the skirting and ribs. */
const FINISH_INSET = 0.02;

/**
 * A finish on the wall face from cell (cx, cz) towards (dx, dz), skirting to
 * ceiling: the whole face, or (`half` -1 or 1) the half of it towards -x/-z
 * or +x/+z.
 */
function addFinish(
  root: Group,
  cx: number,
  cz: number,
  [dx, dz]: readonly [number, number],
  material: Material,
  half: -1 | 0 | 1 = 0
) {
  const height = H - SKIRTING_HEIGHT;
  const geometry = new PlaneGeometry(half ? CELL / 2 : CELL, height);
  if (half) {
    // Half the pattern, not all of it squeezed.
    const uv = geometry.getAttribute('uv');
    for (let i = 0; i < uv.count; i++) uv.setX(i, uv.getX(i) / 2 + (half > 0 ? 0.5 : 0));
  }
  const face = new Mesh(geometry, material);
  const along = (half * CELL) / 4;
  face.position.set(
    cx + dx * (CELL / 2 - FINISH_INSET) + (dx ? 0 : along),
    SKIRTING_HEIGHT + height / 2,
    cz + dz * (CELL / 2 - FINISH_INSET) + (dz ? 0 : along)
  );
  // A plane faces +z; turn it to face back into the room.
  face.rotation.y = Math.atan2(-dx, -dz);
  root.add(face);
}

function addFloorCell(
  root: Group,
  room: RealWorldRoom,
  { cx, cz }: Cell,
  materials: CellMaterials,
  finish: Material | null = null
) {
  const map = room.walls;
  for (const side of NEIGHBOURS) {
    const [dx, dz] = side;
    if (!isSolidAt(map, cx + dx * CELL, cz + dz * CELL)) continue;
    const wall = cellAt(map, cx + dx * CELL, cz + dz * CELL);
    // Glass is a pane down the middle of its cell: the floor runs on up to it, no wall face here.
    if (wall === GLASS) continue;
    addSkirting(root, cx, cz, side, materials.trim, skirtingGap(wall));
    if (wall !== '#') continue;
    const span = finish ? finishSpan(room, cx, cz, side) : 0;
    if (finish) addFinish(root, cx, cz, side, finish, span);
  }
}

/** A rib up the wall (#271: where `wallRibs` puts them, never in front of anything used). */
function addRib(root: Group, { x, z, side: [dx] }: WallRib, material: Material) {
  const rib = new Mesh(new BoxGeometry(dx ? RIB_DEPTH : RIB_WIDTH, H, dx ? RIB_WIDTH : RIB_DEPTH), material);
  rib.position.set(x, H / 2, z);
  root.add(rib);
}

/** One strip light over the table that sags and recovers now and then. Slow, never a strobe. */
function flickeringStrip(kit: PropKit) {
  const material = new MeshBasicMaterial({ color: NIGHT_LAB.strip });
  if (kit.reducedMotion) return material;
  const lit = new Color(NIGHT_LAB.strip);
  const dim = new Color(0x6b5a32);
  let level = 1;
  let last = 0;
  kit.animate((t) => {
    const dt = Math.min(0.1, t - last);
    last = t;
    const target = Math.sin(t * 1.9) * Math.sin(t * 0.43) > 0.8 ? 0.15 : 1;
    level += (target - level) * Math.min(1, dt * 5);
    material.color.copy(dim).lerp(lit, level);
  });
  return material;
}

/** Shifts `colors` from as built towards a colour; the same colour and mix twice does nothing. */
function lightTinter(colors: readonly Color[]) {
  const built = colors.map((color) => color.clone());
  const tint = new Color();
  let shown = '';
  return (color: number, mix: number) => {
    const key = `${color}:${mix}`;
    if (key === shown) return;
    shown = key;
    tint.set(color);
    colors.forEach((each, i) => each.copy(built[i]).lerp(tint, mix));
  };
}

/** The room's all-over light, and how far it dims (at `dark` 1) where only the strips should light things. */
const AMBIENT = { sky: 1.5, sun: 0.9, darkSky: 0.75, darkSun: 0.35 };

function lights(root: Group, tinted: Color[]) {
  const sky = new HemisphereLight(0xc8d4ff, 0x2a3566, AMBIENT.sky);
  const sun = new DirectionalLight(0xffffff, AMBIENT.sun);
  sun.position.set(0.5, 1, 0.3);
  root.add(sky, sun);
  tinted.push(sky.color);
  return (dark: number) => {
    sky.intensity = AMBIENT.sky + (AMBIENT.darkSky - AMBIENT.sky) * dark;
    sun.intensity = AMBIENT.sun + (AMBIENT.darkSun - AMBIENT.sun) * dark;
  };
}

/** Builders turn their front to +z; this turns it the way the piece faces. */
const FACING_TURN: Readonly<Record<Facing, number>> = {
  south: 0,
  east: Math.PI / 2,
  north: Math.PI,
  west: -Math.PI / 2
};

const BUILD: Readonly<Record<FurnitureKind, (kit: PropKit, nth: number) => Object3D>> = {
  myPod: (kit) => shatteredPod(kit),
  sleeperPod: (kit, nth) => sleeperPod(kit, 11 + nth * 5),
  lifeSupport: (kit) => lifeSupport(kit),
  desk: (kit) => watchDesk(kit),
  chair: (kit) => researcherChair(kit),
  bin: (kit) => paperBin(kit),
  table: (kit) => operatingTable(kit),
  cart: (kit) => instrumentCart(kit),
  jarShelf: (kit, nth) => jarShelf(kit, nth + 1),
  crates: (kit, nth) => crateStack(kit, nth % 2 ? -0.3 : 0.3),
  supplyShelf: (kit, nth) => supplyShelf(kit, nth),
  lampShelf: (kit) => lampShelf(kit),
  drums: (kit) => drums(kit),
  mopBucket: (kit) => mopBucket(kit),
  // The dock only: the drone on it is an actor, so it can wake and roll away.
  cleanerBot: (kit) => droneDock(kit),
  janitorCart: (kit) => janitorCart(kit),
  messTable: (kit) => messTable(kit),
  galley: (kit) => galley(kit),
  vending: (kit) => vendingMachine(kit),
  washer: (kit) => washer(kit),
  coatRack: (kit, nth) => coatRack(kit, nth),
  lockers: (kit) => lockers(kit),
  securityDesk: (kit) => securityDesk(kit),
  doorsBoard: (kit) => doorsBoard(kit),
  dryerStack: (kit) => dryerStack(kit),
  foldingTable: (kit) => foldingTable(kit),
  hamper: (kit) => hamper(kit),
  linenLine: (kit, nth) => linenLine(kit, nth),
  noticeBoard: (kit, nth) => noticeBoard(kit, nth),
  pilotSeat: (kit) => pilotSeat(kit),
  helm: (kit) => helm(kit),
  navConsole: (kit, nth) => navConsole(kit, nth),
  dronePad: (kit) => dronePad(kit),
  callPanel: (kit) => callPanel(kit),
  deckDirectory: (kit) => deckDirectory(kit),
  deliveryCart: (kit) => deliveryCart(kit),
  wardList: (kit) => wardList(kit),
  goodsShelf: (kit) => goodsShelf(kit),
  clipboard: (kit) => clipboard(kit),
  maintenanceNotice: (kit) => maintenanceNotice(kit),
  corridorBreaker: (kit) => corridorBreaker(kit),
  monitorWall: (kit) => monitorWall(kit),
  workstation: (kit, nth) => workstation(kit, nth),
  leadDesk: (kit) => leadDesk(kit),
  logger: (kit) => logger(kit),
  files: (kit) => files(kit),
  scanBench: (kit) => scanBench(kit),
  storeShelf: (kit) => storeShelf(kit),
  storeWallShelf: (kit) => storeWallShelf(kit),
  officeDesk: (kit) => officeDesk(kit),
  bookshelf: (kit) => bookshelf(kit),
  pinboard: (kit) => pinboard(kit),
  whiteboard: (kit) => whiteboard(kit),
  plant: (kit) => plant(kit),
  readingChair: (kit) => readingChair(kit),
  sideTable: (kit) => sideTable(kit),
  coatStand: (kit) => coatStand(kit),
  bootBench: (kit) => bootBench(kit),
  emergencyLocker: (kit) => emergencyLocker(kit),
  droneFlap: (kit) => droneFlap(kit),
  pipeRun: (kit) => pipeRun(kit),
  droneCharger: (kit) => droneCharger(kit),
  breakerPanel: (kit) => breakerPanel(kit),
  ladderToolbox: (kit) => ladderToolbox(kit),
  cableSpools: (kit) => cableSpools(kit),
  sinkMirror: (kit) => sinkMirror(kit),
  handDryer: (kit) => handDryer(kit),
  stall: (kit) => stall(kit),
  wetFloorSign: (kit) => wetFloorSign(kit),
  uniformRack: (kit) => uniformRack(kit),
  chargingPegs: (kit) => chargingPegs(kit),
  blasterCrate: (kit) => blasterCrate(kit),
  signInLog: (kit) => signInLog(kit),
  weaponRack: (kit) => weaponRack(kit),
  coffeeStation: (kit) => coffeeStation(kit),
  visitorBench: (kit) => visitorBench(kit),
  commsPanel: (kit) => commsPanel(kit),
  commsConsole: (kit) => commsConsole(kit),
  captainsChair: (kit) => captainsChair(kit),
  emergencySuits: (kit) => emergencySuits(kit)
};

function addFurniture(root: Group, room: RealWorldRoom, kit: PropKit) {
  const counts = new Map<FurnitureKind, number>();
  for (const piece of room.furniture) {
    const nth = counts.get(piece.kind) ?? 0;
    counts.set(piece.kind, nth + 1);
    const object = BUILD[piece.kind](kit, nth);
    object.position.set(piece.x, 0, piece.z);
    object.rotation.y = FACING_TURN[piece.facing];
    root.add(object);
  }
  // Cables you could follow: each sleeper up into the tray, along to life
  // support; the crown on the table along the floor to the watch desk.
  const pods = room.furniture.filter((piece) => piece.kind === 'sleeperPod');
  const support = furnitureOf(room, 'lifeSupport');
  if (pods.length && support) {
    const trayZ = (pods[0].z + support.z) / 2 - 0.2;
    root.add(
      cableTray(
        kit,
        pods[0].x - 1,
        support.x - 0.8,
        trayZ,
        pods.map((pod) => pod.x),
        pods[0].z
      )
    );
  }
  const table = furnitureOf(room, 'table');
  const desk = furnitureOf(room, 'desk');
  if (table && desk) {
    const deskFront = desk.x + 0.7;
    root.add(
      floorCable(kit, [
        [table.x + 0.1, table.z],
        [table.x - 1.2, table.z + 0.5],
        [(table.x + deskFront) / 2, table.z + 1.1],
        [deskFront + 0.6, desk.z + 1.1],
        [deskFront, desk.z + 1.0]
      ])
    );
  }
}

export interface BuiltRoom {
  /** The room, placed in the world: add whatever belongs in it here, so it shows and hides with it. */
  root: Group;
  /**
   * In the same place, drawn whichever room Danilo is in: the vent (seen
   * from the deck through its skylight and hatch) and the scene's shared lights.
   */
  always: Group;
  /** The vent behind the `V` grate, if the room has one. */
  vent: LabVent | null;
  /** The service door (`S`), if the room has one. */
  serviceDoor: ServiceDoorView | null;
  /** The service passage's door (`L`), locked until a terminal opens it, if the room has one. */
  sideDoor: ServiceDoorView | null;
  /** The armoury's door (`A`, #212), locked until the release button opens it, if the room has one. */
  armouryDoor: ServiceDoorView | null;
  /** The freight lift's doors (`F`, #232), its lamp red until they open, if the room has them. */
  liftDoor: ServiceDoorView | null;
  /**
   * Shift the room's light towards `color` by `mix` (0 as built, 1 all
   * `color`): its strips, their pools and their light, and the all-over light
   * if it brings it. The alarm's red, the search's amber (#268). Only the look:
   * how lit a spot is for the rules stays the core's `lightAt`.
   */
  tintLight(color: number, mix: number): void;
  /** Turn on (or off) the strips that wait on the doors of kind `door` (the armoury's light). */
  setStripsOn(door: string, on: boolean): void;
  /** The sliding doors (`P`) that open for anyone, each with its door in the core. */
  autoDoors: ReadonlyArray<{ door: AutoDoor; view: ServiceDoorView }>;
  /** For adding moving things to the room: they share its materials and its clock. */
  kit: PropKit;
  /**
   * Where something at (x, z) belongs, to show and hide with it: `root`, for
   * a room built whole. A room built in parts answers with the part's root.
   */
  rootAt(x: number, z: number): Group;
  /** Advance the room's small motions (bubbles, screens, the flicker, the door) to `seconds`. */
  update(seconds: number): void;
  /**
   * Dim the all-over light (a room built with `lights`), 0 as built to 1 dark:
   * down on the deck, the strips do the lighting.
   */
  setDark(dark: number): void;
  /**
   * Show or hide `root`: the room and everything in it, built here or added
   * later (loose things, aliens, cameras, screens). `always` stays. Hidden,
   * none of it is drawn or lights anything: no cost while Danilo is in the
   * other room.
   */
  setShown(shown: boolean): void;
  dispose(): void;
}

/** A ceiling panel over [x0, x1] × [z0, z1], facing down. */
function ceilingPanel(material: Material, x0: number, x1: number, z0: number, z1: number) {
  const panel = new Mesh(new PlaneGeometry(x1 - x0, z1 - z0), material);
  panel.rotation.x = Math.PI / 2;
  panel.position.set((x0 + x1) / 2, H, (z0 + z1) / 2);
  return panel;
}

type Hole = { x: number; z: number };

/** The ceiling over one cell, cut round a `VENT_CELL`-wide hole in it if there is one. */
function ceilingOver(material: Material, x0: number, z0: number, holes: readonly Hole[]): Mesh[] {
  const x1 = x0 + CELL;
  const z1 = z0 + CELL;
  const hole = holes.find(({ x, z }) => x > x0 && x < x1 && z > z0 && z < z1);
  if (!hole) return [ceilingPanel(material, x0, x1, z0, z1)];
  const half = VENT_CELL / 2;
  const [hx0, hx1, hz0, hz1] = [hole.x - half, hole.x + half, hole.z - half, hole.z + half];
  const pieces: Array<[number, number, number, number]> = [
    [x0, x1, z0, hz0],
    [x0, x1, hz1, z1],
    [x0, hx0, hz0, hz1],
    [hx1, x1, hz0, hz1]
  ];
  return pieces
    .filter(([ax, bx, az, bz]) => bx - ax > 0.01 && bz - az > 0.01)
    .map(([ax, bx, az, bz]) => ceilingPanel(material, ax, bx, az, bz));
}

/** The cells `keep` builds, as a box of cells: its first and last column and row. */
function cellBounds(map: RealWorldMap, keep: (cx: number, cz: number, char: string) => boolean) {
  const bounds = { x0: Infinity, z0: Infinity, x1: -Infinity, z1: -Infinity };
  map.forEach((row, zi) => {
    [...row].forEach((char, xi) => {
      if (!keep((xi + 0.5) * CELL, (zi + 0.5) * CELL, char)) return;
      bounds.x0 = Math.min(bounds.x0, xi);
      bounds.z0 = Math.min(bounds.z0, zi);
      bounds.x1 = Math.max(bounds.x1, xi + 1);
      bounds.z1 = Math.max(bounds.z1, zi + 1);
    });
  });
  return bounds;
}

/**
 * Where the room's floor is cut away: under each of its vent's floor grates
 * (#254), where the duct runs over the room below. The plan's box of floor
 * runs under the service chase the duct crawls through, so without the cut
 * the floor shuts off the view down through the slats.
 */
const floorHoles = (room: RealWorldRoom): Hole[] =>
  room.vent ? ductCells(room.vent).filter(({ char }) => char === 'g' || char === 'o') : [];

/** A `VENT_CELL`-wide square round `hole`, as a path in the floor's shape (its y is the world's -z). */
function holePath({ x, z }: Hole) {
  const half = VENT_CELL / 2;
  const path = new Path();
  path.moveTo(x - half, -(z - half));
  path.lineTo(x - half, -(z + half));
  path.lineTo(x + half, -(z + half));
  path.lineTo(x + half, -(z - half));
  path.closePath();
  return path;
}

/**
 * The floor over [x0, x1] × [z0, z1] (metres), cut round `holes`. Laid out in
 * the world's own metres, so its tiles line up with the cells (a tile a cell).
 */
function floorOver(material: Material, x0: number, x1: number, z0: number, z1: number, holes: readonly Hole[]) {
  const outline = new Shape();
  outline.moveTo(x0, -z0);
  outline.lineTo(x1, -z0);
  outline.lineTo(x1, -z1);
  outline.lineTo(x0, -z1);
  outline.closePath();
  outline.holes.push(...holes.filter(({ x, z }) => x > x0 && x < x1 && z > z0 && z < z1).map(holePath));
  const floor = new Mesh(new ShapeGeometry(outline), material);
  floor.rotation.x = -Math.PI / 2;
  return floor;
}

/** The floor tiles under the cells `keep` builds, and the ceiling over the open ones, with holes for hatches and skylights. */
function floorAndCeiling(kit: PropKit, room: RealWorldRoom, keep: (cx: number, cz: number, char: string) => boolean) {
  const map = room.walls;
  const { x0, z0, x1, z1 } = cellBounds(map, keep);
  const floorMaterial = kit.toon(0xffffff, { map: floorTexture() });
  const floor = floorOver(floorMaterial, x0 * CELL, x1 * CELL, z0 * CELL, z1 * CELL, floorHoles(room));
  const material = kit.toon(NIGHT_LAB.ceiling);
  const holes = [...(room.hatch ? [room.hatch] : []), ...(room.skylights ?? [])];
  const ceiling: Mesh[] = [];
  map.forEach((row, zi) => {
    [...row].forEach((char, xi) => {
      if (!keep((xi + 0.5) * CELL, (zi + 0.5) * CELL, char)) return;
      if ('.SLFP'.includes(char) || char === ARMOURY_DOOR || char === GLASS)
        ceiling.push(...ceilingOver(material, xi * CELL, zi * CELL, holes));
    });
  });
  return [floor, ...ceiling];
}

export interface BuildOptions {
  /** The scene's shared lights; only one room in a scene should bring them. */
  lights: boolean;
  /**
   * Build only part of the room: the cells inside `area` (or, not `inside`,
   * the rest), so each part can be shown on its own. The walls and doors
   * between the parts are built in both: each needs them, seen from its side.
   */
  part?: { area: Area; inside: boolean };
  /** What's used on the walls (#271: a terminal's screen, a panel): no rib goes up in front of it. */
  keepClear?: readonly CellCenter[];
}

/**
 * Whether the cell at (cx, cz) belongs in the part being built: inside it,
 * or a wall or door with the part's open floor on one side.
 */
function partKeeper(map: RealWorldMap, part: BuildOptions['part']) {
  if (!part) return () => true;
  const inPart = (x: number, z: number) => isInside(part.area, x, z) === part.inside;
  return (cx: number, cz: number, char: string) => {
    if (inPart(cx, cz)) return true;
    if (!isSolidAt(map, cx, cz) && char !== 'P') return false;
    return NEIGHBOURS.some(([dx, dz]) => {
      const x = cx + dx * CELL;
      const z = cz + dz * CELL;
      return inPart(x, z) && !isSolidAt(map, x, z);
    });
  };
}

/** `room` with only what stands, and hangs, in the part being built: its furniture and its strips. */
function partOf(room: RealWorldRoom, part: BuildOptions['part']): RealWorldRoom {
  if (!part) return room;
  const inPart = ({ x, z }: { x: number; z: number }) => isInside(part.area, x, z) === part.inside;
  return { ...room, furniture: room.furniture.filter(inPart), strips: room.strips?.filter(inPart) };
}

/**
 * Which face of its cell a door is on (a cell's step, dx, dz). A door between
 * two rooms (the armoury's) is on the lit side, where he walks up to it and
 * stops; the freight lift's (#232) on the side away from the car, where you
 * wait for the lift; any other on the cell's first open side.
 */
function doorFace(room: RealWorldRoom, cell: Cell): readonly [number, number] {
  if (cell.char === ARMOURY_DOOR) return openSidesByLight(room, cell.cx, cell.cz)[0] ?? [1, 0];
  if (cell.char !== 'F') return openSide(room.walls, cell.cx, cell.cz) ?? [1, 0];
  const car = room.liftCar;
  const outside = ([sx, sz]: readonly [number, number]) =>
    !isSolidAt(room.walls, cell.cx + sx * CELL, cell.cz + sz * CELL) &&
    !(car && isInside(car, cell.cx + sx * CELL, cell.cz + sz * CELL));
  return NEIGHBOURS.find(outside) ?? [1, 0];
}

/**
 * A sliding door in its wall cell: the service door (`S`, a drone sign on it),
 * a locked door (`L`), the armoury's, or the freight lift's (`F`): a doorway
 * through the wall, the door itself on the face of the room it belongs to.
 */
function addServiceDoor(room: RealWorldRoom, root: Group, cell: Cell, kit: PropKit): ServiceDoorView {
  const view = serviceDoor(kit, CELL, { signed: cell.char === 'S' });
  const [dx, dz] = doorFace(room, cell);
  view.root.position.set(cell.cx + dx * (CELL / 2 - 0.2), 0, cell.cz + dz * (CELL / 2 - 0.2));
  view.root.rotation.y = Math.atan2(dx, dz);
  root.add(view.root);
  return view;
}

/** A `P` cell: a passage between two rooms, a sliding door across its middle. */
function addAutoDoor(root: Group, door: AutoDoor, kit: PropKit): ServiceDoorView {
  const view = serviceDoor(kit, CELL, { forAnyone: true });
  view.root.position.set(door.x, 0, door.z);
  view.root.rotation.y = door.alongZ ? 0 : Math.PI / 2;
  root.add(view.root);
  return view;
}

/**
 * Slide each of `room`'s sliding doors (`P`) open for whoever in `openers`
 * (`doorOpenersOn` the room's floor) is at it, and shut once they've gone (#259).
 */
export function showAutoDoors(room: Pick<BuiltRoom, 'autoDoors'>, openers: readonly CellCenter[]) {
  for (const { door, view } of room.autoDoors) view.setOpen(autoDoorOpen(door, openers));
}

function dispose(root: Group) {
  const disposed = new Set<Material>();
  root.traverse((object) => {
    if (!(object instanceof Mesh)) return;
    object.geometry.dispose();
    for (const material of [object.material].flat() as Material[]) disposed.add(material);
  });
  for (const material of disposed) {
    for (const value of Object.values(material)) {
      if (value && typeof value === 'object' && 'isTexture' in value) (value as { dispose(): void }).dispose();
    }
    material.dispose();
  }
}

/**
 * Build a room from its plan in `@/game/core/realWorld`: the lab, or the ship
 * deck (or part of it), placed in the world at its `offset`. A room with its
 * own strips gets them where it says, with pools of light under them;
 * otherwise every other floor cell has one.
 */
export function buildRoom(
  whole: RealWorldRoom,
  reducedMotion: boolean,
  options: BuildOptions = { lights: true }
): BuiltRoom {
  const room = partOf(whole, options.part);
  const keep = partKeeper(whole.walls, options.part);
  const updates: Array<(seconds: number) => void> = [];
  const kit: PropKit = { toon: makeToon(), animate: (update) => updates.push(update), reducedMotion };
  const root = new Group();
  const always = new Group();
  if (room.offset) {
    root.position.set(room.offset.x, room.offset.y, room.offset.z);
    always.position.copy(root.position);
  }
  const map = room.walls;
  /** The room's light colours, as built: what `tintLight` shifts. */
  const tinted: Color[] = [];
  const setDark = options.lights ? lights(always, tinted) : () => {};
  root.add(...floorAndCeiling(kit, room, keep));

  const strip = new MeshBasicMaterial({ color: NIGHT_LAB.strip });
  tinted.push(strip.color);
  const materials: CellMaterials = { wall: kit.toon(NIGHT_LAB.wall), trim: kit.toon(NIGHT_LAB.ceiling), strip };
  const glassLook = {
    pane: glass(NIGHT_LAB.glass, 0.22),
    sheen: new MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.2, depthWrite: false })
  };
  const flicker = flickeringStrip(kit);
  const table = furnitureOf(room, 'table');
  const flickerCell = table ? `${Math.floor(table.x / CELL)},${Math.floor(table.z / CELL)}` : '';
  const monitors = { count: 0 };
  const doors: ServiceDoorView[] = [];
  const sideDoors: ServiceDoorView[] = [];
  const armouryDoors: ServiceDoorView[] = [];
  const liftDoors: ServiceDoorView[] = [];
  const duct = room.vent;
  /** Cells with something built into them; the rest are plain wall or floor. */
  const windows: Cell[] = [];
  const special: Partial<Record<string, (cell: Cell) => void>> = {
    // Solid ship between rooms: nothing to draw.
    ' ': () => {},
    W: (cell) => {
      addWindowCell(root, map, cell, materials.wall);
      windows.push(cell);
    },
    [GLASS]: (cell) => addGlassCell(root, room, cell, materials, glassLook),
    V: (cell) =>
      duct ? addVentWallCell(root, cell, duct, materials.wall) : addWallCell(root, map, cell, materials, null),
    [ARMOURY_DOOR]: (cell) => {
      addFloorCell(root, room, cell, materials);
      armouryDoors.push(addServiceDoor(room, root, cell, kit));
    },
    S: (cell) => {
      addFloorCell(root, room, cell, materials);
      doors.push(addServiceDoor(room, root, cell, kit));
    },
    L: (cell) => {
      addFloorCell(root, room, cell, materials);
      sideDoors.push(addServiceDoor(room, root, cell, kit));
    },
    F: (cell) => {
      addFloorCell(root, room, cell, materials);
      liftDoors.push(addServiceDoor(room, root, cell, kit));
    },
    // A passage with a sliding door across it: each room's walls run up to the door.
    P: (cell) => {
      addFloorCell(root, room, cell, materials);
      const alongZ = autoDoorsOf(map).find((door) => door.x === cell.cx && door.z === cell.cz)?.alongZ ?? true;
      for (const half of [-1, 1] as const) {
        const beyond = finishMaterialAt(cell.cx + (alongZ ? 0 : half * CELL), cell.cz + (alongZ ? half * CELL : 0));
        if (!beyond) continue;
        for (const side of NEIGHBOURS) {
          if (cellAt(map, cell.cx + side[0] * CELL, cell.cz + side[1] * CELL) === '#')
            addFinish(root, cell.cx, cell.cz, side, beyond, half);
        }
      }
    }
  };
  const finishMaterial = finishMaterials(kit);
  /** How the walls round a floor cell are done up, if its room says. */
  const finishMaterialAt = (x: number, z: number) => {
    const finish = finishAt(room, x, z);
    return finish ? finishMaterial(finish) : null;
  };
  const finishOf = (cell: Cell) => finishMaterialAt(cell.cx, cell.cz);
  /** Without its own strips, a room gets one over every other floor cell (the lab's over the table flickers). */
  const gridStrip = (cell: Cell, xi: number, zi: number) => {
    const flickers = `${xi},${zi}` === flickerCell;
    const ownStrips = room.strips && !(room.gridLit && isInside(room.gridLit, cell.cx, cell.cz));
    if (ownStrips || (!flickers && (xi + zi) % 2)) return;
    addStrip(root, { x: cell.cx, z: cell.cz }, flickers ? flicker : materials.strip);
  };
  map.forEach((row, zi) => {
    [...row].forEach((char, xi) => {
      const cell = { char, cx: (xi + 0.5) * CELL, cz: (zi + 0.5) * CELL };
      if (!keep(cell.cx, cell.cz, char)) return;
      const build = special[char];
      if (build) return build(cell);
      if (char === '#' && ductCrosses(duct, cell.cx, cell.cz)) return addWallFaces(root, map, cell, materials);
      if (isSolidAt(map, cell.cx, cell.cz))
        return addWallCell(root, map, cell, materials, wallFixture(kit, char, monitors));
      // The freight lift's car is lined by its own steel box (`liftCar`, #256): no finish, skirting or ribs behind it.
      if (room.liftCar && isInside(room.liftCar, cell.cx, cell.cz)) return;
      addFloorCell(root, room, cell, materials, finishOf(cell));
      gridStrip(cell, xi, zi);
    });
  });
  for (const rib of wallRibs(whole, options.keepClear)) {
    if (keep(rib.cell.x, rib.cell.z, cellAt(map, rib.cell.x, rib.cell.z))) addRib(root, rib, materials.wall);
  }
  const gated = room.strips ? addRoomStrips(root, room.strips, materials.strip, tinted) : new Map<string, Group>();
  const tintLight = lightTinter(tinted);
  addFurniture(root, room, kit);
  addSky(root, map, windows);
  const vent = room.vent ? buildVent(kit, room.vent) : null;
  // Seen from the deck through its skylight and hatch: drawn whichever room he's in.
  if (vent) always.add(vent.root);
  const serviceDoorView = doors[0] ?? null;
  const sideDoorView = sideDoors[0] ?? null;
  const armouryDoorView = armouryDoors[0] ?? null;
  const liftDoorView = liftDoors[0] ?? null;
  const autoDoors = autoDoorsOf(map)
    .filter((door) => keep(door.x, door.z, 'P'))
    .map((door) => ({ door, view: addAutoDoor(root, door, kit) }));

  return {
    root,
    always,
    vent,
    serviceDoor: serviceDoorView,
    sideDoor: sideDoorView,
    armouryDoor: armouryDoorView,
    liftDoor: liftDoorView,
    tintLight,
    setStripsOn(door, on) {
      const group = gated.get(door);
      if (group) group.visible = on;
    },
    autoDoors,
    kit,
    rootAt: () => root,
    setDark,
    setShown(shown) {
      root.visible = shown;
    },
    update(seconds) {
      for (const update of updates) update(seconds);
      vent?.update(seconds);
      serviceDoorView?.update(seconds);
      sideDoorView?.update(seconds);
      armouryDoorView?.update(seconds);
      liftDoorView?.update(seconds);
      for (const { view } of autoDoors) view.update(seconds);
    },
    dispose() {
      dispose(root);
      dispose(always);
    }
  };
}
