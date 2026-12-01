import type { EscapePlan } from '@/game/core/realWorld/escape';
import { LAB_ROOM } from '@/game/core/realWorld/labRoom';
import { DECK_ESCAPE } from '@/game/core/realWorld/shipDeck';
import { blockoutOf, type BlockoutPlan, type Mark, type ShipMap } from '../blockout';
import { SPINE_CAMERAS, SPINE_DRAFT, SPINE_NOTE_MARKS } from './spine';

/**
 * Draft 2 for #207 (step 3): the bridge checkpoint (the antechamber as built)
 * and the bridge (the control room as built), on top of draft 1. Both shrink
 * to the crew who work in them. The encounter keeps its pieces: the two
 * guards, the terminal and its hull-breach alarm, the pilot, the navigator,
 * the four pods, the bridge's alarm panel, the seat.
 */

const NORTH = 0;
const WEST = Math.PI / 2;
const SOUTH = Math.PI;
const EAST = -Math.PI / 2;
/** A yaw from (x, z) towards (tx, tz): 0 north, π/2 west. */
const towards = (x: number, z: number, tx: number, tz: number) => Math.atan2(-(tx - x), -(tz - z));

const walls = [...SPINE_DRAFT.room.walls];
// The bridge's pod alcove: four hatches in its north wall.
walls[12] = '#.....#';
walls[13] = '#.....#         #EEEE#';
walls[14] = '#P#A###DDD#######....#';
// The checkpoint (9 × 9 m) between its bulkhead door (west) and the bridge door (east); the bridge past it, the window east.
walls[15] = '#.#####...D#...#.....W';
walls[16] = '#..........P...P.....W';
walls[17] = '##L######P##...#.....W';
walls[18] = ' #........############';
walls[19] = ' ###########';
walls[20] = '';

/** Past the spine: everything east of x 36 and south of z 36 is redrawn. */
const pastTheSpine = ({ x, z }: { x: number; z: number }) => x >= 36 && z >= 36;

const DESK_GUARD = { x: 43.9, z: 52.4 };
const PILOT_SEAT = { x: 60, z: 49.5, look: EAST };

