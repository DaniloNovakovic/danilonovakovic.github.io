import { LAB_ROOM, REAL_WORLD_CELL, type RealWorldRoom } from '@/game/core/realWorld/labRoom';
import type { BlockoutPlan, Mark, ShipMap } from '../blockout';
import { BRIDGE_DRAFT } from './bridge';

/**
 * Draft 3 for #207 / #208: the upper deck, the research floor round the lab.
 * Where the study happens, and a secret: you reach it by riding the freight
 * lift up with the second cleaning drone (#208).
 *
 * Every room is a workplace first (Danilo: secret, but believable): who works
 * in it by day, what they need, and where they sit (backs to a wall, the door
 * in view, never in line with it). By night it's empty: the one researcher on
 * the night watch is downstairs, getting a drink (the one from the glimpse).
 *
 * Danilo (#208): mostly the study of humans, one room about the aliens
 * themselves; the analysis room logs this escape live; two basic cameras.
 */

/**
 * The lab (rows 0–6, cols 0–8) as built, but for its south wall: a viewing
 * window onto the corridor. Its door now opens into a gowning room.
 */
const walls = [
  '#########',
  // The freight lift's shaft (cols 14–15), over the one below.
  '#.......#    ####',
  '#.......#    #  #',
  // The lift's doors open south up here, onto the landing.
  'M.......#    ##D###',
  // The service chase (cols 9–14): the vent's duct runs inside it.
  'M.......#######...#',
  '#.......V######...#',
  // The lab's south wall: its door (into the gowning room) and the viewing window (onto the corridor).
  '###D#WW########...#',
  // The gowning room (cols 1–3), its door east onto the corridor; the corridor from the landing west.
  '#...P.............#',
  // Off the corridor, each door in a corner: the analysis room, the reference store, the lead researcher's office.
  '#######P#P#######P#',
  '#.......#....#....#',
  '#.......#....#....#',
  '#.......#....#....#',
  '###################'
];

/** The lab's own strips, as built (over every other floor cell). */
const labStrips = LAB_ROOM.walls.flatMap((row, zi) =>
  [...row].flatMap((char, xi) =>
    char === '.' && (xi + zi) % 2 === 0 ? [{ x: (xi + 0.5) * REAL_WORLD_CELL, z: (zi + 0.5) * REAL_WORLD_CELL }] : []
  )
);

const room: RealWorldRoom = {
  ...LAB_ROOM,
  walls,
  finishes: [
    { area: { x0: 45, z0: 12, x1: 54, z1: 21 }, finish: 'service' },
    { area: { x0: 3, z0: 21, x1: 12, z1: 24 }, finish: 'tiles' },
    { area: { x0: 3, z0: 27, x1: 24, z1: 36 }, finish: 'panelling' },
    { area: { x0: 27, z0: 27, x1: 39, z1: 36 }, finish: 'service' },
    { area: { x0: 42, z0: 27, x1: 54, z1: 36 }, finish: 'panelling' }
  ],
  strips: [
    ...labStrips,
    // Night: the landing's light, a night light in the corridor, the gowning room's light on a sensor (off).
    // The analysis room glows from its wall of monitors; the reference store is dark; a desk lamp left on in the office.
    { x: 49.5, z: 16.5 },
    { x: 28.5, z: 22.5 },
    { x: 46, z: 33 }
  ]
};

const toward = (x: number, z: number, tx: number, tz: number) => Math.atan2(-(tx - x), -(tz - z));

