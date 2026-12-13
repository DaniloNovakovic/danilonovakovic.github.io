/**
 * The real world (Out of Bounds Act 4, ADR-0007): the lab where the aliens
 * research the human mind. Danilo wakes here, unplugged from the pod that ran
 * the portfolio; other people are still plugged in. Plain data so the rules
 * stay testable without WebGL.
 *
 * The lab is laid out like a working room, in zones (#145):
 * - north, **the ward**: pods in a row against the wall, cabled up into a
 *   ceiling tray that runs to the life-support rack in the corner;
 * - west, **the watch desk**: under the two monitors, where a researcher sits
 *   watching the sleepers; the sketchbook page lies on it, being studied;
 * - middle, **the procedure bay**: the operating table under its lamp, the
 *   instrument cart beside it, specimen shelves on the nearest wall;
 * - south, **the way out**: the locked door, delivery crates beside it, and
 *   the vent, half hidden behind crates in the corner.
 * The route from Danilo's pod to the door stays clear.
 *
 * The door stays locked from inside: staff and drones only, opened from the
 * gowning room beyond it. The only way out is the vent: pry the grate off and
 * crawl through a short, dark duct. Its first floor grate, bolted, looks down
 * into a ship corridor where a researcher walks past; the second pries open
 * and drops into the ship deck's storeroom (`shipDeck.ts`).
 *
 * The lab is one room of the research floor (#208, #232), and its plan is the
 * whole floor's: the freight lift's car and the landing it opens onto, the
 * corridor along the lab's south wall (a viewing window onto it), the gowning
 * room between the corridor and the lab's door, and the three rooms off the
 * corridor (#233): the analysis room, where the logger prints this escape;
 * the reference store, what came with each subject; and the lead
 * researcher's office. At night nobody's up here.
 */
export type RealWorldMap = readonly string[];

/**
 * Walls and what's set into them, one character per cell, seen from above,
 * north at the top: `#` wall, `V` vent grate, `D` locked door, `M` monitor,
 * `S` a service door (shut until something with access opens it), `L` a
 * locked door that only a terminal opens (`unlocked`), `P` a
 * passage with a sliding door across it that opens for whoever walks up, `A` the
 * armoury's door, a locked sliding door that the release button on the
 * security desk opens (#212), `F` the freight lift's doors (#232, shut
 * unless the car is there with them open: `liftOpenAt`), `W` a window onto space, `G` interior
 * glass between two rooms (solid to walk, throw or shoot into, clear to see
 * through: `seesThrough`), `E` an escape
 * pod's hatch, a space for solid ship with nothing to
 * draw (between rooms), `.` floor.
 */
const LAB_WALLS: RealWorldMap = [
  '#########',
  // The freight lift's car (#232), over the one below (cols 14–15).
  '#.......#    ####',
  '#.......#    #..#',
  // Its doors open south onto the landing.
  'M.......#     #F###',
  // The service chase (cols 9–14): the vent's duct runs inside its north wall. Then the goods-in bay (#257).
  'M.......# #####..##',
  // The chase's walk-in end (cols 11–12, clear of the duct), off the corridor: the corridor's breaker (#263).
  '#.......V##..##..##',
  // The lab's south wall: its door into the gowning room, the viewing window onto the corridor, the chase's door.
  '###S#GG#####P##..##',
  // The gowning room (cols 1–3), its door east onto the corridor; the corridor from the landing west.
  '#...P.............#',
  // Off the corridor (#233): the analysis room, the reference store, the lead researcher's office.
  '#######P#P#######P#',
  '#.......#....#....#',
  '#.......#....#....#',
  '#.......#....#....#',
  '###################'
];

/** World units per map cell. */
export const REAL_WORLD_CELL = 3;
export const REAL_WORLD_WALL_HEIGHT = 3.2;
export const REAL_WORLD_EYE_HEIGHT = 1.6;
/** How close Danilo can get to a wall. */
export const REAL_WORLD_PLAYER_RADIUS = 0.55;
/** Walking speed, world units per second. */
export const REAL_WORLD_WALK_SPEED = 4;

