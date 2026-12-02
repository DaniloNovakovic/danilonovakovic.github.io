import type { EscapePlan } from '@/game/core/realWorld/escape';
import { DECK_ESCAPE, SHIP_DECK } from '@/game/core/realWorld/shipDeck';
import { LAB_ROOM } from '@/game/core/realWorld/labRoom';
import { blockoutOf, type BlockoutPlan, type Mark, type ShipMap } from '../blockout';

/**
 * Draft 1 for #207 (step 3): the spine, the service passage, and the freight
 * lift's lobby. Only the walls change from the deck as built; the encounter
 * (the cameras, the terminal and its three switches, the locked passage door,
 * the way back out by the checkpoint) stays where it is.
 *
 * Built in #211: the spine, the crew quarters, the service passage, the lift
 * lobby, the washroom and the cameras are the deck's own now (with two
 * changes Danilo approved while building: the passage's pipes slimmer and its
 * spools moved east, so the way through stays walkable, and a strip over the
 * passage door and one over the landing, so each camera sees what it watches).
 * What's left here is the armoury (#212).
 */

const walls = [...SHIP_DECK.walls];
// The armoury (Danilo, step 3): a walk-in room off the security post's north-east corner, behind a locked
// sliding door, in place of the cage in the post's wall. The release button on the officer's desk opens it.
walls[12] = '#.....L.#' + walls[12]!.slice(9);
walls[13] = '#.....#.#' + walls[13]!.slice(9);
// The cage in the post's south wall goes: plain wall now.
walls[14] = '#P######DD##....#......W';

const NAMES = ['researcher', 'security officer', 'desk guard', 'runner guard', 'pilot', 'navigator'];
/**
 * The cameras guard what matters to the crew (Danilo, step 3): the west one the
 * service passage's door, the locked way into the bridge's systems; the east
 * one the sleeping crew, from the spine's south wall across into the landing. Built (#211).
 */
export const SPINE_CAMERAS: EscapePlan['hack']['cameras'] = DECK_ESCAPE.hack.cameras;
const asBuilt = blockoutOf(DECK_ESCAPE, NAMES);

export const SPINE_NOTE_MARKS: Mark[] = [
  { kind: 'note', label: 'freight lift (up to the lab floor)', x: 19.5, z: 13.5 },
  { kind: 'note', label: 'crew call panel, hand height', x: 15.4, z: 12.6 },
  { kind: 'note', label: 'cabins: off-shift crew asleep', x: 25.5, z: 43.5 },
  { kind: 'note', label: "captain's door, nameplate", x: 31.5, z: 46.5 },
  { kind: 'note', label: 'blown strip: spare tubes are in the storeroom', x: 4.5, z: 50.5 },
  { kind: 'note', label: 'bulkhead frame: no strip in it', x: 31.5, z: 50.5 },
  { kind: 'note', label: 'motion lights: off with nobody working', x: 14, z: 55.6 },
  { kind: 'note', label: 'washroom: light off, nobody in', x: 21.6, z: 31.4 },
  // The armoury's own camera, dead: so the officer watches the door itself until it's fixed.
  { kind: 'camera', label: 'camera: out of order', x: 3.3, z: 36.6, look: Math.atan2(-(19.5 - 3.3), -(37.5 - 36.6)) },
  { kind: 'note', label: 'work order: armoury camera, fix tomorrow', x: 13.2, z: 42.6 },
  { kind: 'note', label: 'armoury door: sliding, locked', x: 19.6, z: 35.4 },
  { kind: 'note', label: 'one blaster on its charger', x: 24.4, z: 41.6 }
];

export const SPINE_DRAFT: BlockoutPlan = {
  room: {
    ...SHIP_DECK,
    walls,
    finishes: [...(SHIP_DECK.finishes ?? []), { area: { x0: 21, z0: 36, x1: 24, z1: 42 }, finish: 'security' }],
    // The cage's light moves into the armoury: on while the door's open, as store rooms' are.
    strips: [...(SHIP_DECK.strips ?? []).filter(({ x, z }) => !(x === 10.5 && z === 40.5)), { x: 22.5, z: 39 }]
  },
  props: [
    // The armoury: the officers' spare uniforms, the one blaster on its charging pegs at the back,
    // the rest of the ship's blasters in a sealed crate, uncharged.
    { label: 'uniforms', x: 23.6, z: 37.5, width: 2.2, depth: 0.7, facing: 'west' },
    { label: 'charging pegs: blaster', x: 22.5, z: 41.65, width: 1.6, depth: 0.4, facing: 'north' },
    { label: 'sealed crate: blasters, uncharged', x: 21.7, z: 40, width: 1.2, depth: 1.6, facing: 'east' }
  ],
  actors: asBuilt.actors,
  marks: [...(asBuilt.marks ?? []), ...SPINE_NOTE_MARKS],
  focus: { x0: 0, z0: 9, x1: 39, z1: 60 }
};

export const SPINE_NOTES = [
  'Who: everyone going forward to the bridge at shift change, the runner guard, crew to and from their cabins. The drones come through their flap into the service passage.',
  'The spine is the ship’s main way forward. Two cameras: one on the way in from the security post, one on the quarters landing and the walk to the bridge.',
  'Crew quarters off the spine: two cabins (shut, the off-shift crew asleep), a boot bench, a hamper of laundry put out for the cleaners. The captain’s door at the end nearest the bridge.',
  'The armoury (in place of the cage in the post’s wall): a walk-in room off the post’s north-east corner, behind a locked sliding door that the release button on the officer’s desk opens, as it opened the cage. Inside: the officers’ spare uniforms, the one blaster on its charging pegs at the back, the rest of the ship’s blasters in a sealed crate, uncharged. Its camera is out of order, a work order on the desk to fix it tomorrow (the same engineer who left the breaker panel open), so for tonight the officer watches the door itself. One cabin gives way to it.',
  'The terminal (as built, same switches) is the service-access console beside the service passage’s door: engineers unlock the passage from it, and its maintenance mode pauses the cameras.',
  'The west end is dark because its strip is blown (the spare tubes are in the storeroom). The east end is dark because the bulkhead frame before the checkpoint has no strip in it.',
  'The service passage: a pipe run, a breaker panel left open mid-repair with a ladder and toolbox, a drone charger by the drones’ flap. No strips: its lights only come on for someone working.',
  'The lift lobby: off the main corridor between the storeroom and the break room (on the right as you leave the storeroom). The upstairs crew come down it to eat, and the stores are next door. The freight lift’s doors in its east wall, a drone pad, a crew call panel.',
  'The washroom: the south nook becomes its way in (still dark, still the checkpoint), through a sliding door the drones can use. A step from the security post, because the officer can’t leave the desk for long; the researcher’s round ends here, washing its hands. A sink and mirror, a hand dryer, two stalls, a wet-floor sign still out.'
];

/** Upstairs: the lab as built, and where the freight lift comes up (its landing is #208's to design). */
const UPSTAIRS: BlockoutPlan = {
  room: LAB_ROOM,
  marks: [{ kind: 'note', label: 'freight lift comes up here (landing: #208)', x: 41.5, z: 6 }]
};

export const SPINE_MAP: ShipMap = {
  floors: [
    { name: 'Lower deck', plan: SPINE_DRAFT },
    { name: 'Upper deck (the lab)', plan: UPSTAIRS }
  ]
};
