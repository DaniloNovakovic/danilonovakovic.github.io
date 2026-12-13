import { LAB_ROOM } from '@/game/core/realWorld/labRoom';
import { DECK_ESCAPE } from '@/game/core/realWorld/shipDeck';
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
 * Built in #232: the freight lift's car, the landing, the corridor with the
 * viewing window, the gowning room and the lab's door. Built in #233: the
 * three rooms off the corridor, their furniture and their finishes. Built in
 * #234: the corridor's two cameras, each keeping its door under a night light.
 * All of it is the game's own now (`LAB_ROOM`, the lab's plan being the whole
 * floor's; its cameras, `DECK_ESCAPE.upstairs`). Nothing here is left to build.
 *
 * The rooms' lights at night are their furniture's own, not ceiling strips,
 * so the plan shows them dark: the analysis room glows from its monitor wall,
 * the store is dark, and the office has the desk lamp left on.
 */
const room = LAB_ROOM;

const notes: Mark[] = [
  { kind: 'note', label: 'freight lift: up from the lobby by the storeroom', x: 44, z: 7.4 },
  { kind: 'note', label: 'call panel: reads a crew tag, or a drone’s', x: 51.4, z: 13.6 },
  { kind: 'note', label: 'service chase: the vent duct in its north wall', x: 31, z: 10.6 },
  { kind: 'note', label: 'goods-in bay: deliveries, the drone’s charger', x: 51.4, z: 21.4 },
  { kind: 'note', label: 'maintenance notice: cameras on night mode, breaker in the chase', x: 46, z: 19.6 },
  { kind: 'note', label: 'gowning: coat on, hands washed, then the lab', x: 3.6, z: 23.6 },
  { kind: 'note', label: 'viewing window: your smashed pod', x: 15.6, z: 20.6 },
  { kind: 'note', label: 'dark: the night lights are at the doors', x: 31.6, z: 23.6 },
  { kind: 'note', label: 'a monitor per subject; yours, the broken street', x: 4, z: 34.8 },
  { kind: 'note', label: 'the logger: this escape, as data', x: 18.4, z: 29.2 },
  { kind: 'note', label: 'each thing tagged with its subject', x: 27.6, z: 34.8 },
  { kind: 'note', label: 'on the bench: a hammer, a sketchbook (subject 3)', x: 27.6, z: 30.2 },
  { kind: 'note', label: 'its family photo on the desk', x: 42.6, z: 34.9 },
  { kind: 'note', label: 'crossed out, again: “Subject 3 is aware?”', x: 42.6, z: 29.4 },
  { kind: 'note', label: 'its drawings, pinned in order, the lead’s notes', x: 50.4, z: 31.4 },
  { kind: 'note', label: 'reading corner: lamp off, cold mug, printed sketches', x: 47.4, z: 35.6 },
  { kind: 'note', label: 'lit by its monitor wall, no strip', x: 12, z: 28.4 },
  { kind: 'note', label: 'a desk lamp left on', x: 47.6, z: 36.4 }
];