/** What stands on the lab floor. */
export type FurnitureKind =
  | 'myPod'
  | 'sleeperPod'
  | 'lifeSupport'
  | 'desk'
  | 'chair'
  | 'bin'
  | 'table'
  | 'cart'
  | 'jarShelf'
  | 'crates'
  | 'supplyShelf'
  | 'lampShelf'
  | 'drums'
  | 'mopBucket'
  | 'cleanerBot'
  | 'janitorCart'
  | 'messTable'
  | 'galley'
  | 'vending'
  | 'washer'
  | 'coatRack'
  | 'lockers'
  | 'securityDesk'
  | 'doorsBoard'
  | 'dryerStack'
  | 'foldingTable'
  | 'hamper'
  | 'linenLine'
  | 'noticeBoard'
  | 'pilotSeat'
  | 'helm'
  | 'navConsole'
  // The spine and the rooms off it (#211).
  | 'dronePad'
  | 'callPanel'
  | 'deckDirectory'
  | 'bootBench'
  | 'emergencyLocker'
  | 'droneFlap'
  | 'pipeRun'
  | 'droneCharger'
  | 'breakerPanel'
  | 'ladderToolbox'
  | 'cableSpools'
  | 'sinkMirror'
  | 'handDryer'
  | 'stall'
  | 'wetFloorSign'
  | 'uniformRack'
  | 'chargingPegs'
  | 'blasterCrate'
  | 'signInLog'
  | 'weaponRack'
  | 'coffeeStation'
  | 'visitorBench'
  | 'commsPanel'
  | 'commsConsole'
  | 'captainsChair'
  | 'emergencySuits'
  // The research floor's landing (#232), a goods-in bay since #257.
  | 'deliveryCart'
  | 'wardList'
  | 'goodsShelf'
  | 'clipboard'
  | 'maintenanceNotice'
  // The service chase's maintenance breaker for the corridor (#263).
  | 'corridorBreaker'
  // The rooms off its corridor (#233): the analysis room, the reference store, the lead's office.
  | 'monitorWall'
  | 'workstation'
  | 'leadDesk'
  | 'logger'
  | 'files'
  | 'scanBench'
  | 'storeShelf'
  | 'storeWallShelf'
  | 'officeDesk'
  | 'bookshelf'
  | 'pinboard'
  | 'whiteboard'
  | 'plant'
  // Its reading corner (#260): where the lead studies the drawings.
  | 'readingChair'
  | 'sideTable'
  | 'coatStand';

/** Which way a piece's front looks. */
export type Facing = 'north' | 'east' | 'south' | 'west';

export interface Furniture {
  kind: FurnitureKind;
  x: number;
  z: number;
  facing: Facing;
}

/**
 * Footprints seen from above: a circle, or a box `width` across its front and
 * `depth` front to back. `top` is how high its top is, where a thrown thing
 * can land.
 */
type Shape = { radius: number; top: number } | { width: number; depth: number; top: number };

