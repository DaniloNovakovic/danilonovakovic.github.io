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
 * Built in #214: the glass, the captain's chair, the comms console and the
 * emergency suits. With two calls Danilo made while building: the pod
 * corridor's emergency floor lights are small pools along the glass (so the
 * ops room makes out only whoever's up against it), and through glass a full
 * look can't catch: the alien goes round to look. Nothing here is left to
 * build: the draft is the deck as built, with the notes that explain it.
 *
 * Built in #224: the coffee machine, loud while it runs. With one call Danilo
 * made while building: aliens hear no footsteps, so the machine covers any
 * noise near it instead (a can dropped by it doesn't wake the desk guard).
 */

const NAMES = ['researcher', 'security officer', 'desk guard', 'runner guard', 'pilot', 'navigator'];
const encounter = blockoutOf(DECK_ESCAPE, NAMES);

const notes: Mark[] = [
  ...SPINE_NOTE_MARKS,
  { kind: 'note', label: 'sign-in log: one never signed out', x: 36.6, z: 55.3 },
  { kind: 'note', label: 'dozing: snores; a noise wakes it', x: 40.2, z: 50.6 },
  { kind: 'note', label: 'comms to the bridge', x: 44.6, z: 53.6 },
  { kind: 'note', label: 'pod corridor: emergency floor lights only, along the glass', x: 45.6, z: 41.2 },
  { kind: 'note', label: 'glass: lit side sees its reflection, dark side sees in', x: 48.6, z: 44.2 },
  { kind: 'note', label: 'muster station: general alarm by the pods', x: 60.5, z: 41.3 },
  { kind: 'note', label: "captain's chair: back to the wall, eyes on the door", x: 54.2, z: 50.7 },
  { kind: 'note', label: 'a message waiting for the captain', x: 49.6, z: 51 },
  { kind: 'note', label: 'cockpit: lights low, so the window reads', x: 60.6, z: 53.4 }
];

export const BRIDGE_DRAFT: BlockoutPlan = {
  room: SHIP_DECK,
  actors: encounter.actors,
  marks: [...(encounter.marks ?? []), ...notes],
  focus: { x0: 30, z0: 33, x1: 72, z1: 57 }
};

export const BRIDGE_NOTES = [
  'Builds on draft 1 (the spine, the lift lobby, the washroom). Past the spine: the bridge checkpoint, the ops room, the cockpit forward of it, and a pod corridor along the north of all three.',
  'The bridge checkpoint (9 × 9 m): visitors come in by the bulkhead door and walk past the sign-in desk to the bridge door. The desk sits beside the bridge door, facing the way in: that’s the desk guard’s job.',
  'How you get past it: the desk guard is dozing late in a long shift (it snores, so you can hear it’s safe), and sees nothing until a noise wakes it. The runner makes the bridge’s coffee with its back to the room, the machine loud enough to drown out any noise near it, then carries it through to the pilot. Your windows: while the machine runs, and while the runner is up front. The danger: the runner walking back, facing the way in, and anything loud enough to wake the desk.',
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
