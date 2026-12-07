import type { EscapePlan } from './escape';
import { ARMOURY_DOOR, LAB_VENT, type Area, type RealWorldRoom } from './labRoom';
import { yawTowards } from './patrol';

/** How far below the duct floor the ship deck is. */
export const SHIP_DECK_DROP = 3.6;

const NORTH = 0;
const WEST = Math.PI / 2;
const SOUTH = Math.PI;
const EAST = -Math.PI / 2;
/** From the officer's post at the desk, the way to the corridor door. */
const CORRIDOR_DOOR = Math.atan2(2.5, 5.1);
/** From the officer's post at the desk, the armoury's door (#212): its camera's out, so it watches the door itself. */
/** The officer's post at the security desk. */
const DESK_POST = { x: 16, z: 39.6 };
/** The middle of the armoury's door, from the security post. */
const ARMOURY_DOOR_AT = { x: 19.5, z: 37.5 };
const TO_ARMOURY = yawTowards(DESK_POST.x, DESK_POST.z, ARMOURY_DOOR_AT.x, ARMOURY_DOOR_AT.z);

/**
 * The ship deck under the lab (#145), where Danilo drops in through the vent.
 * Laid out like a working deck, rooms off a corridor:
 * - **the storeroom** (east): a cramped cleaners' closet, racks down the
 *   back, two cleaning drones asleep on their docks. Danilo lands here under
 *   the hatch. Its service door (`S`) onto the corridor opens for the drones.
 * - **the corridor** (middle, north–south): the one Danilo looked down into
 *   through the bolted grate, lit in pools by its strips. The researcher's
 *   round runs along it.
 * - **the lift lobby** (#211, off the corridor between the storeroom and the
 *   break room): the freight lift's doors (`D`, shut for now) in its east
 *   wall, a drone pad, a crew call panel.
 * - **the washroom** (#211, off the nook at the corridor's south end, through
 *   a sliding door): a sink and mirror, a hand dryer, two stalls, a wet-floor
 *   sign. The nook stays dark, and stays a checkpoint.
 * - **the break room** (north): a mess table, a galley to wash up in, a
 *   drinks machine the researcher stops at, the crew's lockers.
 * - **the laundry** (west, alongside the corridor), through a sliding door
 *   (`P`) off the break room that keeps the damp out of the food: laid out the way it's
 *   used, north to south: washers and a folding table under the one light,
 *   sheets drying across the middle (a dark zig-zag nobody sees through),
 *   racks of clean uniforms at the far end, and another sliding door out
 *   into the security post. The long way round.
 * - **the security post** (south): where both ways meet. An officer watches
 *   the room from the desk. A sliding door in its far corner, by the lockers,
 *   leads on.
 * - **the armoury** (#212, off the post's north-east corner): behind a locked
 *   sliding door (`A`) that the release button on the officer's desk opens.
 *   The officers' spare uniforms, the one stun blaster on its charging pegs at
 *   the back, the rest of the ship's blasters in a sealed crate, uncharged. Its
 *   light is on only while the door's open. Its camera, on the post's west
 *   wall, is out of order (a work order on the desk to fix it tomorrow), so
 *   the officer watches the door itself.
 * - **the spine** (the camera corridor, #188 and #211, further south): east
 *   from the post to the control-room antechamber's sliding door, the ship's
 *   main way forward. A deck directory where it starts, an emergency locker
 *   halfway, a terminal (the service-access console) in the dark at its west
 *   end. Two cameras guard what matters to the crew: the west one the service
 *   passage's door, the east one the crew quarters.
 * - **the crew quarters** (#211, off the spine's north side): a landing, two
 *   shut cabin doors (the off-shift crew asleep), a boot bench, a hamper, and
 *   the captain's door at the end nearest the bridge.
 * - **the service passage** (#211, alongside the spine): behind a locked door
 *   (`L`) that only the terminal opens, coming back out by a sliding door
 *   next to the antechamber's. Pipes, a breaker panel left open mid-repair,
 *   the drones' charger and their flap in from the spine. No strips.
 * - **the antechamber** (#189, east): two officers, one at a desk watching
 *   the way in, one pacing between the control room's door and the terminal
 *   in the dark corner by the way in, which can fake a hull breach.
 * - **the control room** (#189, further east): the pilot in the pilot seat
 *   before a long window of stars (`W`), a navigator at the consoles behind,
 *   and four escape pods' hatches (`E`) along the north wall.
 *
 * Plan in local coordinates (same symbols and cell size as the lab), placed in
 * the world by `offset`.
 */
