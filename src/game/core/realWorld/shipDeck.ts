import type { EscapePlan } from './escape';
import { ARMOURY_DOOR, LAB_ROOM, LAB_VENT, type Area, type RealWorldRoom } from './labRoom';
import { yawTowards } from './patrol';

/** How far below the duct floor the ship deck is. */
export const SHIP_DECK_DROP = 3.6;

const NORTH = 0;
const WEST = Math.PI / 2;
const SOUTH = Math.PI;
const EAST = -Math.PI / 2;
/**
 * The officer's post at the security desk (#272): behind it, its back to the post's south wall, facing the way
 * in from the corridor (just clear of the doorway's line, so it looks up the corridor through it).
 */
const DESK_POST = { x: 15.5, z: 41.3 };
/** From the officer's post at the desk, the way to the corridor door. */
const CORRIDOR_DOOR = yawTowards(DESK_POST.x, DESK_POST.z, 13.5, 34.5);
/** The middle of the armoury's door, from the security post. */
const ARMOURY_DOOR_AT = { x: 19.5, z: 37.5 };
const TO_ARMOURY = yawTowards(DESK_POST.x, DESK_POST.z, ARMOURY_DOOR_AT.x, ARMOURY_DOOR_AT.z);

/** The freight lift's car on the deck (#232): the same size as upstairs (`LAB_ROOM.liftCar`). */
const DECK_CAR = { x0: 21, z0: 12, x1: 27, z1: 15 };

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
 *   break room): the freight lift's doors (`F`) in its east wall, its car
 *   behind them (#232), a drone pad, a crew call panel (it wants a crew tag:
 *   going up, the lift opens for a drone's).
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
 *   from the post to the bridge checkpoint's bulkhead door, the ship's
 *   main way forward. A deck directory where it starts, an emergency locker
 *   halfway, a terminal (the service-access console) in the dark at its west
 *   end. Two cameras guard what matters to the crew: the west one the service
 *   passage's door, the east one the crew quarters.
 * - **the crew quarters** (#211, off the spine's north side): a landing, two
 *   shut cabin doors (the off-shift crew asleep), a boot bench, a hamper, and
 *   the captain's door at the end nearest the bridge.
 * - **the service passage** (#211, alongside the spine): behind a locked door
 *   (`L`) that only the terminal opens, coming back out by a sliding door
 *   next to the bulkhead door. Pipes, a breaker panel left open mid-repair,
 *   the drones' charger and their flap in from the spine. No strips.
 * - **the bridge checkpoint** (#213, east, 9 × 9 m; the antechamber of #189):
 *   in by the bulkhead door, past the sign-in desk to the bridge door. The
 *   desk guard dozes at the desk, late in a long shift, facing the way in;
 *   the runner makes the bridge's coffee, back to the room, and carries it
 *   through to the pilot. A weapon rack, a visitors' bench, a comms panel,
 *   and the damage-control panel (the terminal, which can fake a hull breach)
 *   in the dark by the bulkhead door. A door in its north-east corner opens
 *   onto the pod corridor.
 * - **the bridge** (#213, #214), further east: the ops room, its north wall
 *   glass (`G`) onto the pod corridor, the navigator's console against it,
 *   comms with a message waiting for the captain, the abandon-ship panel
 *   (#271: the same hull breach as the checkpoint's) on the wall facing the
 *   glass, and the captain's empty
 *   chair with its back to the cockpit bulkhead; the cockpit forward of it
 *   behind its own door, the pilot in the pilot seat before a window of stars
 *   (`W`), its back to the door.
 * - **the pod corridor** (#213, #214), along the north of all three: four
 *   escape pods' hatches (`E`), emergency suits, and the muster station's
 *   general alarm. Lit only by emergency floor lights along the glass, so the
 *   ops room makes out only whoever's up against it. The crew's way to the
 *   pods, and the side way round.
 *
 * Plan in local coordinates (same symbols and cell size as the lab), placed in
 * the world by `offset`.
 */
export const SHIP_DECK: RealWorldRoom = {
  walls: [
    '######## ', //
    '#......# ',
    '#......# ',
    '#P##.#####',
    '#..#..F..#',
    '#..#.#####',
    '#..#.#..#',
    '#..#.S..#',
    '#..#.#..#',
    '#..#.#####',
    '#..#..P..#',
    '#P##.#####',
    '#.....A.#     ##EEEE###',
    '#.....#.#    #........#',
    '#P######DD####P#GGG##P#',
    '#.#####...D#...#...#..W',
    '#..........P...P...P..W',
    '##L######P##...#...#..W',
    ' #........#############',
    ' ###########'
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
    // The security post: the officer's desk and its camera screens, lockers, a delivery. The desk (#272) stands
    // out from the south wall facing the way in, the officer behind it with its back to the wall; a clear way
    // past its east end to the armoury's door. On the wall behind the officer, what its shift runs on: the
    // doors board (every door on the deck the post answers for, and the lift's floor) and tonight's watch log.
    { kind: 'securityDesk', x: 15.5, z: 40.1, facing: 'south' },
    { kind: 'doorsBoard', x: 16.2, z: 41.95, facing: 'north' },
    { kind: 'lockers', x: 3.4, z: 39, facing: 'east' },
    { kind: 'crates', x: 7.4, z: 37, facing: 'south' },
    { kind: 'noticeBoard', x: 10.5, z: 36.05, facing: 'south' },
    // The bridge checkpoint (#213): the sign-in desk beside the bridge door, its guard behind it facing the
    // way in, the log on it; the guards' weapon rack and the coffee station on the north wall; a bench for
    // visitors waiting to be signed in; the comms panel to the bridge by the bridge door.
    { kind: 'securityDesk', x: 42.3, z: 52.4, facing: 'east' },
    { kind: 'signInLog', x: 41.95, z: 51.975, facing: 'west' },
    { kind: 'weaponRack', x: 38, z: 45.3, facing: 'south' },
    { kind: 'coffeeStation', x: 41.2, z: 45.4, facing: 'south' },
    { kind: 'visitorBench', x: 39.2, z: 53.6, facing: 'north' },
    { kind: 'commsPanel', x: 44.93, z: 53, facing: 'west' },
    // The bridge: the navigator's console on the ops room's north wall; in the cockpit, the pilot seat and
    // the helm at the window, the cockpit door behind.
    { kind: 'navConsole', x: 52.5, z: 45.7, facing: 'south' },
    // The ops room (#214): comms on the south wall, a message waiting for the captain; the captain's chair,
    // empty, against the cockpit bulkhead, its back to the wall and its eyes on the door in.
    { kind: 'commsConsole', x: 50.5, z: 53.5, facing: 'north' },
    { kind: 'captainsChair', x: 55.8, z: 52.3, facing: 'west' },
    // The pod corridor: emergency suits by the pods.
    { kind: 'emergencySuits', x: 44.5, z: 39.35, facing: 'south' },
    { kind: 'pilotSeat', x: 63.4, z: 49.5, facing: 'east' },
    { kind: 'helm', x: 65.3, z: 49.5, facing: 'west' },
    // The armoury (#212): the spare uniforms on a rail by the door, the one blaster on its charging
    // pegs at the back, the rest in a sealed crate, uncharged.
    { kind: 'uniformRack', x: 23.6, z: 37.5, facing: 'west' },
    { kind: 'chargingPegs', x: 22.5, z: 41.8, facing: 'north' },
    { kind: 'blasterCrate', x: 21.65, z: 40, facing: 'east' },
    // The lift lobby (#211), off the corridor between the storeroom and the break room: the freight
    // lift's doors in its east wall (#232), the pad a drone parks on for the lift to read its tag.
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
  // The freight lift's car (#232), behind its doors in the lobby's east wall.
  liftCar: DECK_CAR,
  // Over the corridor, under the bolted grate Danilo looked down through.
  skylights: [{ x: 13.25, z: 19.5 }],
  // Each room done up as its own place.
  finishes: [
    { area: { x0: 3, z0: 3, x1: 24, z1: 9 }, finish: 'panelling' },
    { area: { x0: 3, z0: 9, x1: 9, z1: 33 }, finish: 'tiles' },
    { area: { x0: 18, z0: 18, x1: 24, z1: 27 }, finish: 'service' },
    { area: DECK_CAR, finish: 'service' },
    { area: { x0: 21, z0: 30, x1: 27, z1: 33 }, finish: 'tiles' },
    { area: { x0: 3, z0: 33, x1: 18, z1: 42 }, finish: 'security' },
    { area: { x0: 21, z0: 36, x1: 24, z1: 42 }, finish: 'security' },
    { area: { x0: 36, z0: 45, x1: 45, z1: 54 }, finish: 'security' },
    { area: { x0: 48, z0: 45, x1: 57, z1: 54 }, finish: 'bridge' },
    { area: { x0: 60, z0: 45, x1: 66, z1: 54 }, finish: 'bridge' }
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
    // The freight lift's car, always lit (#232).
    { x: 24, z: 13.5 },
    // One at the back of the storeroom: the door side stays dark.
    { x: 22.5, z: 25.5 },
    // The laundry: over the folding table; the drying lines and the racks are dark.
    { x: 7, z: 14.6 },
    // The security post: inside the corridor door (whoever comes in that way is lit).
    { x: 13.5, z: 37.6 },
    // And in front of the armoury's door (#272): the officer watches it itself (its camera's out), from the desk
    // across the room now, further than it sees in the dark.
    { x: 17, z: 37.6 },
    // The armoury, as store rooms are: on only while its door is open.
    { x: 22.5, z: 39, whileOpen: ARMOURY_DOOR },
    // The spine (the camera corridor): two pools along it; the way in, the terminal and the far end are dark.
    { x: 13.5, z: 49.5 },
    { x: 22.5, z: 49.5 },
    // What the cameras watch (#211): the service passage's door, and the crew quarters' landing. The
    // spine's west end, where you come in from the post, stays dark.
    { x: 7.5, z: 50 },
    { x: 25.5, z: 46.5 },
    // The bridge checkpoint: just inside the bulkhead door, so whoever watches the way in sees who comes in
    // (Danilo, #213), and over the desk, where the guard works. The damage-control panel's corner and the
    // corners by the door stay dark.
    { x: 37.5, z: 49.5 },
    { x: 43.5, z: 52.5 },
    // The ops room: over the navigator's console and where comms will be (#214), where the work is.
    { x: 52.5, z: 46.5 },
    { x: 50.5, z: 52.5 },
    // The cockpit: only the helm's instruments, so the window reads.
    { x: 64.5, z: 49.5 },
    // The pod corridor (#214): emergency floor lights along the glass, each a small pool. Up against the glass
    // in one, the ops room makes you out; along the pods' wall, or between them, it can't.
    { x: 49.2, z: 41.8, emergency: true },
    { x: 52.5, z: 41.8, emergency: true },
    { x: 55.8, z: 41.8, emergency: true },
    // And under the muster station's alarm panel, so it can be found.
    { x: 61.5, z: 39.25, emergency: true }
  ]
};

/** The bridge checkpoint, the bridge and the pod corridor past the spine: drawn as a room of their own. */
export const BRIDGE_AREA: Area = { x0: 36, z0: 36, x1: 72, z1: 63 };

/** The pilot seat in the cockpit, facing the window. */
const PILOT_SEAT = { x: 63.4, z: 49.5, look: EAST } as const;
/** The checkpoint's desk guard, behind the sign-in desk. */
const DESK_GUARD = { x: 43.9, z: 52.4 } as const;
/** From the desk guard, the way in: the bulkhead door. */
const WAY_IN = yawTowards(DESK_GUARD.x, DESK_GUARD.z, 34.5, 49.5);
/** The bridge door and the cockpit door: where the runner's round passes through. */
const BRIDGE_DOOR = { x: 46.5, z: 49.5 } as const;
const COCKPIT_DOOR = { x: 58.5, z: 49.5 } as const;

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
      // On an alarm (#269) it runs for the break room, by the drinks machine, and waits it out there.
      shelter: { x: 16.2, z: 5.3 },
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
      // down the room, then turns round to the doors board behind it and ticks the watch log (#272): its
      // back to the room while it does.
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
      // The checkpoint's desk guard (#213): late in a long shift, dozing at the desk, facing the way in. Asleep
      // it sees nothing; a noise wakes it (#209), and then it watches the way in.
      kind: 'officer',
      route: {
        mode: 'pingPong',
        speed: 1,
        turnSpeed: 1.2,
        posts: [{ ...DESK_GUARD, wait: 1, look: WAY_IN, doze: true }]
      }
    },
    {
      // The runner (#213): makes the bridge's coffee, its back to the room, carries it through the ops room
      // to the pilot's shoulder, and comes back for the next one.
      kind: 'officer',
      route: {
        mode: 'pingPong',
        speed: 1,
        turnSpeed: 1.6,
        posts: [
          { x: 41.2, z: 46.6, wait: 8, look: NORTH },
          { ...BRIDGE_DOOR, wait: 0 },
          { ...COCKPIT_DOOR, wait: 0 },
          { x: 62, z: 47.8, wait: 4, look: EAST }
        ]
      }
    },
    {
      // The pilot, in the pilot seat, eyes on the window; the cockpit door behind it.
      kind: 'officer',
      route: { mode: 'pingPong', speed: 1, turnSpeed: 1, posts: [{ ...PILOT_SEAT, wait: 1 }] }
    },
    {
      // The navigator: at its console on the ops room's north wall, then through to the pilot with the course.
      kind: 'researcher',
      // On an alarm (#269) it takes cover in the cockpit, by the pilot who's armed.
      shelter: { x: 62, z: 51.3 },
      route: {
        mode: 'pingPong',
        speed: 1,
        turnSpeed: 2,
        posts: [
          { x: 52.5, z: 47.2, wait: 6, look: NORTH },
          { ...COCKPIT_DOOR, wait: 0 },
          { x: 62, z: 51.3, wait: 3, look: EAST }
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
    // Into the bridge checkpoint: in the dark corner just inside the bulkhead door, out of the desk's look.
    { id: 'antechamber', rank: 4, area: { x0: 36, z0: 45, x1: 45, z1: 54 }, spawn: { x: 37.4, z: 52.6 } },
    // Riding the lift down to the lobby (#232): in its dark corner by the lift's doors.
    { id: 'lobby', rank: 1, spawn: { x: 17.4, z: 12.7 } }
  ],
  lift: {
    deck: { car: DECK_CAR, doors: { x: 19.5, z: 13.5 }, pad: { x: 16.5, z: 13.7 }, park: { x: 24, z: 13.5 } },
    upper: { car: LAB_ROOM.liftCar!, doors: { x: 46.5, z: 10.5 }, pad: { x: 46.5, z: 13.8 }, park: { x: 45, z: 7.5 } },
    // On the goods-in bay's west wall, beside the lift's doors (in view as they open, #271), at hand height.
    panel: { x: 45.08, y: 1.3, z: 13 },
    checkpoint: 'lobby'
  },
  // The logger's screen upstairs (#233): on its cabinet, by the analysis room's door, facing west.
  logger: { face: { x: 23.5, y: 1.35, z: 30.5 } },
  // The research floor (#234), in its own coordinates: two basic cameras on the corridor's north wall, each
  // keeping one door under its night light. Between them the corridor is dark, and so is the way under each.
  upstairs: {
    room: LAB_ROOM,
    cameras: [
      // The gowning room's door, the way in to the subjects: looking west down the corridor at it.
      {
        id: 'gowning',
        lens: { x: 22.5, y: 2.6, z: 21.4 },
        look: yawTowards(22.5, 21.4, 13.5, 23),
        sweep: 0.5,
        period: 12,
        start: 0
      },
      // The lead researcher's office door: looking east along the corridor at it.
      {
        id: 'office',
        lens: { x: 43.5, y: 2.6, z: 21.4 },
        look: yawTowards(43.5, 21.4, 52.5, 24.5),
        sweep: 0.5,
        period: 12,
        start: 6
      }
    ],
    // The corridor's maintenance breaker in the service chase (#263): its handle, on the panel's face. Pulled,
    // the corridor's two cameras and its night lights go off for 40 s, then come back on.
    breaker: { handle: { x: 37.65, y: 1.55, z: 15.25 }, seconds: 40 },
    // Pages left open (#262, #260), each read by leaning in over it. The night watch's shift journal on the
    // analysis room's far workstation, the one furthest from the door: out of the corridor cameras' sight, as
    // all of the room is. The lead's notebook on the side table by its reading chair, in the office.
    readables: [
      { id: 'shiftJournal', face: { x: 7.15, y: 0.8, z: 32.8 }, top: 'south' },
      { id: 'leadNotebook', face: { x: 51.85, y: 0.64, z: 35.3 }, top: 'south' }
    ]
  },
  drones: {
    // At the docks (the storeroom's `cleanerBot`s), facing out.
    docks: [
      { x: 18.8, z: 26.2 },
      { x: 20.4, z: 26.3 }
    ],
    // The service door's inside face, and the corridor in front of it.
    door: { x: 18, z: 22.5 },
    corridor: { x: 13.5, z: 22.5 },
    // The first drone's round (#255): left out of the door, down the corridor (away from the second drone's
    // way up it), across the security post, in by the laundry's far door, up the laundry weaving round the
    // drying sheets, out into the break room, a rest by the end of the mess table, sweeping up crumbs, and back down the corridor.
    round: [
      { x: 13.5, z: 38.6 },
      { x: 4.6, z: 38.6 },
      { x: 4.5, z: 33.4 },
      { x: 6, z: 30.6 },
      { x: 4.2, z: 25.6 },
      { x: 4.2, z: 22.9 },
      { x: 7.8, z: 21.5 },
      { x: 7.8, z: 18.9 },
      { x: 6, z: 16.8 },
      { x: 6, z: 13.4 },
      { x: 4.5, z: 11.2 },
      { x: 5, z: 8.4 },
      { x: 6.1, z: 7.6, wait: 10, look: EAST },
      { x: 11.5, z: 7.6 },
      { x: 13.5, z: 8.2 }
    ],
    rest: 8,
    // Where the two drones' ways meet (#255), one drone at a time: the storeroom's aisle and its service door,
    // and the corridor from the break room's doorway down past the lift lobby to just below the door.
    shared: [
      {
        id: 'serviceLane',
        areas: [
          { x0: 15, z0: 21, x1: 24, z1: 24 },
          { x0: 12, z0: 10.5, x1: 15, z1: 24 }
        ]
      }
    ],
    // The second drone (#232), once the first is out: due upstairs to sweep up the glass from Danilo's pod.
    errand: {
      // Right out of the door, up the corridor to the lift lobby's pad.
      toLift: [
        { x: 13.5, z: 13.5 },
        { x: 16.5, z: 13.7 }
      ],
      // Upstairs (the research floor's own coordinates): a pause on the landing's pad, down the corridor,
      // through the gowning room and the lab's door, to the smashed pod.
      toLab: [
        { x: 46.5, z: 13.8, wait: 2 },
        { x: 46.5, z: 22.5 },
        { x: 13.5, z: 22.5 },
        { x: 10.5, z: 22.5 },
        { x: 10.5, z: 19.5 },
        { x: 10.5, z: 16.5 },
        { x: 13.5, z: 8.6 }
      ],
      sweep: [
        { x: 12, z: 7.6, wait: 1.5 },
        { x: 15.2, z: 7.6, wait: 1.5 }
      ],
      sweepSeconds: 25,
      // The goods-in bay's charger (#257), under the ward list: parked on it, facing out, between jobs.
      charger: { x: 50.35, z: 13.2, wait: 12, look: WEST },
      labDoor: { x: 10.5, z: 19.5 }
    }
  },
  cage: {
    front: ARMOURY_FRONT,
    // On the desk top in front of the officer's chair, by the keyboard.
    button: { x: 16, y: 0.99, z: 40.4 },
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
      // The checkpoint's damage-control panel (#213), by the bulkhead door, as ships keep them, in the dark:
      // the hull-breach alarm, and the alarm system.
      { id: 'antechamber', face: { x: 36.08, y: 1.3, z: 46.4 }, choices: ['breach', 'alarm'] },
      // The bridge's abandon-ship panel (#271), where the crew in command would raise it: in the ops room, on
      // its south wall between comms and the captain's chair, across from the glass and the pods beyond it. In
      // view from both its doors. The same hull breach as the checkpoint's panel.
      { id: 'bridge', face: { x: 53.5, y: 1.3, z: 53.92 }, choices: ['breach'] }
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
      // The muster station's general alarm (#213), by the pods at the cockpit end of the pod corridor.
      { id: 'bridge', face: { x: 61.5, y: 1.4, z: 39.08 }, stand: { x: 61.5, z: 39.8 } }
    ]
  },
  bridge: {
    seat: PILOT_SEAT,
    // Tipped out, it lies on the floor beside the seat.
    tipped: { x: 61.6, z: 52 },
    // In the pod corridor, in front of each hatch in its north wall, facing it.
    pods: [49.5, 52.5, 55.5, 58.5].map((x) => ({ x, z: 40.4, look: NORTH })),
    // The checkpoint's two guards, the pilot, the navigator: the checkpoint's take the near pods.
    crew: [2, 3, 4, 5]
  },
  machines: [
    // The bridge's coffee machine (#224): running while the runner stands at it, loud enough to drown out a
    // can dropped in the checkpoint's north half; not loud enough to cover anything by the desk or the door.
    { x: 41.2, z: 45.4, reach: 4.5, runner: 3, post: 0 }
  ]
};
