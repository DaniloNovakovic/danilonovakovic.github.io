import type { EscapePlan } from '@/game/core/realWorld/escape';
import { LAB_ROOM } from '@/game/core/realWorld/labRoom';
import { DECK_ESCAPE } from '@/game/core/realWorld/shipDeck';
import { blockoutOf, type BlockoutPlan, type Mark, type ShipMap } from '../blockout';
import { SPINE_CAMERAS, SPINE_DRAFT, SPINE_NOTE_MARKS } from './spine';

/**
 * Draft 2 for #207 (step 3): the bridge checkpoint (the antechamber as built)
 * and the bridge (the control room as built), on top of draft 1. The bridge
 * splits in two: the ops room, and the cockpit forward of it behind its own
 * bulkhead, the way ships build them. A pod corridor runs along the north of
 * both, from the checkpoint to the cockpit: the crew's way to the pods, and
 * the side way round. The encounter keeps its pieces: the two guards, the
 * terminal and its hull-breach alarm, the pilot, the navigator, the four pods,
 * the bridge's alarm panel, the seat.
 */

const NORTH = 0;
const EAST = -Math.PI / 2;
/** A yaw from (x, z) towards (tx, tz): 0 north, π/2 west. */
const towards = (x: number, z: number, tx: number, tz: number) => Math.atan2(-(tx - x), -(tz - z));

const walls = [...SPINE_DRAFT.room.walls];
// The pod corridor: four pod hatches in its north wall; the muster station's alarm panel at the cockpit end.
walls[12] = walls[12]!.slice(0, 9) + '     ##EEEE###';
walls[13] = walls[13]!.slice(0, 9) + '    #........#';
// Into it: from the checkpoint's north-east corner, and from the cockpit. Between it and the ops room, glass:
// the ops room watches the pods (new rule: a glass wall stops feet, not sight).
walls[14] = '#P######DD####P#WWW##P#';
// The checkpoint (9 × 9 m) between its bulkhead door (west) and the bridge door (east);
// the ops room past it; the cockpit forward of that, behind its own bulkhead and door; the window east.
walls[15] = '#.#####...D#...#...#..W';
walls[16] = '#..........P...P...P..W';
walls[17] = '##L######P##...#...#..W';
walls[18] = ' #........#############';
walls[19] = ' ###########';
walls[20] = '';

/** Past the spine: everything east of x 36 and south of z 36 is redrawn. */
const pastTheSpine = ({ x, z }: { x: number; z: number }) => x >= 36 && z >= 36;

const DESK_GUARD = { x: 43.9, z: 52.4 };
const PILOT_SEAT = { x: 63.4, z: 49.5, look: EAST };
/** The cockpit door, and the bridge door: where rounds pass through. */
const COCKPIT_DOOR = { x: 58.5, z: 49.5 };
const BRIDGE_DOOR = { x: 46.5, z: 49.5 };