const SHAPE: Readonly<Record<FurnitureKind, Shape>> = {
  myPod: { radius: 1.15, top: 0.4 },
  sleeperPod: { radius: 1.1, top: 2.9 },
  lifeSupport: { width: 2.2, depth: 1.1, top: 2.4 },
  desk: { width: 5, depth: 1.3, top: 0.95 },
  chair: { radius: 0.45, top: 0.6 },
  bin: { radius: 0.32, top: 0.6 },
  table: { width: 2.6, depth: 1.1, top: 1.05 },
  cart: { width: 0.8, depth: 0.5, top: 1.05 },
  jarShelf: { width: 2.3, depth: 0.75, top: 2.2 },
  crates: { width: 1.4, depth: 1.4, top: 1.3 },
  supplyShelf: { width: 2.4, depth: 0.7, top: 2.2 },
  lampShelf: { width: 2.4, depth: 0.7, top: 2.2 },
  drums: { width: 1.5, depth: 0.8, top: 1.0 },
  mopBucket: { radius: 0.5, top: 0.7 },
  cleanerBot: { radius: 0.6, top: 0.7 },
  janitorCart: { width: 1.3, depth: 0.7, top: 1.03 },
  messTable: { width: 3, depth: 1.2, top: 0.8 },
  // Counter height; the wall cupboards over it hang clear of anyone's sight.
  galley: { width: 3.04, depth: 0.7, top: 0.94 },
  vending: { width: 1.3, depth: 0.9, top: 2.3 },
  washer: { width: 1.1, depth: 1, top: 1.1 },
  coatRack: { width: 2.6, depth: 0.6, top: 2 },
  lockers: { width: 2.4, depth: 0.6, top: 2.3 },
  securityDesk: { width: 2.6, depth: 1, top: 0.95 },
  // The security post's doors board and watch log (#272), flat on the wall.
  doorsBoard: { width: 1.8, depth: 0.08, top: 2.15 },
  dryerStack: { width: 1.1, depth: 1, top: 2.2 },
  foldingTable: { width: 2.2, depth: 0.9, top: 0.9 },
  hamper: { width: 0.9, depth: 0.7, top: 0.9 },
  // Sheets hung out to dry: you can't walk through them, and nobody sees through them.
  linenLine: { width: 3.6, depth: 0.2, top: 2.1 },
  // Pinned flat to a wall: a notice board, nothing to bump into.
  noticeBoard: { width: 1.4, depth: 0.05, top: 2.1 },
  // Low enough to see over: the pilot's head shows over its back.
  pilotSeat: { radius: 0.6, top: 1.3 },
  helm: { width: 4, depth: 1, top: 1.05 },
  navConsole: { width: 2.4, depth: 0.9, top: 1.15 },
  // The lift lobby's pad, flush with the floor: a drone parks on it for the lift to read its tag.
  dronePad: { width: 1.6, depth: 1.6, top: 0.06 },
  // On the wall at hand height, by the lift: nothing to bump into.
  callPanel: { width: 0.4, depth: 0.06, top: 1.5 },
  // Flat on a wall, like the notice boards.
  deckDirectory: { width: 1.4, depth: 0.08, top: 2 },
  bootBench: { width: 2, depth: 0.5, top: 0.45 },
  emergencyLocker: { width: 1.2, depth: 0.4, top: 2 },
  // A low flap in the wall, too small for Danilo: the drones' own way in.
  droneFlap: { width: 0.8, depth: 0.1, top: 0.6 },
  // The service passage's pipes, the whole way along its south wall, below eye height.
  pipeRun: { width: 22, depth: 0.4, top: 1.2 },
  droneCharger: { width: 1, depth: 0.9, top: 0.5 },
  breakerPanel: { width: 1.6, depth: 0.2, top: 2 },
  // A stepladder under the open panel, a toolbox by it: under eye height, seen past.
  ladderToolbox: { width: 1.3, depth: 0.8, top: 1.4 },
  cableSpools: { width: 1.2, depth: 1, top: 0.9 },
  // Counter height; the mirror over it is on the wall.
  sinkMirror: { width: 1.6, depth: 0.6, top: 0.9 },
  handDryer: { width: 0.5, depth: 0.25, top: 1.3 },
  // Nobody sees over a stall's walls.
  stall: { width: 1.4, depth: 1.4, top: 2 },
  wetFloorSign: { width: 0.5, depth: 0.4, top: 0.6 },
  // The armoury (#212): the officers' spare uniforms on a rail, taller than anyone sees over.
  uniformRack: { width: 2.2, depth: 0.7, top: 1.9 },
  // The one blaster's charging pegs, on the back wall at chest height.
  chargingPegs: { width: 1.6, depth: 0.35, top: 1.6 },
  // The rest of the ship's blasters, sealed in a crate, uncharged.
  blasterCrate: { width: 1.6, depth: 1, top: 0.8 },
  // The bridge checkpoint (#213): the visitors' log open on the sign-in desk.
  signInLog: { width: 0.4, depth: 0.3, top: 1 },
  // The guards' rifles, racked on the wall: nobody sees over it.
  weaponRack: { width: 2, depth: 0.5, top: 1.9 },
  // A counter and the bridge's coffee machine, under eye height.
  coffeeStation: { width: 1.6, depth: 0.7, top: 1.4 },
  visitorBench: { width: 2.2, depth: 0.6, top: 0.45 },
  // Flat on the wall by the bridge door.
  commsPanel: { width: 0.8, depth: 0.1, top: 1.6 },
  // The ops room (#214): comms, at desk height; the captain's high-backed chair, seen over.
  commsConsole: { width: 2, depth: 0.8, top: 1.15 },
  captainsChair: { radius: 0.65, top: 1.4 },
  // Suits hung on the pod corridor's wall: nobody sees over them.
  emergencySuits: { width: 2, depth: 0.5, top: 2 },
  // The landing (#232): a delivery for the gowning room on a trolley, under eye height; the rota and the
  // ward list pinned flat on the wall.
  deliveryCart: { width: 2, depth: 1, top: 1.1 },
  wardList: { width: 1.6, depth: 0.05, top: 2 },
  // The goods-in bay (#257): deliveries waiting on wall shelving, nobody sees over it; the signed-for clipboard
  // and the maintenance notice flat on the wall.
  goodsShelf: { width: 2.6, depth: 0.7, top: 2.2 },
  clipboard: { width: 0.3, depth: 0.04, top: 1.6 },
  maintenanceNotice: { width: 0.7, depth: 0.04, top: 1.9 },
  // The service chase (#263): the corridor's breaker panel, flat on the wall.
  corridorBreaker: { width: 1.2, depth: 0.2, top: 2 },
  // The analysis room (#233). A desk's `facing` is the way whoever sits at it looks. The monitor wall, a
  // screen per subject, along the south wall; a workstation, its chair tucked in behind; the lead's desk;
  // the logger, a cabinet with its screen and printer, nobody sees over; the filing cabinets.
  monitorWall: { width: 13, depth: 0.4, top: 2.6 },
  workstation: { width: 2.6, depth: 1.4, top: 1.25 },
  leadDesk: { width: 2.6, depth: 1, top: 0.95 },
  logger: { width: 2, depth: 0.7, top: 1.75 },
  files: { width: 2.4, depth: 0.6, top: 1.3 },
  // The reference store: the scanning bench, the free-standing shelves (both sides), those on the wall.
  scanBench: { width: 3.4, depth: 0.9, top: 0.95 },
  storeShelf: { width: 8, depth: 0.9, top: 2.2 },
  storeWallShelf: { width: 10, depth: 0.9, top: 2.2 },
  // The office: its desk, a bookshelf, the sketches pinned flat on the wall, a plant.
  officeDesk: { width: 2.6, depth: 1.1, top: 0.95 },
  bookshelf: { width: 3, depth: 0.6, top: 2 },
  pinboard: { width: 3, depth: 0.05, top: 2.1 },
  whiteboard: { width: 1.9, depth: 0.05, top: 2.15 },
  plant: { radius: 0.4, top: 1.2 },
  // The reading corner (#260): an armchair, the side table by it, the coat stand by the door.
  readingChair: { radius: 0.5, top: 0.95 },
  sideTable: { width: 1.1, depth: 0.6, top: 0.62 },
  coatStand: { radius: 0.3, top: 1.8 }
};