export const SHIP_DECK: RealWorldRoom = {
  walls: [
    '######## ', //
    '#......# ',
    '#......# ',
    '#P##.### ',
    '#..#..D  ',
    '#..#.####',
    '#..#.#..#',
    '#..#.S..#',
    '#..#.#..#',
    '#..#.#####',
    '#..#..P..#',
    '#P##.#####',
    '#.....A.#       ##EEEE##',
    '#.....#.#  ######......#',
    '#P######DD##....#......W',
    '#.#####...D#....#......W',
    '#..........P....P......W',
    '##L######P##....#......W',
    ' #........##....#......W',
    ' ################......#',
    '                ########'
  ],
  furniture: [
    // The storeroom. Racks down the back wall: spare light tubes and bulbs, then supplies.
    { kind: 'lampShelf', x: 23.6, z: 19.5, facing: 'west' },
    { kind: 'supplyShelf', x: 23.6, z: 22.6, facing: 'west' },
    { kind: 'supplyShelf', x: 23.6, z: 25.6, facing: 'west' },
    // North wall: the mop and bucket by the door, drums of cleaning fluid.
    { kind: 'mopBucket', x: 18.7, z: 18.8, facing: 'east' },
    { kind: 'drums', x: 20.7, z: 18.5, facing: 'south' },
    // South wall: the cleaning drones' docks, a delivery not yet put away.
    { kind: 'cleanerBot', x: 18.8, z: 26.2, facing: 'north' },
    { kind: 'cleanerBot', x: 20.4, z: 26.3, facing: 'north' },
    { kind: 'crates', x: 22.0, z: 26.3, facing: 'north' },
    // Left out in the middle, half in the way: someone's round isn't finished.
    { kind: 'janitorCart', x: 21.6, z: 24.5, facing: 'west' },
    // The break room.
    { kind: 'messTable', x: 8.5, z: 5.8, facing: 'south' },
    // Where they wash up: a sink, cupboards for the crockery, plates drying.
    { kind: 'galley', x: 4.75, z: 3.36, facing: 'south' },
    { kind: 'vending', x: 16.5, z: 3.6, facing: 'south' },
    { kind: 'lockers', x: 20.6, z: 6, facing: 'west' },
    { kind: 'noticeBoard', x: 12, z: 3.05, facing: 'south' },
    // The laundry, north to south as it's used: wash, dry, put away. The washers and a dryer
    // stack down the west wall, a folding table opposite under the one light.
    { kind: 'washer', x: 3.9, z: 14, facing: 'east' },
    { kind: 'washer', x: 3.9, z: 15.2, facing: 'east' },
    { kind: 'washer', x: 3.9, z: 16.4, facing: 'east' },
    { kind: 'dryerStack', x: 3.9, z: 17.7, facing: 'east' },
    { kind: 'foldingTable', x: 8.15, z: 14.6, facing: 'west' },
    { kind: 'hamper', x: 8.2, z: 17.2, facing: 'west' },
    { kind: 'noticeBoard', x: 8.95, z: 12.95, facing: 'west' },
    // Sheets hung to dry across the middle, one from each wall: a dark zig-zag nobody sees through.
    { kind: 'linenLine', x: 4.85, z: 20.2, facing: 'south' },
    { kind: 'linenLine', x: 7.15, z: 24.2, facing: 'north' },
    // Put away: clean coats and uniforms on racks, linen on a shelf, a full hamper waiting.
    { kind: 'coatRack', x: 8.6, z: 28.2, facing: 'west' },
    { kind: 'supplyShelf', x: 3.4, z: 28.6, facing: 'east' },
    { kind: 'hamper', x: 7.9, z: 31.8, facing: 'west' },
    // The security post: the officer's desk and its camera screens, lockers, a delivery.
    { kind: 'securityDesk', x: 16.5, z: 41.3, facing: 'north' },
    { kind: 'lockers', x: 3.4, z: 39, facing: 'east' },
    { kind: 'crates', x: 7.4, z: 37, facing: 'south' },
    { kind: 'noticeBoard', x: 10.5, z: 36.05, facing: 'south' },
    // The antechamber: the officer's desk by the south wall, facing the way in; lockers across from it.
    { kind: 'securityDesk', x: 44.5, z: 56.3, facing: 'north' },
    { kind: 'lockers', x: 44, z: 42.4, facing: 'south' },
    // The control room: the pilot seat before the helm and its window; the navigator's consoles behind.
    { kind: 'pilotSeat', x: 64.6, z: 49.5, facing: 'east' },
    { kind: 'helm', x: 67.9, z: 49.5, facing: 'west' },
    { kind: 'navConsole', x: 56.5, z: 59.5, facing: 'north' },
    { kind: 'navConsole', x: 61.5, z: 59.5, facing: 'north' },
    // The armoury (#212): the spare uniforms on a rail by the door, the one blaster on its charging
    // pegs at the back, the rest in a sealed crate, uncharged.
    { kind: 'uniformRack', x: 23.6, z: 37.5, facing: 'west' },
    { kind: 'chargingPegs', x: 22.5, z: 41.8, facing: 'north' },
    { kind: 'blasterCrate', x: 21.65, z: 40, facing: 'east' },
    // The lift lobby (#211), off the corridor between the storeroom and the break room: the freight
    // lift's doors in its east wall (shut: riding it is #208), the pad a drone parks on for the lift.
    { kind: 'dronePad', x: 16.5, z: 13.7, facing: 'east' },
    { kind: 'callPanel', x: 15.4, z: 12.03, facing: 'south' },
    // The washroom, a step from the security post (the officer can't leave the desk for long):
    // a sink and mirror, a hand dryer, two stalls, the cleaners' wet-floor sign still out.
    { kind: 'sinkMirror', x: 22.6, z: 30.35, facing: 'south' },
    { kind: 'handDryer', x: 24.3, z: 30.15, facing: 'south' },
    { kind: 'stall', x: 26.3, z: 30.75, facing: 'west' },
    { kind: 'stall', x: 26.3, z: 32.25, facing: 'west' },
    { kind: 'wetFloorSign', x: 23.4, z: 32.3, facing: 'west' },
    // The spine (the camera corridor): a deck directory where it starts, an emergency locker halfway.
    { kind: 'deckDirectory', x: 3.1, z: 46.5, facing: 'east' },
    { kind: 'emergencyLocker', x: 18, z: 50.75, facing: 'north' },
    // The crew quarters' landing: a bench to pull boots on, laundry put out for the cleaners.
    { kind: 'bootBench', x: 21.4, z: 46.5, facing: 'east' },
    { kind: 'hamper', x: 28.6, z: 45.6, facing: 'south' },
    // The service passage: the drones' flap in from the spine and their charger by it,
    // a pipe run the whole way along, a breaker panel left open mid-repair with its ladder and toolbox.
    { kind: 'droneFlap', x: 10.5, z: 50.9, facing: 'north' },
    { kind: 'droneCharger', x: 10.5, z: 54.7, facing: 'south' },
    { kind: 'pipeRun', x: 18, z: 56.8, facing: 'north' },
    { kind: 'breakerPanel', x: 17.5, z: 54.1, facing: 'south' },
    { kind: 'ladderToolbox', x: 19.6, z: 54.6, facing: 'south' },
    // Spare cable on spools, against the pipes at the far end: out of the way in from the passage door.
    { kind: 'cableSpools', x: 26, z: 56.1, facing: 'north' }
  ],
  // Landing under the hatch. Dropping in keeps the way Danilo was crawling; the yaw is for starting here.
  wake: { x: 20.75, z: 22.5, yaw: WEST },
  offset: { x: 22, y: LAB_VENT.floor - SHIP_DECK_DROP, z: -7.5 },
  hatch: { x: 20.75, z: 22.5 },
  // Over the corridor, under the bolted grate Danilo looked down through.
  skylights: [{ x: 13.25, z: 19.5 }],
  // Each room done up as its own place.
  finishes: [
    { area: { x0: 3, z0: 3, x1: 24, z1: 9 }, finish: 'panelling' },
    { area: { x0: 3, z0: 9, x1: 9, z1: 33 }, finish: 'tiles' },
    { area: { x0: 18, z0: 18, x1: 24, z1: 27 }, finish: 'service' },
    { area: { x0: 21, z0: 30, x1: 27, z1: 33 }, finish: 'tiles' },
    { area: { x0: 3, z0: 33, x1: 18, z1: 42 }, finish: 'security' },
    { area: { x0: 21, z0: 36, x1: 24, z1: 42 }, finish: 'security' },
    { area: { x0: 36, z0: 42, x1: 48, z1: 57 }, finish: 'security' },
    { area: { x0: 51, z0: 39, x1: 69, z1: 60 }, finish: 'bridge' }
  ],
  strips: [
    // The break room: over the galley's sink (and the PA panel by it), over the table, by the drinks machine.
    { x: 4.5, z: 4.5 },
    { x: 7.5, z: 5.5 },
    { x: 16.5, z: 7.5 },
    // The corridor, in pools: one just past the grate, so whoever stops under it stands in the light.
    { x: 13.5, z: 14.4 },
    { x: 13.5, z: 20.6 },
    { x: 13.5, z: 26.7 },
    { x: 13.5, z: 32.4 },
    // One at the back of the storeroom: the door side stays dark.
    { x: 22.5, z: 25.5 },
    // The laundry: over the folding table; the drying lines and the racks are dark.
    { x: 7, z: 14.6 },
    // The security post: inside the corridor door (whoever comes in that way is lit).
    { x: 13.5, z: 37.6 },
    // The armoury, as store rooms are: on only while its door is open.
    { x: 22.5, z: 39, whileOpen: ARMOURY_DOOR },
    // The spine (the camera corridor): two pools along it; the way in, the terminal and the far end are dark.
    { x: 13.5, z: 49.5 },
    { x: 22.5, z: 49.5 },
    // What the cameras watch (#211): the service passage's door, and the crew quarters' landing. The
    // spine's west end, where you come in from the post, stays dark.
    { x: 7.5, z: 50 },
    { x: 25.5, z: 46.5 },
    // The antechamber: over its middle; the way in, the terminal's corner and the far corners are dark.
    { x: 42, z: 49.5 },
    // The control room: over the pod hatches, and over the pilot seat.
    { x: 60, z: 42 },
    { x: 63.5, z: 49.5 }
  ]
};

