import { DECK_ESCAPE, SHIP_DECK } from '@/game/core/realWorld/shipDeck';
import { LAB_ROOM } from '@/game/core/realWorld/labRoom';
import { blockoutOf, type BlockoutPlan, type Mark, type ShipMap } from '../blockout';
import { SPINE_NOTE_MARKS } from './spine';

/**
 * Draft 2 for #207 (step 3): the bridge checkpoint (the antechamber as built)
 * and the bridge (the control room as built), on top of draft 1. The bridge
 * splits in two: the ops room, and the cockpit forward of it behind its own
 * bulkhead, the way ships build them. A pod corridor runs along the north of
 * both, from the checkpoint to the cockpit: the crew's way to the pods, and
 * the side way round. The encounter keeps its pieces: the two guards, the
 * terminal and its hull-breach alarm, the pilot, the navigator, the four pods,
 * the bridge's alarm panel, the seat.
 *
 * Built in #213: the checkpoint (the dozing desk guard, the runner's coffee
 * round to the cockpit, the damage-control panel, the sign-in desk and log,
 * the weapon rack, the coffee station, the bench, the comms panel), and all of
 * the draft's walls but the glass. With one change Danilo approved while
 * building: a strip just inside the bulkhead door, so whoever watches the way
 * in sees who comes in. The ops room's crew, the pods, the muster station's
 * alarm and the seat are where the draft put them.
 *
 * Left for #214: the glass between the ops room and the pod corridor, the
 * captain's chair, the comms console and the emergency suits.
 */

const walls = [...SHIP_DECK.walls];
// The ops room's north wall: glass onto the pod corridor (a glass wall stops feet, not sight).
walls[14] = '#P######DD####P#GGG##P#';

const NAMES = ['researcher', 'security officer', 'desk guard', 'runner guard', 'pilot', 'navigator'];
const encounter = blockoutOf(DECK_ESCAPE, NAMES);

const notes: Mark[] = [
  ...SPINE_NOTE_MARKS,
  { kind: 'note', label: 'sign-in log: one never signed out', x: 36.6, z: 55.3 },
  { kind: 'note', label: 'dozing: snores; a noise wakes it', x: 40.2, z: 50.6 },
  { kind: 'note', label: 'coffee machine: loud while it runs', x: 37.2, z: 48.2 },
  { kind: 'note', label: 'comms to the bridge', x: 44.6, z: 53.6 },
  { kind: 'note', label: 'pod corridor: emergency floor lights only', x: 45.6, z: 41.2 },
  { kind: 'note', label: 'glass: lit side sees its reflection, dark side sees in', x: 48.6, z: 44.2 },
  { kind: 'note', label: 'muster station: general alarm by the pods', x: 60.5, z: 41.3 },
  { kind: 'note', label: "captain's chair: back to the wall, eyes on the door", x: 54.2, z: 50.7 },
  { kind: 'note', label: 'a message waiting for the captain', x: 49.6, z: 51 },
  { kind: 'note', label: 'cockpit: lights low, so the window reads', x: 60.6, z: 53.4 }
];

export const BRIDGE_DRAFT: BlockoutPlan = {
  room: { ...SHIP_DECK, walls },
  props: [
    // The ops room: the captain's chair against the cockpit bulkhead, facing the door in; comms on the south wall.
    { label: 'captain’s chair', x: 55.8, z: 52.3, width: 1.3, depth: 1.3, facing: 'west' },
    { label: 'comms console', x: 50.5, z: 53.5, width: 2, depth: 0.8, facing: 'north' },
    // The pod corridor: emergency suits by the pods.
    { label: 'emergency suits', x: 44.5, z: 39.35, width: 2, depth: 0.5, facing: 'south' }
  ],
  actors: encounter.actors,
  marks: [...(encounter.marks ?? []), ...notes],
  focus: { x0: 30, z0: 33, x1: 72, z1: 57 }
};

export const BRIDGE_NOTES = [
  'Builds on draft 1 (the spine, the lift lobby, the washroom). Past the spine: the bridge checkpoint, the ops room, the cockpit forward of it, and a pod corridor along the north of all three.',
  'The bridge checkpoint (9 × 9 m): visitors come in by the bulkhead door and walk past the sign-in desk to the bridge door. The desk sits beside the bridge door, facing the way in: that’s the desk guard’s job.',
  'How you get past it: the desk guard is dozing late in a long shift (it snores, so you can hear it’s safe), and sees nothing until a noise wakes it. The runner makes the bridge’s coffee with its back to the room, the machine loud enough to cover footsteps, then carries it through to the pilot. Your windows: while the machine runs, and while the runner is up front. The danger: the runner walking back, facing the way in, and anything loud enough to wake the desk.',
  'The terminal is the damage-control panel by the bulkhead door, where ships keep them, which is why it can sound a hull breach. It’s dark because the bulkhead frame has no strip. Built (#213) with a strip just inside the door over the walkway, so a woken desk guard (or the runner coming back) sees whoever comes in; the panel’s corner and the spawn stay dark, and a dark seam runs between the doorway’s light and the desk’s.',
  'The ops room (9 × 9 m): its north wall is glass onto the pod corridor, so the bridge watches its pods (and you watch the bridge). The navigator’s console stands against the glass, the navigator facing it while it works; comms on the south wall with a message waiting for the captain; the captain’s chair, empty, against the cockpit bulkhead with its back to the wall and its eyes on the door in.',
  'The cockpit (6 × 9 m), forward behind its own bulkhead and door: the pilot seat and helm at the window, lights low so the window reads. The pilot’s back is to the cockpit door, as in any cockpit, and the door is the only thing behind it. The runner brings the coffee to its left shoulder, the navigator the course to its right.',
  'The pod corridor: the crew’s way to the pods, from the checkpoint’s north-east corner and from the cockpit, lit only by emergency floor lights because nobody works there. Behind the ops room’s glass: from the lit side the navigator mostly sees its own reflection, so it only makes you out close up, while from the dark side you see straight in and can time it. On a hull breach the ops room watches them run past to the pods. The general alarm is the muster station’s, by the pods at the cockpit end: an alien that saw you shoot runs there. The side way round: past the checkpoint, along the dark corridor, hack the alarm, into the cockpit from the side. The loop (checkpoint, ops room, cockpit, corridor) also gives a fight somewhere to go.',
  'On a hull breach the four of them (both guards, the pilot, the navigator) still run for the pods, now through the corridor.'
];

export const BRIDGE_MAP: ShipMap = {
  floors: [
    { name: 'Lower deck', plan: BRIDGE_DRAFT },
    { name: 'Upper deck (the lab)', plan: { room: LAB_ROOM } }
  ]
};