/** The four grid neighbours, as (dx, dz) steps: east, west, south, north. */
export const NEIGHBOURS = [
  [1, 0],
  [-1, 0],
  [0, 1],
  [0, -1]
] as const;

/** World units per vent-duct cell: just wide enough to crawl along. */
export const VENT_CELL = 1.5;

/**
 * A crawl-only duct behind a wall grate, on its own finer grid. `plan` is one
 * character per cell seen from above, north at the top: `m` the mouth (the
 * room floor in front of the grate, where Danilo ducks down), `.` duct, `g`
 * a grate in the duct floor bolted from below (a look, not a way), `o` a
 * floor grate that pries open to drop through, and a space for solid.
 */
export interface VentDuct {
  plan: RealWorldMap;
  /** World position of the plan's north-west corner. */
  origin: { x: number; z: number };
  /** Height of the duct floor, and from there to its ceiling. */
  floor: number;
  height: number;
}

export interface RealWorldRoom {
  walls: RealWorldMap;
  furniture: readonly Furniture[];
  /** Where Danilo stands after waking, and which way the view starts facing. */
  wake: { x: number; z: number; yaw: number };
  /** The duct behind the room's `V` grate, if it has one. */
  vent?: VentDuct;
  /**
   * Where the room's plan sits in the world (its north-west corner, at floor
   * level). The lab is the origin; other rooms keep their own plan and rules
   * in local coordinates and are placed with this.
   */
  offset?: { x: number; y: number; z: number };
  /** A `VENT_CELL`-wide opening in the ceiling, centred here: where a duct drops in. */
  hatch?: { x: number; z: number };
  /** More `VENT_CELL`-wide openings in the ceiling, under duct grates you can only look down through. */
  skylights?: ReadonlyArray<{ x: number; z: number }>;
  /** Cells (their centres) with a light strip. Without it, every other floor cell has one. */
  strips?: ReadonlyArray<Strip>;
  /**
   * With strips of its own, where the room still has one over every other
   * floor cell, as if it had none: the lab, as built, inside the research floor (#232).
   */
  gridLit?: Area;
  /** The freight lift's car (#232): its floor, behind the lift's doors (`F`). */
  liftCar?: Area;
  /**
   * How the walls of an area are done up, so each room reads as its own
   * place: the floor cells inside `area` get `finish` on the walls round them.
   */
  finishes?: ReadonlyArray<{ area: Area; finish: WallFinish }>;
  /**
   * The ship's alarm is on (#268): its emergency beacons, one over each
   * sliding door (`P`), light the doorways. Never in a plan: the room as it
   * stands on alarm (`underAlarm` in `stealth.ts`) has it.
   */
  alarmLit?: boolean;
  /**
   * Breaker circuits cut (#263): their strips are off. Never in a plan: the
   * room as it stands with a breaker pulled (`circuitOff`) has it.
   */
  circuitsOff?: readonly string[];
}

/** A light strip in the ceiling, over (x, z). */
export interface Strip {
  x: number;
  z: number;
  /**
   * On only while the doors of this kind are open (a store room's light, as
   * the armoury's, `A`): off while one is still shut in the room's walls.
   */
  whileOpen?: string;
  /**
   * On a breaker's circuit (#263): off while the room has it cut (`circuitOff`).
   */
  circuit?: string;
  /**
   * An emergency floor light (the pod corridor's, #214), not a ceiling strip:
   * a small lamp in the floor, throwing a small pool.
   */
  emergency?: boolean;
}

/** A rectangle of the floor, in room coordinates. */
export interface Area {
  x0: number;
  z0: number;
  x1: number;
  z1: number;
}

/** Tiled for the wet rooms, warm panelling where the crew eat, a red band where security sits. */
export type WallFinish = 'tiles' | 'panelling' | 'security' | 'service' | 'bridge';

/** Whether (x, z) is inside `area`. */
export const isInside = (area: Area, x: number, z: number) =>
  x >= area.x0 && x <= area.x1 && z >= area.z0 && z <= area.z1;

/** The finish on the walls round the floor cell at (x, z), if its room has one. */
export const finishAt = (room: RealWorldRoom, x: number, z: number): WallFinish | null =>
  room.finishes?.find(({ area }) => isInside(area, x, z))?.finish ?? null;

/**
 * How much of the wall face from the floor cell at (x, z) towards `side`
 * carries its finish: all of it (0), or only the half towards -x/-z (-1) or
 * +x/+z (1). Where the floor carries on along that wall into a plain cell
 * done up differently (a corridor out of the room), the finish stops
 * halfway, at a rib, not mid-wall at the cell's edge.
 */