const notes: Mark[] = [
  { kind: 'note', label: 'freight lift: up from the lobby by the storeroom', x: 44, z: 7.4 },
  { kind: 'note', label: 'call panel: reads a crew tag, or a drone’s', x: 51.4, z: 13.6 },
  { kind: 'note', label: 'service chase: the vent duct runs inside', x: 31, z: 14 },
  { kind: 'note', label: 'gowning: coat on, hands washed, then the lab', x: 3.6, z: 23.6 },
  { kind: 'note', label: 'viewing window: your smashed pod', x: 15.6, z: 20.6 },
  { kind: 'note', label: 'night light only', x: 31.6, z: 23.6 },
  { kind: 'note', label: 'a monitor per subject; yours, the broken street', x: 4, z: 34.8 },
  { kind: 'note', label: 'the logger: this escape, as data', x: 18.4, z: 29.2 },
  { kind: 'note', label: 'each thing tagged with its subject', x: 27.6, z: 34.8 },
  { kind: 'note', label: 'on the bench: a hammer, a sketchbook (subject 3)', x: 27.6, z: 30.2 },
  { kind: 'note', label: 'its family photo on the desk', x: 42.6, z: 34.9 },
  { kind: 'note', label: 'a conclusion, crossed out, again', x: 42.6, z: 29.4 }
];

export const UPPER_DRAFT: BlockoutPlan = {
  room,
  props: [
    // The landing: the drone's pad by the lift, a delivery on its way to the gowning room, the rota.
    { label: 'drone pad', x: 46.5, z: 13.8, width: 1.6, depth: 1.6, facing: 'south' },
    { label: 'delivery cart: pod fluid, coats', x: 51.6, z: 19.6, width: 2, depth: 1, facing: 'west' },
    { label: 'rota + ward list', x: 53.8, z: 16.5, width: 1.6, depth: 0.1, facing: 'west' },
    // The gowning room: nobody goes into the lab in what they wore at breakfast.
    { label: 'clean coats', x: 3.4, z: 22.5, width: 2.4, depth: 0.6, facing: 'east' },
    { label: 'sink', x: 7.5, z: 21.35, width: 1.4, depth: 0.6, facing: 'south' },
    { label: 'used coats bin', x: 7.5, z: 23.6, width: 1, depth: 0.7, facing: 'north' },
    // The corridor: where the researchers stop to look in.
    { label: 'bench', x: 18, z: 23.4, width: 2, depth: 0.6, facing: 'north' },
    // The analysis room: the day's researchers review what the subjects' simulations recorded. The monitor wall
    // they face; the lead's desk against the west wall, facing across to the door, the screens on its right; the logger.
    { label: 'monitor wall (a screen per subject)', x: 12, z: 35.6, width: 13, depth: 0.4, facing: 'north' },
    { label: 'workstation', x: 8, z: 32.6, width: 2.6, depth: 1, facing: 'south' },
    { label: 'workstation', x: 13.5, z: 32.6, width: 2.6, depth: 1, facing: 'south' },
    { label: 'workstation', x: 19, z: 32.6, width: 2.6, depth: 1, facing: 'south' },
    { label: 'lead’s desk', x: 4.6, z: 29.4, width: 2.6, depth: 1, facing: 'east' },
    { label: 'the logger + printer', x: 23.4, z: 31, width: 2, depth: 0.7, facing: 'west' },
    { label: 'files', x: 3.4, z: 33.6, width: 2.4, depth: 0.6, facing: 'east' },
    // The reference store: what came with the subjects, scanned to build their simulations.
    // The bench by the door under the one light; the shelves deeper in, an aisle between.
    { label: 'scanning bench', x: 34.5, z: 27.6, width: 3.4, depth: 0.9, facing: 'south' },
    { label: 'shelves', x: 33, z: 31.6, width: 8, depth: 0.9, facing: 'south' },
    { label: 'shelves', x: 33, z: 35.4, width: 10, depth: 0.9, facing: 'north' },
    // The lead researcher's office: the desk in the far corner from the door, its back to the wall, facing
    // the way in; a chair for whoever's called in; its books; the sketches it keeps looking at, pinned opposite.
    { label: 'desk', x: 46, z: 33, width: 2.6, depth: 1.1, facing: 'north' },
    { label: 'chair', x: 46, z: 30.8, width: 0.8, depth: 0.8, facing: 'south' },
    { label: 'bookshelf', x: 42.4, z: 31, width: 3, depth: 0.6, facing: 'east' },
    { label: 'pinboard: hammer sketches', x: 53.6, z: 32, width: 3, depth: 0.1, facing: 'west' },
    { label: 'plant', x: 53, z: 35, width: 0.8, depth: 0.8, facing: 'north' }
  ],
  actors: [
    // The second drone, up with you: off the lift, down the corridor, through the gowning room into the lab
    // to sweep up your pod's glass.
    {
      name: 'drone (the lab errand)',
      posts: [
        { x: 46.5, z: 13.8, wait: 2 },
        { x: 46.5, z: 22.5, wait: 0 },
        { x: 13.5, z: 22.5, wait: 0 },
        { x: 10.5, z: 22.5, wait: 0 },
        { x: 10.5, z: 16.5, wait: 0 },
        { x: 13.5, z: 9, wait: 8 }
      ]
    }
  ],
  marks: [
    // Two basic cameras (Danilo): each on one door, sweeping slowly; between them the corridor is dark.
    { kind: 'camera', label: 'camera: the gowning room door', x: 22.5, z: 21.2, look: toward(22.5, 21.2, 13.5, 23) },
    { kind: 'camera', label: 'camera: the office door', x: 43.5, z: 21.2, look: toward(43.5, 21.2, 52.5, 24.5) },
    { kind: 'dock', label: 'drone, riding up', x: 46.5, z: 13.8 },
    { kind: 'console', label: 'the logger', x: 22.6, z: 31 },
    ...notes
  ],
  focus: { x0: -3, z0: -3, x1: 60, z1: 39 }
};