const plan: EscapePlan = {
  ...DECK_ESCAPE,
  room: {
    ...SPINE_DRAFT.room,
    walls,
    furniture: [
      ...SPINE_DRAFT.room.furniture.filter((piece) => !pastTheSpine(piece)),
      // The checkpoint: the sign-in desk beside the bridge door, the guard behind it facing the way in.
      { kind: 'securityDesk', x: 42.3, z: 52.4, facing: 'east' },
      // The ops room: the navigator's console against the glass, its back to the room while it works, looking out at the pods.
      { kind: 'navConsole', x: 52.5, z: 45.7, facing: 'south' },
      // The cockpit: the pilot seat and helm at the window, the cockpit door behind, as in any cockpit.
      { kind: 'pilotSeat', x: PILOT_SEAT.x, z: PILOT_SEAT.z, facing: 'east' },
      { kind: 'helm', x: 65.3, z: 49.5, facing: 'west' }
    ],
    finishes: [
      ...(SPINE_DRAFT.room.finishes ?? []).filter(({ area }) => !pastTheSpine({ x: area.x0, z: area.z0 })),
      { area: { x0: 36, z0: 45, x1: 45, z1: 54 }, finish: 'security' },
      { area: { x0: 48, z0: 45, x1: 57, z1: 54 }, finish: 'bridge' },
      { area: { x0: 60, z0: 45, x1: 66, z1: 54 }, finish: 'bridge' }
    ],
    strips: [
      ...(SPINE_DRAFT.room.strips ?? []).filter((strip) => !pastTheSpine(strip)),
      // The checkpoint: over the desk, where the guard works. The bulkhead end stays dark.
      { x: 43.5, z: 52.5 },
      // The ops room: over the navigator's console and the comms console, where the work is.
      { x: 52.5, z: 46.5 },
      { x: 50.5, z: 52.5 },
      // The cockpit: only the helm's instruments, so the window reads. The pod corridor: none (emergency floor lights).
      { x: 64.5, z: 49.5 }
    ]
  },
  guards: [
    DECK_ESCAPE.guards[0]!,
    DECK_ESCAPE.guards[1]!,
    {
      // The desk guard: late in a long shift, dozing at the desk, chin on its chest, facing the way in.
      // Asleep it sees nothing; a noise wakes it (new rule: a dozing post), and then it watches the way in.
      kind: 'officer',
      route: {
        mode: 'pingPong',
        speed: 1,
        turnSpeed: 1.2,
        posts: [{ ...DESK_GUARD, wait: 1, look: towards(DESK_GUARD.x, DESK_GUARD.z, 34.5, 49.5) }]
      }
    },
    {
      // The runner: makes the bridge's coffee (back to the room, the machine loud), carries it through
      // the ops room to the pilot, and comes back for the next one.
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
      // The navigator: at its console, facing the glass; then through to the pilot's shoulder with the course.
      kind: 'researcher',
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
    ...DECK_ESCAPE.checkpoints.filter(({ id }) => id !== 'antechamber'),
    // Into the checkpoint: in the dark corner just inside the bulkhead door, out of the desk's look.
    { id: 'antechamber', rank: 4, area: { x0: 36, z0: 45, x1: 45, z1: 54 }, spawn: { x: 37.4, z: 52.6 } }
  ],
  hack: {
    ...DECK_ESCAPE.hack,
    cameras: SPINE_CAMERAS,
    terminals: [
      DECK_ESCAPE.hack.terminals[0]!,
      // The damage-control panel by the bulkhead door, as ships keep them: the hull-breach alarm, and the alarm system.
      { id: 'antechamber', face: { x: 36.08, y: 1.3, z: 46.4 }, choices: ['breach', 'alarm'] }
    ]
  },
  alarm: {
    panels: [
      ...DECK_ESCAPE.alarm.panels.filter(({ id }) => id !== 'bridge'),
      // The muster station: the general alarm by the pods, at the cockpit end of the pod corridor.
      { id: 'bridge', face: { x: 61.5, y: 1.4, z: 39.08 }, stand: { x: 61.5, z: 39.8 } }
    ]
  },
  bridge: {
    seat: PILOT_SEAT,
    tipped: { x: 61.6, z: 52 },
    // In the pod corridor, in front of each hatch, facing it.
    pods: [49.5, 52.5, 55.5, 58.5].map((x) => ({ x, z: 40.4, look: NORTH })),
    crew: [2, 3, 4, 5]
  }
};

const NAMES = ['researcher', 'security officer', 'desk guard', 'runner guard', 'pilot', 'navigator'];
const encounter = blockoutOf(plan, NAMES);

const notes: Mark[] = [
  ...SPINE_NOTE_MARKS.filter((mark) => !pastTheSpine(mark)),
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
  room: plan.room,
  props: [
    ...(SPINE_DRAFT.props ?? []).filter((prop) => !pastTheSpine(prop)),
    // The checkpoint: the guards' own kit and a coffee station on the north wall.
    { label: 'weapon rack', x: 38, z: 45.3, width: 2, depth: 0.5, facing: 'south' },
    { label: 'coffee station', x: 41.2, z: 45.4, width: 1.6, depth: 0.7, facing: 'south' },
    // Waiting to be signed in: a bench by the bulkhead door.
    { label: 'visitors’ bench', x: 39.2, z: 53.6, width: 2.2, depth: 0.6, facing: 'north' },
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
  'The terminal is the damage-control panel by the bulkhead door, where ships keep them, which is why it can sound a hull breach. It’s dark because the bulkhead frame has no strip.',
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