export function finishSpan(room: RealWorldRoom, x: number, z: number, [dx, dz]: readonly [number, number]): -1 | 0 | 1 {
  const own = finishAt(room, x, z);
  const carriesOn = (step: -1 | 1) => {
    const nx = x + (dx ? 0 : step * REAL_WORLD_CELL);
    const nz = z + (dz ? 0 : step * REAL_WORLD_CELL);
    // Walls, doors and passages (which do up their own halves) don't break it.
    return cellAt(room.walls, nx, nz) !== '.' || finishAt(room, nx, nz) === own;
  };
  const back = carriesOn(-1);
  const on = carriesOn(1);
  if (back === on) return 0;
  return back ? -1 : 1;
}

/**
 * The lab's vent: in through the east wall, a bend north in the dark, east
 * over a bolted grate above the lit corridor (something walks past below),
 * on over the corridor wall, then a bend south to the grate that opens into
 * the storeroom.
 */
export const LAB_VENT: VentDuct = {
  plan: [
    '    ....g.....', //
    '    .        .',
    '    .        o',
    'm....         '
  ],
  origin: { x: 22.5, z: 11.25 },
  floor: 0.2,
  height: 1.1
};

/**
 * The three rooms off the research floor's corridor (#233), each a workplace
 * first: who works there by day, where they sit (backs to a wall, the door in
 * view, never in line with it).
 */
const RESEARCH_ROOMS: readonly Furniture[] = [
  // The analysis room, the biggest: the day's researchers review what each subject's simulation recorded.
  // Three workstations face the monitor wall, a screen per subject (his: the broken drawn street).
  { kind: 'monitorWall', x: 12, z: 35.6, facing: 'north' },
  { kind: 'workstation', x: 8, z: 32.6, facing: 'south' },
  { kind: 'workstation', x: 13.5, z: 32.6, facing: 'south' },
  { kind: 'workstation', x: 19, z: 32.6, facing: 'south' },
  // The lead's desk against the west wall, its back to it, facing across to the door, the screens on its
  // right; its chair; the files beside it.
  { kind: 'leadDesk', x: 4.6, z: 29.4, facing: 'east' },
  { kind: 'chair', x: 3.65, z: 29.4, facing: 'east' },
  { kind: 'files', x: 3.4, z: 33.6, facing: 'east' },
  // The logger by the door, its back to the east wall: it prints what the ship's sensors see. Tonight, this escape.
  { kind: 'logger', x: 23.4, z: 31, facing: 'west' },
  // The reference store: what came with each subject, tagged, and scanned on the bench to build their
  // simulations. The bench by the door; the shelves deeper in, an aisle between them.
  { kind: 'scanBench', x: 34.5, z: 27.6, facing: 'south' },
  { kind: 'storeShelf', x: 33, z: 31.6, facing: 'south' },
  { kind: 'storeWallShelf', x: 33, z: 35.4, facing: 'north' },
  // The lead researcher's office, the one room about the aliens themselves, and about the lead coming round
  // to subject 3 being a person, not a specimen (#260): the desk in the far corner from the door, its back to
  // the wall, facing the way in; its chair; a chair for whoever's called in; its books; a plant.
  { kind: 'officeDesk', x: 46, z: 33, facing: 'north' },
  { kind: 'chair', x: 46, z: 34.4, facing: 'north' },
  { kind: 'chair', x: 46, z: 30.8, facing: 'south' },
  { kind: 'bookshelf', x: 42.4, z: 31, facing: 'east' },
  { kind: 'plant', x: 43, z: 35.3, facing: 'north' },
  // The corkboard on the wall opposite (#260): subject 3's own drawings from the sim, pinned in order as
  // evidence, the lead's notes under them.
  { kind: 'pinboard', x: 53.97, z: 32, facing: 'west' },
  // By its books, where it can see from the desk: the conclusion it keeps crossing out.
  { kind: 'whiteboard', x: 42.03, z: 28.3, facing: 'east' },
  // The reading corner (#260), where it studies the drawings: the armchair, its back to the south wall, the
  // door in view past its right shoulder (not in line with it), the corkboard on its right; the side table
  // (a lamp, switched off; a cold mug; the printed sketches; its notebook, open); its coat on the stand by the door.
  { kind: 'readingChair', x: 50.4, z: 35.2, facing: 'north' },
  { kind: 'sideTable', x: 51.85, z: 35.4, facing: 'north' },
  { kind: 'coatStand', x: 53.45, z: 29.2, facing: 'west' }
];

/** The research floor's corridor's breaker circuit (#263): its two cameras and its night lights. */
export const CORRIDOR_CIRCUIT = 'corridor';

/** The lab itself, inside the research floor: the room Danilo wakes in. */
export const LAB_AREA: Area = { x0: 0, z0: 0, x1: 27, z1: 21 };

