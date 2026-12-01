import { LAB_ROOM, REAL_WORLD_CELL, type RealWorldRoom } from '@/game/core/realWorld/labRoom';
import type { BlockoutPlan, Mark, ShipMap } from '../blockout';
import { BRIDGE_DRAFT } from './bridge';

/**
 * Draft 3 for #207 / #208: the upper deck, the research floor round the lab.
 * Where the study happens, and a secret: you reach it by riding the freight
 * lift up with the second cleaning drone (#208). Night shift, as on the deck
 * below: nobody is up here, so it's a quiet walk to read the place. The lab
 * and its vent stay as built; the rest wraps round the vent's duct.
 *
 * Danilo (#208): mostly the study of humans, and one room about the aliens
 * themselves; the records room logs this escape live; nobody awake.
 */

/**
 * The lab (rows 0–6, cols 0–8) as built, but for its south wall: a viewing
 * window beside the door, onto the corridor. From your pod you wake facing it,
 * a black window: you were watched.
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
  // The lab's south wall: its door (opens from this side, for staff and drones), and the viewing window.
  '###DWW#########...#',
  // The corridor, along the lab's south wall, from the landing west.
  '#.................#',
  // Off it: the records room, the collection, the lead researcher's office.
  '###P#####P#####P###',
  '#.....#.....#.....#',
  '#.....#.....#.....#',
  '#.....#.....#.....#',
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
    { area: { x0: 3, z0: 27, x1: 18, z1: 36 }, finish: 'panelling' },
    { area: { x0: 21, z0: 27, x1: 36, z1: 36 }, finish: 'panelling' },
    { area: { x0: 39, z0: 27, x1: 54, z1: 36 }, finish: 'panelling' }
  ],
  strips: [
    ...labStrips,
    // Night shift: the landing's one light, a night light halfway down the corridor, and
    // a lamp left on in the office. The records room glows from its monitors.
    { x: 49.5, z: 16.5 },
    { x: 28.5, z: 22.5 },
    { x: 46.5, z: 31.5 }
  ]
};

const notes: Mark[] = [
  { kind: 'note', label: 'freight lift: up from the lobby by the storeroom', x: 44, z: 7.4 },
  { kind: 'note', label: 'call panel: reads a crew tag, or a drone’s', x: 51.4, z: 13.6 },
  { kind: 'note', label: 'service chase: the vent duct runs inside', x: 31, z: 14 },
  { kind: 'note', label: 'viewing window: your smashed pod, the drone sweeping glass', x: 18.6, z: 23.6 },
  { kind: 'note', label: 'lab door: opens from this side', x: 7.6, z: 23.2 },
  { kind: 'note', label: 'night light only', x: 31.6, z: 23.6 },
  { kind: 'note', label: 'records: one monitor per subject, yours the broken street', x: 4, z: 34.6 },
  { kind: 'note', label: 'live log: this escape, as data', x: 11.4, z: 29.4 },
  { kind: 'note', label: 'labelled, clinical: a hammer, a teddy bear', x: 22, z: 34.6 },
  { kind: 'note', label: 'war headline beside a wedding photo', x: 30.2, z: 29.4 },
  { kind: 'note', label: 'its family photo, a plant', x: 40, z: 33.2 },
  { kind: 'note', label: 'a conclusion, crossed out, again', x: 45.4, z: 34.6 }
];

export const UPPER_DRAFT: BlockoutPlan = {
  room,
  props: [
    // The landing: the drone's pad by the lift, a delivery not yet taken through, the rota.
    { label: 'drone pad', x: 46.5, z: 13.8, width: 1.6, depth: 1.6, facing: 'south' },
    { label: 'delivery cart: pod fluid, coats', x: 51.6, z: 19.6, width: 2, depth: 1, facing: 'west' },
    { label: 'rota + ward list', x: 53.8, z: 16.5, width: 1.6, depth: 0.1, facing: 'west' },
    // The corridor: where the researchers stop to look in.
    { label: 'bench', x: 15, z: 23.4, width: 2, depth: 0.6, facing: 'north' },
    // The records room: a monitor per subject, the files, the log desk.
    { label: 'subject monitors (4)', x: 10.5, z: 35.6, width: 9, depth: 0.5, facing: 'north' },
    { label: 'files', x: 3.4, z: 31.5, width: 3, depth: 0.7, facing: 'east' },
    { label: 'log desk', x: 13.5, z: 30.6, width: 2.4, depth: 1, facing: 'south' },
    // The collection: Earth, shelved and labelled.
    { label: 'shelves of Earth things', x: 28.5, z: 35.55, width: 12, depth: 0.8, facing: 'north' },
    { label: 'case: weapons', x: 25, z: 31.5, width: 1.8, depth: 1.2, facing: 'north' },
    { label: 'case: toys', x: 30, z: 31.5, width: 1.8, depth: 1.2, facing: 'north' },
    { label: 'photo wall', x: 35.6, z: 31.5, width: 3, depth: 0.1, facing: 'west' },
    // The lead researcher's office: its desk facing the door, the sketches pinned up.
    { label: 'desk', x: 45, z: 32.5, width: 2.4, depth: 1.1, facing: 'north' },
    { label: 'pinboard: hammer sketches', x: 53.6, z: 31.5, width: 3, depth: 0.1, facing: 'west' },
    { label: 'plant', x: 40, z: 35, width: 0.7, depth: 0.7, facing: 'north' }
  ],
  actors: [
    // The second drone, up with you: off the lift, down the corridor, into the lab to sweep up your pod's glass.
    {
      name: 'drone (the lab errand)',
      posts: [
        { x: 46.5, z: 13.8, wait: 2 },
        { x: 46.5, z: 22.5, wait: 0 },
        { x: 10.5, z: 22.5, wait: 0 },
        { x: 10.5, z: 16.5, wait: 0 },
        { x: 13.5, z: 9, wait: 8 }
      ]
    }
  ],
  marks: [
    // Two basic cameras (Danilo): each guards one door, sweeping slowly; the rest of the corridor is dark between them.
    { kind: 'camera', label: 'camera: the lab door', x: 22.5, z: 21.2, look: Math.atan2(-(10.5 - 22.5), -(24 - 21.2)) },
    {
      kind: 'camera',
      label: 'camera: the office door',
      x: 40.5,
      z: 21.2,
      look: Math.atan2(-(46.5 - 40.5), -(25 - 21.2))
    },
    { kind: 'dock', label: 'drone, riding up', x: 46.5, z: 13.8 },
    { kind: 'console', label: 'live log', x: 13.5, z: 31.4 },
    ...notes
  ],
  focus: { x0: -3, z0: -3, x1: 60, z1: 39 }
};

export const UPPER_NOTES = [
  'The research floor: where the aliens study humans. Night shift, as below: nobody up here, only the second drone, which you rode up with (#208). A quiet walk to read the place.',
  'Who works here: the researchers, by day. They eat and sleep downstairs (the break room, the cabins), which is why they ride the lift; deliveries come up it too. So there is no galley or bunk up here, only work.',
  'The landing: the lift opens south onto it (its door below opens west, as freight lifts do). A drone pad, a delivery cart not yet taken through (pod fluid, fresh coats), the rota and the ward list on the wall: four subjects, one line just flagged. Yours.',
  'The corridor runs along the lab’s south wall to its door. The lab gets a viewing window beside the door, a bench in front: the researchers stop here to look in. From your pod you wake facing it, a black window. From out here: your smashed pod, and the drone sweeping up the glass.',
  'The records room: a monitor per subject, each showing what that subject’s simulation is showing (yours, the broken drawn street); the files, tallying each subject’s acts of harm and acts of kindness; and the log desk, which is logging this escape as it happens: who you stunned, the alarms, the shots, who you let be.',
  'The collection: Earth, shelved and labelled, clinical not cruel. A case of weapons beside a case of toys (a hammer, a teddy bear); a war headline beside a wedding photo (a girl with long black hair).',
  'The lead researcher’s office, the one room about the aliens themselves: its desk facing the door, its family’s photo, a plant, the stick figure with the hammer pinned up, and a conclusion it keeps crossing out.',
  'Two basic cameras in the corridor, easy to get round: one on the lab door (the subjects), one on the lead researcher’s door. Each sweeps slowly over its own door; between them the corridor is dark.',
  'The vent stays as built: its duct runs inside the service chase between the lab and the lift, and the rooms wrap round it.'
];

export const UPPER_MAP: ShipMap = {
  floors: [
    { name: 'Upper deck (the research floor)', plan: UPPER_DRAFT },
    { name: 'Lower deck', plan: BRIDGE_DRAFT }
  ]
};