const plan: EscapePlan = {
  ...DECK_ESCAPE,
  room: {
    ...SPINE_DRAFT.room,
    walls,
    furniture: [
      ...SPINE_DRAFT.room.furniture.filter((piece) => !pastTheSpine(piece)),
      // The checkpoint: the sign-in desk beside the bridge door, the guard behind it facing the way in.
      { kind: 'securityDesk', x: 42.3, z: 52.4, facing: 'east' },
      // The bridge: the pilot seat and helm at the window, the navigator's console behind.
      { kind: 'pilotSeat', x: PILOT_SEAT.x, z: PILOT_SEAT.z, facing: 'east' },
      { kind: 'helm', x: 62.3, z: 49.5, facing: 'west' },
      { kind: 'navConsole', x: 58.5, z: 53.4, facing: 'north' }
    ],
    finishes: [
      ...(SPINE_DRAFT.room.finishes ?? []).filter(({ area }) => !pastTheSpine({ x: area.x0, z: area.z0 })),
      { area: { x0: 36, z0: 45, x1: 45, z1: 54 }, finish: 'security' },
      { area: { x0: 48, z0: 42, x1: 63, z1: 54 }, finish: 'bridge' }
    ],
    strips: [
      ...(SPINE_DRAFT.room.strips ?? []).filter((strip) => !pastTheSpine(strip)),
      // The checkpoint: over the desk, where the guard works. The bulkhead end stays dark.
      { x: 43.5, z: 52.5 },
      // The bridge: low, so the window reads. Over the navigator's console, and the helm's instruments.
      { x: 58.5, z: 52.5 },
      { x: 61.5, z: 49.5 }
    ]
  },
  guards: [
    DECK_ESCAPE.guards[0]!,
    DECK_ESCAPE.guards[1]!,
    {
      // The desk guard: signs people in, watches the way in, then the room.
      kind: 'officer',
      route: {
        mode: 'pingPong',
        speed: 1,
        turnSpeed: 1.2,
        posts: [
          { ...DESK_GUARD, wait: 5, look: towards(DESK_GUARD.x, DESK_GUARD.z, 34.5, 49.5) },
          { ...DESK_GUARD, wait: 4, look: NORTH }
        ]
      }
    },
    {
      // The runner: reads the damage-control panel, pours a coffee, and waits at the bridge door to take it in.
      kind: 'officer',
      route: {
        mode: 'pingPong',
        speed: 1,
        turnSpeed: 1.6,
        posts: [
          { x: 37.4, z: 47, wait: 3, look: WEST },
          { x: 44, z: 46.8, wait: 3, look: NORTH },
          { x: 44, z: 49.5, wait: 6, look: EAST }
        ]
      }
    },
    {
      // The pilot, in the pilot seat, eyes on the window.
      kind: 'officer',
      route: { mode: 'pingPong', speed: 1, turnSpeed: 1, posts: [{ ...PILOT_SEAT, wait: 1 }] }
    },
    {
      // The navigator: at its console, then over to the pilot's shoulder with the course.
      kind: 'researcher',
      route: {
        mode: 'pingPong',
        speed: 1,
        turnSpeed: 2,
        posts: [
          { x: 58.5, z: 52.2, wait: 5, look: SOUTH },
          { x: 59.6, z: 51.2, wait: 3, look: EAST }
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
      // On the bridge, on the wall by the door in.
      { id: 'bridge', face: { x: 48.08, y: 1.4, z: 52.5 }, stand: { x: 48.8, z: 52.5 } }
    ]
  },
  bridge: {
    seat: PILOT_SEAT,
    tipped: { x: 59.8, z: 51.6 },
    // In the pod alcove, in front of each hatch, facing it.
    pods: [52.5, 55.5, 58.5, 61.5].map((x) => ({ x, z: 43.4, look: NORTH })),
    crew: [2, 3, 4, 5]
  }
};

const NAMES = ['researcher', 'security officer', 'desk guard', 'runner guard', 'pilot', 'navigator'];
const encounter = blockoutOf(plan, NAMES);

const notes: Mark[] = [
  ...SPINE_NOTE_MARKS.filter((mark) => !pastTheSpine(mark)),
  { kind: 'note', label: 'sign-in log: one never signed out', x: 36.6, z: 55.3 },
  { kind: 'note', label: 'comms to the bridge', x: 44.6, z: 53.6 },
  { kind: 'note', label: "captain's chair: a mug, a photo, a commendation", x: 53.4, z: 47.6 },
  { kind: 'note', label: 'a message waiting for the captain', x: 53.5, z: 52 },
  { kind: 'note', label: 'lights low, so the window reads', x: 56, z: 45.9 },
  { kind: 'note', label: "pod alcove: the bridge crew's own", x: 52, z: 42.6 }
];

export const BRIDGE_DRAFT: BlockoutPlan = {
  room: plan.room,
  props: [
    ...(SPINE_DRAFT.props ?? []).filter((prop) => !pastTheSpine(prop)),
    // The checkpoint: the guards' own kit on the north wall, a coffee station in the corner by the bridge door.
    { label: 'weapon rack', x: 40.5, z: 45.3, width: 2, depth: 0.5, facing: 'south' },
    { label: 'coffee station', x: 44.1, z: 45.4, width: 1.6, depth: 0.7, facing: 'south' },
    // Waiting to be signed in: a bench by the bulkhead door.
    { label: 'visitors’ bench', x: 39.2, z: 53.6, width: 2.2, depth: 0.6, facing: 'north' },
    // The bridge: the captain's chair behind everyone, centred on the window; comms on the south wall.
    { label: 'captain’s chair', x: 53.4, z: 49.5, width: 1.3, depth: 1.3, facing: 'east' },
    { label: 'comms console', x: 53.5, z: 53.5, width: 2, depth: 0.8, facing: 'north' },
    // By the door in, for the bridge crew: emergency suits for the pods.
    { label: 'emergency suits', x: 48.35, z: 46.2, width: 2, depth: 0.5, facing: 'east' }
  ],
  actors: encounter.actors,
  marks: [...(encounter.marks ?? []), ...notes],
  focus: { x0: 30, z0: 36, x1: 69, z1: 57 }
};

export const BRIDGE_NOTES = [
  'Builds on draft 1 (the spine, the lift lobby, the washroom). Past the spine, both rooms shrink to the crew who work in them.',
  'The bridge checkpoint (9 × 9 m): visitors come in by the bulkhead door and walk past the sign-in desk to the bridge door. The desk sits beside the bridge door, facing the way in: that’s the desk guard’s job.',
  'The terminal is the damage-control panel by the bulkhead door, where ships keep them, which is why it can sound a hull breach. It’s dark because the bulkhead frame has no strip.',
  'The runner guard reads the damage-control panel, pours a coffee, and waits at the bridge door to take it in. The guards’ weapon rack on the north wall, a visitors’ bench, a comms panel to the bridge, a sign-in log with one name never signed out.',
  'The bridge (15 × 9 m, plus the pod alcove): the pilot seat and helm at the window; the navigator’s console behind, its round ending at the pilot’s shoulder; the captain’s chair, empty, centred on the window; a comms console with a message waiting for the captain. Lights low so the window reads.',
  'The pods stay the bridge crew’s own, in an alcove off the bridge with emergency suits by the door. On a hull breach the four of them (both guards, the pilot, the navigator) still run for them.'
];

export const BRIDGE_MAP: ShipMap = {
  floors: [
    { name: 'Lower deck', plan: BRIDGE_DRAFT },
    { name: 'Upper deck (the lab)', plan: { room: LAB_ROOM } }
  ]
};