export const LAB_ROOM: RealWorldRoom = {
  walls: LAB_WALLS,
  furniture: [
    // The ward: four pods against the north wall. Danilo's is the smashed one.
    { kind: 'sleeperPod', x: 5.5, z: 5, facing: 'south' },
    { kind: 'sleeperPod', x: 9.5, z: 5, facing: 'south' },
    { kind: 'myPod', x: 13.5, z: 5, facing: 'south' },
    { kind: 'sleeperPod', x: 17.5, z: 5, facing: 'south' },
    { kind: 'lifeSupport', x: 22.4, z: 3.6, facing: 'south' },
    // The watch desk, under the monitors, the researcher's chair turned to them.
    { kind: 'desk', x: 3.65, z: 12, facing: 'east' },
    { kind: 'chair', x: 5.4, z: 11.4, facing: 'west' },
    { kind: 'bin', x: 3.8, z: 15.4, facing: 'east' },
    // The procedure bay.
    { kind: 'table', x: 15, z: 12.4, facing: 'south' },
    { kind: 'cart', x: 15.4, z: 14, facing: 'north' },
    { kind: 'jarShelf', x: 23.6, z: 9, facing: 'west' },
    { kind: 'jarShelf', x: 23.6, z: 11.5, facing: 'west' },
    // The way out: deliveries by the door, and a stack screening the vent.
    { kind: 'crates', x: 6.8, z: 17.2, facing: 'south' },
    { kind: 'crates', x: 20.6, z: 17.2, facing: 'west' },
    // The goods-in bay (#232, #257): what comes up the lift waits here. The pad a drone parks on for the lift,
    // the call panel by the lift's doors (going down, anyone can press it), the signed-for clipboard hung by
    // them; on the east wall the rota and the ward list (four subjects, one line just flagged), the
    // maintenance notice pinned beside it (the corridor cameras on night mode, their breaker in the chase), the
    // shelving: pod fluid and folded coats. Under the ward list, out of the way in from the lift, the lift
    // drone's upstairs charger, where it waits between jobs.
    { kind: 'dronePad', x: 46.5, z: 13.8, facing: 'south' },
    { kind: 'callPanel', x: 45.03, z: 13, facing: 'east' },
    { kind: 'clipboard', x: 45.02, z: 15.6, facing: 'east' },
    { kind: 'wardList', x: 50.97, z: 13.6, facing: 'west' },
    { kind: 'maintenanceNotice', x: 50.97, z: 15.3, facing: 'west' },
    { kind: 'droneCharger', x: 50.45, z: 13.2, facing: 'west' },
    { kind: 'goodsShelf', x: 50.6, z: 19.6, facing: 'west' },
    // The service chase's walk-in end (#263): the corridor's breaker on the north wall, in view from its door;
    // spare cable at the far end.
    { kind: 'corridorBreaker', x: 37.5, z: 15.1, facing: 'south' },
    { kind: 'cableSpools', x: 34.2, z: 16.4, facing: 'east' },
    // The gowning room: nobody goes in to the subjects in what they wore at breakfast. Clean coats, a sink,
    // a bin for used coats.
    { kind: 'coatRack', x: 3.4, z: 22.5, facing: 'east' },
    { kind: 'sinkMirror', x: 7.5, z: 21.35, facing: 'south' },
    { kind: 'hamper', x: 7.5, z: 23.6, facing: 'north' },
    // The corridor: a bench at the viewing window, where the researchers stop to look in.
    { kind: 'visitorBench', x: 18, z: 23.4, facing: 'north' },
    ...RESEARCH_ROOMS
  ],
  // Facing the procedure bay and the watch desk; the pods (and the others) behind.
  wake: { x: 13.5, z: 7.7, yaw: Math.PI - 0.4 },
  vent: LAB_VENT,
  // The lab as built: a strip over every other cell, one flickering over the table.
  gridLit: LAB_AREA,
  liftCar: { x0: 42, z0: 6, x1: 48, z1: 9 },
  strips: [
    // Night: the lift's car, always lit; the landing's light, the only one on; the corridor's night lights,
    // one at each door its cameras keep (#234): the gowning room's, the way in to the subjects, and the
    // office's. Between them the corridor is dark. The gowning room's light is on a sensor, and stays off.
    { x: 45, z: 7.5 },
    { x: 49.5, z: 16.5 },
    { x: 16.5, z: 22.5, circuit: CORRIDOR_CIRCUIT },
    { x: 52.5, z: 22.5, circuit: CORRIDOR_CIRCUIT },
    // The service chase's work light, over its breaker (#263): on its own circuit, not the corridor's.
    { x: 36, z: 16.5 }
  ],
  finishes: [
    { area: { x0: 42, z0: 6, x1: 48, z1: 9 }, finish: 'service' },
    { area: { x0: 45, z0: 12, x1: 51, z1: 21 }, finish: 'service' },
    { area: { x0: 33, z0: 15, x1: 39, z1: 18 }, finish: 'service' },
    { area: { x0: 3, z0: 21, x1: 12, z1: 24 }, finish: 'tiles' },
    { area: { x0: 3, z0: 27, x1: 24, z1: 36 }, finish: 'panelling' },
    { area: { x0: 27, z0: 27, x1: 39, z1: 36 }, finish: 'service' },
    { area: { x0: 42, z0: 27, x1: 54, z1: 36 }, finish: 'panelling' }
  ]
};

export function cellAt(map: RealWorldMap, x: number, z: number): string {
  return map[Math.floor(z / REAL_WORLD_CELL)]?.[Math.floor(x / REAL_WORLD_CELL)] ?? '#';
}