/** The antechamber and the control room past it (#189): drawn as a room of their own. */
export const BRIDGE_AREA: Area = { x0: 36, z0: 36, x1: 72, z1: 63 };

/** The pilot seat in the control room, facing the window. */
const PILOT_SEAT = { x: 64.6, z: 49.5, look: EAST } as const;
/** From the antechamber's desk, the way in. */
const WAY_IN = Math.atan2(44.5 - 34.5, 54.9 - 49.5);

/** In the security post, in front of the armoury's door (#212). */
export const ARMOURY_FRONT = { x: 17.4, z: 37.5 } as const;

/**
 * The armoury's camera (#212), out of order: high on the post's west wall,
 * aimed across the room at the armoury's door. Drawn only: it sees nothing
 * until it's fixed (a work order on the desk says tomorrow).
 */
export const ARMOURY_CAMERA = {
  lens: { x: 3.3, y: 2.6, z: 36.6 },
  look: yawTowards(3.3, 36.6, ARMOURY_DOOR_AT.x, ARMOURY_DOOR_AT.z)
} as const;

/**
 * Who's on the deck, where you start again when caught, the drones, and where
 * this stretch ends: the run from the storeroom to the armoury, and on to the pilot seat.
 */
export const DECK_ESCAPE: EscapePlan = {
  room: SHIP_DECK,
  guards: [
    {
      // The researcher Danilo saw from the vent: a drink from the machine, sipped at the end of the
      // table looking down the room (at the galley and its PA panel), down the corridor, a sniff
      // under the grate, a look towards security, and back.
      kind: 'researcher',
      route: {
        mode: 'pingPong',
        speed: 1.1,
        turnSpeed: 2.2,
        posts: [
          { x: 16.2, z: 5.3, wait: 4, look: NORTH },
          { x: 11.4, z: 4.5, wait: 3, look: WEST },
          { x: 13.5, z: 10.5 },
          { x: 13.75, z: 19.9, wait: 3 },
          { x: 13.5, z: 31, wait: 3.5, look: SOUTH }
        ]
      }
    },
    {
      // The officer at the security desk: watches the corridor door, the armoury's door (its camera's out),
      // the room, then the camera screens.
      kind: 'officer',
      route: {
        mode: 'pingPong',
        speed: 1,
        turnSpeed: 1.2,
        posts: [
          { ...DESK_POST, wait: 4, look: CORRIDOR_DOOR },
          { ...DESK_POST, wait: 3, look: TO_ARMOURY },
          { ...DESK_POST, wait: 3.5, look: WEST },
          { ...DESK_POST, wait: 6, look: SOUTH }
        ]
      }
    },
    {
      // The antechamber's desk officer: watches the way in, then the room.
      kind: 'officer',
      route: {
        mode: 'pingPong',
        speed: 1,
        turnSpeed: 1.2,
        posts: [
          { x: 44.5, z: 54.9, wait: 5, look: WAY_IN },
          { x: 44.5, z: 54.9, wait: 4, look: NORTH }
        ]
      }
    },
    {
      // The other: stands at the control room's door, then walks over to check on the terminal.
      kind: 'officer',
      route: {
        mode: 'pingPong',
        speed: 1,
        turnSpeed: 1.6,
        posts: [
          { x: 46.6, z: 51.5, wait: 6, look: WEST },
          { x: 40, z: 45.2, wait: 3, look: WEST }
        ]
      }
    },
    {
      // The pilot, in the pilot seat, eyes on the window.
      kind: 'officer',
      route: { mode: 'pingPong', speed: 1, turnSpeed: 1, posts: [{ ...PILOT_SEAT, wait: 1 }] }
    },
    {
      // The navigator: at its consoles, then over to the pilot's shoulder.
      kind: 'researcher',
      route: {
        mode: 'pingPong',
        speed: 1,
        turnSpeed: 2,
        posts: [
          { x: 59, z: 58, wait: 5, look: SOUTH },
          { x: 62.2, z: 51.6, wait: 3, look: EAST }
        ]
      }
    }
  ],
  checkpoints: [
    { id: 'storeroom', rank: 0, area: { x0: 18, z0: 18, x1: 24, z1: 27 }, spawn: { x: 20.75, z: 22.5 } },
    { id: 'laundry', rank: 1, area: { x0: 3, z0: 12, x1: 9, z1: 33 }, spawn: { x: 6, z: 18.8 } },
    { id: 'nook', rank: 1, area: { x0: 15, z0: 30, x1: 18, z1: 33 }, spawn: { x: 16.6, z: 31.5 } },
    // Taking the blaster: inside the armoury, in the corner by its door, at the dim edge of its light.
    { id: 'armoury', rank: 2, spawn: { x: 21.6, z: 36.65 } },
    // Into the camera corridor, through the sliding door in the post's corner: in the dark, out of the cameras' sight.
    { id: 'corridor', rank: 3, area: { x0: 3, z0: 45, x1: 6, z1: 51 }, spawn: { x: 4.5, z: 47 } },
    // Into the antechamber: in the dark corner just inside, out of the desk's look.
    { id: 'antechamber', rank: 4, area: { x0: 36, z0: 42, x1: 48, z1: 57 }, spawn: { x: 37.4, z: 55.6 } }
  ],
  drones: {
    // At the docks (the storeroom's `cleanerBot`s), facing out.
    docks: [
      { x: 18.8, z: 26.2 },
      { x: 20.4, z: 26.3 }
    ],
    // The service door's inside face, and the corridor in front of it.
    door: { x: 18, z: 22.5 },
    corridor: { x: 13.5, z: 22.5 },
    // Out on its round: up and down the corridor, a pause at each end.
    beat: {
      mode: 'pingPong',
      speed: 0.9,
      turnSpeed: 2,
      posts: [
        { x: 13.5, z: 22.5 },
        { x: 13.5, z: 30.5, wait: 2 },
        { x: 13.5, z: 22.5 },
        { x: 13.5, z: 11, wait: 2 }
      ]
    }
  },
  cage: {
    front: ARMOURY_FRONT,
    // On the desk top in front of the officer's chair, by the keyboard.
    button: { x: 16, y: 0.99, z: 41 },
    // On its charging pegs on the armoury's back wall.
    blaster: { x: 22.5, y: 1.35, z: 41.7 },
    checkpoint: 'armoury'
  },
  breakTime: {
    // On the wall by the galley sink, under the wall cupboards: its face, just proud of the wall.
    panel: { x: 3.6, y: 1.4, z: 3.08 },
    seconds: 35,
    spots: [
      // The researcher: a drink from the machine.
      { x: 16.2, z: 5.3, look: NORTH },
      // The officer: at the end of the mess table, looking down the room.
      { x: 11.2, z: 7.2, look: WEST }
    ]
  },
  hack: {
    terminals: [
      // In the dark at the corridor's west end, just in from the post: cameras, the service passage's door, the alarm.
      { id: 'corridor', face: { x: 3.08, y: 1.3, z: 49.5 }, choices: ['cameras', 'door', 'alarm'] },
      // In the antechamber's dark corner by the way in: the hull-breach alarm, and the alarm system.
      { id: 'antechamber', face: { x: 36.08, y: 1.3, z: 43.6 }, choices: ['breach', 'alarm'] }
    ],
    cameras: [
      // They guard what matters to the crew (#211): the west one, on the spine's north wall, the service
      // passage's door (the locked way into the ship's systems); the east one, on the south wall, the
      // sleeping crew, looking north across into the quarters' landing.
      { id: 'west', lens: { x: 10.5, y: 2.6, z: 48.4 }, look: Math.atan2(3, -4.1), sweep: 0.7, period: 10, start: 0 },
      { id: 'east', lens: { x: 25.5, y: 2.6, z: 50.6 }, look: NORTH, sweep: 0.9, period: 10, start: 5 }
    ]
  },
  alarm: {
    panels: [
      // In the security post, on the north wall by the corridor door: across the room from the officer's desk.
      { id: 'post', face: { x: 11.6, y: 1.4, z: 36.08 }, stand: { x: 11.6, z: 36.8 } },
      // In the break room, on the north wall past the drinks machine.
      { id: 'breakRoom', face: { x: 19.5, y: 1.4, z: 3.08 }, stand: { x: 19.5, z: 3.8 } },
      // In the control room, on the north wall by the door in.
      { id: 'bridge', face: { x: 52.5, y: 1.4, z: 39.08 }, stand: { x: 52.5, z: 39.8 } }
    ]
  },
  bridge: {
    seat: PILOT_SEAT,
    // Tipped out, it lies on the floor beside the seat.
    tipped: { x: 64.2, z: 51.4 },
    // In front of each pod's hatch in the north wall, facing it.
    pods: [55.5, 58.5, 61.5, 64.5].map((x) => ({ x, z: 40, look: NORTH })),
    // The antechamber's officers, the pilot, the navigator: the two from the door take the near pods.
    crew: [2, 3, 4, 5]
  }
};