export const UPPER_NOTES = [
  'The research floor: where the aliens study humans. Each room is a workplace first: who works in it by day, what they need, where they sit (backs to a wall, the door in view, never in line with it).',
  'Who: the researchers, by day. They eat and sleep downstairs (the break room, the cabins), which is why they ride the lift; deliveries come up it too. By night it’s empty: the one researcher on the night watch is downstairs getting a drink (the one from the glimpse), and the drone you rode up with heads for the lab. Two basic cameras keep the corridor, each on one door.',
  'The landing: the lift opens south onto it (its door below opens west, as freight lifts do). A drone pad, a delivery of pod fluid and clean coats on its way to the gowning room, the rota and the ward list on the wall: four subjects, one line just flagged. Yours.',
  'The gowning room, between the corridor and the lab: nobody goes in to the subjects in what they wore at breakfast. Clean coats, a sink, a bin for used coats. The lab’s door opens into it.',
  'The corridor runs along the lab’s south wall. The lab gets a viewing window onto it, a bench in front: where the researchers stop to look in without gowning up. From your pod you wake facing it, a black window.',
  'The analysis room, the biggest: the day’s researchers review what each subject’s simulation recorded. Three workstations facing the monitor wall (a screen per subject; yours, the broken drawn street); the lead’s desk against the west wall, its back to it, facing across the room to the door, the screens on its right (the workstations face the screens, as in any control room; the lead keeps the door); the files; and the logger, which takes in what the ship’s sensors see and prints it: tonight, this escape (who you stunned, the alarms, the shots, who you let be).',
  'The reference store: what came with each subject, tagged, and scanned on the bench to build their simulations. The bench by the door under the one light, the shelves deeper in with an aisle between. On the bench now: a hammer and a sketchbook, tagged subject 3. On the shelves, the rest: a toy beside a weapon, a wedding photo beside a war headline.',
  'The lead researcher’s office, the one room about the aliens themselves: the desk in the far corner from the door, its back to the wall, facing the way in; a chair for whoever’s called in; its books; its family’s photo on the desk; the hammer sketches pinned on the wall opposite, where it looks up at them; a conclusion it keeps crossing out.',
  'The vent stays as built: its duct runs inside the service chase between the lab and the lift, and the rooms wrap round it.'
];

export const UPPER_MAP: ShipMap = {
  floors: [
    { name: 'Upper deck (the research floor)', plan: UPPER_DRAFT },
    { name: 'Lower deck', plan: BRIDGE_DRAFT }
  ]
};