const SOLID_CELLS = new Set(['#', 'V', 'D', 'M', 'A', 'L', 'F', 'W', 'E', ' ']);

/**
 * Interior glass (#210): it stops feet, thrown things and shots, not sight.
 * A `G` cell is a thin pane down its middle (#253), along the line of the wall
 * it's set in; the rest of the cell either side is floor, so each room comes
 * right up to the glass.
 */
export const GLASS = 'G';

/**
 * How far either side of a glass cell's centre line its pane stands, frame
 * included: thicker than the steps a look, a sound or a route is checked at
 * (a quarter metre at most), so none of them slips past it.
 */
export const PANE_HALF = 0.15;

/** A cell's character, by its column and row; off the plan counts as wall. */
const charAt = (map: RealWorldMap, col: number, row: number) => map[row]?.[col] ?? '#';

/** Floor of some kind: not a wall, not glass. */
const isOpenChar = (char: string) => char !== GLASS && !SOLID_CELLS.has(char);

/**
 * Whether the glass cell at (col, row) looks north and south, a room either
 * side along z (its pane runs east–west), or (false) east and west. The pane
 * runs along the wall it's set in: the open floor is on its two faces.
 * `glassAxisIsClear` says whether a plan leaves any doubt.
 */
export function paneFacesZ(map: RealWorldMap, col: number, row: number): boolean {
  return isOpenChar(charAt(map, col, row - 1)) || isOpenChar(charAt(map, col, row + 1));
}

/** Whether the glass cell at (col, row) has open floor on one axis only: no doubt which way its pane runs. */
export function glassAxisIsClear(map: RealWorldMap, col: number, row: number): boolean {
  const alongX = isOpenChar(charAt(map, col - 1, row)) || isOpenChar(charAt(map, col + 1, row));
  return paneFacesZ(map, col, row) !== alongX;
}

/** Whether (x, z), in a glass cell, is in its pane: within `PANE_HALF` of the cell's centre line. */
function inPane(map: RealWorldMap, x: number, z: number): boolean {
  const col = Math.floor(x / REAL_WORLD_CELL);
  const row = Math.floor(z / REAL_WORLD_CELL);
  const across = paneFacesZ(map, col, row) ? z - (row + 0.5) * REAL_WORLD_CELL : x - (col + 0.5) * REAL_WORLD_CELL;
  return Math.abs(across) < PANE_HALF;
}

/** Whether (x, z) is in interior glass, its pane: solid, but a look goes straight through. */
export const seesThrough = (map: RealWorldMap, x: number, z: number) =>
  cellAt(map, x, z) === GLASS && inPane(map, x, z);

/**
 * Off the map counts as wall, so nothing walks out of the world. A service
 * door (`S`) is solid until `doorsOpen`. In a glass cell only its pane is
 * (its middle always is); either side of it is floor.
 */
export function isSolidAt(map: RealWorldMap, x: number, z: number, doorsOpen = false): boolean {
  const cell = cellAt(map, x, z);
  if (cell === GLASS) return inPane(map, x, z);
  return cell === 'S' ? !doorsOpen : SOLID_CELLS.has(cell);
}

/** The armoury's door (#212): locked until the release button on the security desk opens it. */
export const ARMOURY_DOOR = 'A';

const unlockedRooms = new WeakMap<RealWorldRoom, Map<string, RealWorldRoom>>();
/**
 * `room` with the locked doors of each kind in `doors` open: by default the
 * ones (`L`) a terminal opens; the armoury's (`A`) once its release is
 * pressed. Doorways now, for walking, looking and hearing alike. The same
 * room every time, so what's worked out per room is worked out once.
 */
export function unlocked(room: RealWorldRoom, doors = 'L'): RealWorldRoom {
  let byDoors = unlockedRooms.get(room);
  if (!byDoors) unlockedRooms.set(room, (byDoors = new Map()));
  let open = byDoors.get(doors);
  if (!open) {
    const walls = room.walls.map((row) => [...doors].reduce((each, door) => each.replaceAll(door, '.'), row));
    byDoors.set(doors, (open = { ...room, walls }));
  }
  return open;
}

const circuitRooms = new WeakMap<RealWorldRoom, Map<string, RealWorldRoom>>();
/**
 * `room` with breaker circuit `circuit` cut (#263): its strips off, for
 * anyone looking (`lightAt`), not only as drawn. The same object each time.
 */
export function circuitOff(room: RealWorldRoom, circuit: string): RealWorldRoom {
  if (room.circuitsOff?.includes(circuit)) return room;
  let byCircuit = circuitRooms.get(room);
  if (!byCircuit) circuitRooms.set(room, (byCircuit = new Map()));
  let cut = byCircuit.get(circuit);
  if (!cut) byCircuit.set(circuit, (cut = { ...room, circuitsOff: [...(room.circuitsOff ?? []), circuit] }));
  return cut;
}