export const UPPER_DRAFT: BlockoutPlan = {
  room,
  actors: [
    // The second drone, up with you (built, #232): off the lift, down the corridor, through the gowning room
    // into the lab to sweep up your pod's glass.
    { name: 'drone (the lab errand)', posts: DECK_ESCAPE.drones.errand.toLab }
  ],
  marks: [
    // Two basic cameras (Danilo; built, #234): each on one door, sweeping slowly; between them the corridor is dark.
    ...DECK_ESCAPE.upstairs.cameras.map(({ id, lens, look }) => ({
      kind: 'camera' as const,
      label: `camera: the ${id} door`,
      x: lens.x,
      z: lens.z,
      look
    })),
    { kind: 'dock', label: 'drone, riding up', x: 46.5, z: 13.8 },
    { kind: 'console', label: 'the logger', x: DECK_ESCAPE.logger.face.x, z: DECK_ESCAPE.logger.face.z },
    {
      kind: 'console',
      label: 'corridor breaker: cameras and night lights off 40 s',
      x: DECK_ESCAPE.upstairs.breaker.handle.x,
      z: DECK_ESCAPE.upstairs.breaker.handle.z
    },
    {
      kind: 'dock',
      label: 'drone charger',
      x: DECK_ESCAPE.drones.errand.charger.x,
      z: DECK_ESCAPE.drones.errand.charger.z
    },
    // Pages left open (#262, #260): read by leaning in over them, out of the corridor cameras' sight.
    ...DECK_ESCAPE.upstairs.readables.map(({ id, face }) => ({
      kind: 'console' as const,
      label: id === 'shiftJournal' ? 'the night watch’s shift journal' : 'the lead’s notebook',
      x: face.x,
      z: face.z
    })),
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
  'The reference store: what came with each subject, tagged, and scanned on the bench to build their simulations. The bench by the door under the one light (off at night), the shelves deeper in with an aisle between. On the bench now: a hammer and a sketchbook, tagged subject 3. On the shelves, the rest: a toy beside a weapon, a wedding photo beside a war headline.',
  'The lead researcher’s office, the one room about the aliens themselves: the desk in the far corner from the door, its back to the wall, facing the way in; a chair for whoever’s called in; its books; its family’s photo on the desk; the hammer sketches pinned on the wall opposite, where it looks up at them; a conclusion it keeps crossing out, on the whiteboard by its books.',
  'Built (#233), and where the game went past the draft: each workstation has its chair tucked in behind it, and the lead has a chair at each desk; the crossed-out conclusion is on a whiteboard by the bookshelf (where draft 3 noted it), big enough to read from across the room; the analysis room and the office are lit by their furniture (the monitor wall, the desk lamp), not by ceiling strips. Aim at the logger and you step up to its screen, as at the terminals downstairs: it prints this escape from the escape’s own record.',
  'Built (#234): the two cameras on the corridor’s north wall, the west one looking down the corridor at the gowning room’s door, the east one at the office’s. Each door has the corridor’s night light over it (where the draft had one night light mid-corridor, Danilo moved it to the doors: a camera sees only a few steps into the dark), so the middle of the corridor is dark, and so is the way under each camera. Their sweeps leave a clear way through if you time it; shot, one is dead for good. No terminal up here.',
  'The vent stays as built: its duct runs inside the service chase between the lab and the lift, and the rooms wrap round it.',
  'Built (#257): the landing shrinks to a goods-in bay that fits its job. What comes up the lift waits on wall shelving (pod fluid, folded coats), signed for on the clipboard hung by the lift. The lift drone’s upstairs charger is here (who cleans upstairs): it parks on it between jobs, after its sweep and before it rides down. One hint, pinned by the ward list: a maintenance notice, the corridor cameras on night mode and their breaker in the service chase.',
  'Built (#260, #262): the lead’s office tells its story, the lead coming round to subject 3 being a person, not a specimen. The corkboard opposite the desk holds subject 3’s own drawings from the sim, pinned in order as evidence (the street, the hobbies room, Cicka, Cicka asleep), a red string from a photo of pod 3 through every pin, and the lead’s notes under them, from “stimulus response?” to “it draws for itself.” The whiteboard’s tries are struck through (a specimen, a pattern, a tool-user) and the one left standing is a question: “Subject 3 is aware?” The empty side is the lead’s reading corner: an armchair (back to the south wall, the door in view past its shoulder, not in line with it), a side table with a lamp (off), a cold mug, the printed sketches and its notebook open (on human night sight, #266), and its lab coat on a stand by the door. The plant moves to the desk’s corner. In the analysis room, the night watch’s shift journal lies open on the far workstation, out of the corridor cameras’ sight: aim at a page and you lean in over it, as at the logger (no card, no collection).',
  'Built (#263): the chase’s walk-in end, off the corridor through a sliding door by the bay, clear of the duct: the corridor’s maintenance breaker on its north wall, in view from the door, under the chase’s own work light. Pulled, the corridor’s two cameras and its night lights are off for 40 s, then back on; the logger notes a power fault in the corridor. The cause of the notice, and of the dark.'
];

export const UPPER_MAP: ShipMap = {
  floors: [
    { name: 'Upper deck (the research floor)', plan: UPPER_DRAFT },
    { name: 'Lower deck', plan: BRIDGE_DRAFT }
  ]
};