const stripsOnByRoom = new WeakMap<RealWorldRoom, readonly Strip[]>();
/** The room's strips that are on: one that waits on a door is off while that door is still shut. */
export function stripsOn(room: RealWorldRoom): readonly Strip[] {
  let on = stripsOnByRoom.get(room);
  if (!on) {
    const shut = (door: string) => room.walls.some((row) => row.includes(door));
    const cut = (circuit: string | undefined) => !!circuit && !!room.circuitsOff?.includes(circuit);
    on = (room.strips ?? []).filter(({ whileOpen, circuit }) => (!whileOpen || !shut(whileOpen)) && !cut(circuit));
    stripsOnByRoom.set(room, on);
  }
  return on;
}

export interface CellCenter {
  x: number;
  z: number;
}

/** Every cell holding `char`, as world positions of the cell centres. */
export function findCells(map: RealWorldMap, char: string): CellCenter[] {
  const found: CellCenter[] = [];
  map.forEach((row, z) => {
    [...row].forEach((cell, x) => {
      if (cell === char) found.push({ x: (x + 0.5) * REAL_WORLD_CELL, z: (z + 0.5) * REAL_WORLD_CELL });
    });
  });
  return found;
}

/**
 * A sliding door across the middle of a `P` cell, opening for whoever comes
 * this close: nobody waits at it, and nobody walks into it. Shut, it hides
 * one room from the other.
 */
const AUTO_DOOR_REACH = 2.2;

/** A `P` cell's door: its middle, and whether the way through runs along z (or along x). */
export interface AutoDoor extends CellCenter {
  alongZ: boolean;
}

const autoDoorsByMap = new WeakMap<RealWorldMap, AutoDoor[]>();
/** Every `P` cell's door, worked out once per map. */
export function autoDoorsOf(map: RealWorldMap): AutoDoor[] {
  let doors = autoDoorsByMap.get(map);
  if (!doors) {
    doors = findCells(map, 'P').map((cell) => ({
      ...cell,
      alongZ: !isSolidAt(map, cell.x, cell.z - REAL_WORLD_CELL) || !isSolidAt(map, cell.x, cell.z + REAL_WORLD_CELL)
    }));
    autoDoorsByMap.set(map, doors);
  }
  return doors;
}

/** Open while anyone in `near` is within reach of it. */
export const autoDoorOpen = (door: AutoDoor, near: readonly CellCenter[]) =>
  near.some((someone) => Math.hypot(someone.x - door.x, someone.z - door.z) <= AUTO_DOOR_REACH);

/** Whether (x, z) is in the door itself (as it stands shut), across its cell. */
export function inAutoDoor(door: AutoDoor, x: number, z: number) {
  const across = door.alongZ ? z - door.z : x - door.x;
  const side = door.alongZ ? x - door.x : z - door.z;
  return Math.abs(across) < 0.15 && Math.abs(side) < REAL_WORLD_CELL / 2;
}

/** A footprint in the world: a circle, or a box spanning `halfX` and `halfZ` either side of its middle. */
export type Footprint = CellCenter & { top: number } & ({ radius: number } | { halfX: number; halfZ: number });

export function footprintOf({ kind, x, z, facing }: Furniture): Footprint {
  const shape = SHAPE[kind];
  if ('radius' in shape) return { x, z, radius: shape.radius, top: shape.top };
  const sideways = facing === 'east' || facing === 'west';
  const halfX = (sideways ? shape.depth : shape.width) / 2;
  const halfZ = (sideways ? shape.width : shape.depth) / 2;
  return { x, z, halfX, halfZ, top: shape.top };
}

/** The point of `footprint` nearest to (x, z); (x, z) itself when inside. */
export function nearestPoint(footprint: Footprint, x: number, z: number): CellCenter {
  if ('radius' in footprint) {
    const distance = Math.hypot(x - footprint.x, z - footprint.z);
    if (distance <= footprint.radius) return { x, z };
    const scale = footprint.radius / distance;
    return { x: footprint.x + (x - footprint.x) * scale, z: footprint.z + (z - footprint.z) * scale };
  }
  return {
    x: Math.max(footprint.x - footprint.halfX, Math.min(footprint.x + footprint.halfX, x)),
    z: Math.max(footprint.z - footprint.halfZ, Math.min(footprint.z + footprint.halfZ, z))
  };
}

/** How far (x, z) is from the edge of `footprint`; 0 inside it. */
export function distanceTo(footprint: Footprint, x: number, z: number): number {
  const nearest = nearestPoint(footprint, x, z);
  return Math.hypot(x - nearest.x, z - nearest.z);
}

const footprintsByRoom = new WeakMap<RealWorldRoom, Footprint[]>();
/** Every piece of furniture's footprint, worked out once per room. */
export function footprintsOf(room: RealWorldRoom): Footprint[] {
  let footprints = footprintsByRoom.get(room);
  if (!footprints) {
    footprints = room.furniture.map(footprintOf);
    footprintsByRoom.set(room, footprints);
  }
  return footprints;
}

/** The first piece of `kind` in the room. */
export function furnitureOf(room: RealWorldRoom, kind: FurnitureKind): Furniture | undefined {
  return room.furniture.find((piece) => piece.kind === kind);
}
