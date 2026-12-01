import type { EscapePlan } from '@/game/core/realWorld/escape';
import type { Area, Facing, RealWorldRoom } from '@/game/core/realWorld/labRoom';
import type { Post } from '@/game/core/realWorld/patrol';

/**
 * A blockout: a room plan drawn top-down for designing and reviewing spaces
 * (#207), before anything is built in 3D. It draws the game's own room data,
 * so an approved draft is the build input: its `room` is a real
 * `RealWorldRoom`, and the rest says what the room data can't yet.
 *
 * Coordinates are the room's own (metres, north at the top, a cell is 3 m).
 */
export interface BlockoutPlan {
  room: RealWorldRoom;
  /** Pieces the game has no `FurnitureKind` for yet, drawn as labelled boxes until they get one. */
  props?: readonly DraftProp[];
  /** Who walks the room: each one's round, as the posts it stops at. */
  actors?: readonly Actor[];
  /** The encounter's points and anything else worth pinning: cameras, consoles, pods, notes. */
  marks?: readonly Mark[];
  /** Rooms on another floor, drawn faint over this one, placed by their `offset` relative to this room's. */
  ghosts?: readonly Ghost[];
  /** Crop to this part of the plan; the whole plan (and its ghosts) without it. */
  view?: Area;
}

export interface DraftProp {
  label: string;
  x: number;
  z: number;
  /** Across its front. */
  width: number;
  /** Front to back. */
  depth: number;
  facing: Facing;
}

export interface Actor {
  name: string;
  posts: readonly Post[];
}

export type MarkKind = 'camera' | 'console' | 'alarm' | 'checkpoint' | 'pod' | 'seat' | 'dock' | 'note';

export interface Mark {
  kind: MarkKind;
  label: string;
  x: number;
  z: number;
  /** Which way it faces (a camera's look), as a yaw: 0 north, π/2 west. */
  look?: number;
}

export interface Ghost {
  room: RealWorldRoom;
  label: string;
}

/**
 * The encounter in an `EscapePlan` as a blockout: the aliens' rounds, the
 * cameras, consoles, alarm panels, checkpoints, the drones' docks, the pods
 * and the pilot seat. `names` labels the aliens in the plan's `guards` order.
 */
export function blockoutOf(plan: EscapePlan, names: readonly string[] = []): BlockoutPlan {
  const marks: Mark[] = [
    ...plan.hack.cameras.map(({ id, lens, look }) => ({
      kind: 'camera' as const,
      label: `camera ${id}`,
      x: lens.x,
      z: lens.z,
      look
    })),
    ...plan.hack.terminals.map(({ id, face }) => ({
      kind: 'console' as const,
      label: `terminal ${id}`,
      x: face.x,
      z: face.z
    })),
    { kind: 'console', label: 'PA panel', x: plan.breakTime.panel.x, z: plan.breakTime.panel.z },
    ...plan.alarm.panels.map(({ id, face }) => ({
      kind: 'alarm' as const,
      label: `alarm ${id}`,
      x: face.x,
      z: face.z
    })),
    ...plan.checkpoints.map(({ id, spawn }) => ({ kind: 'checkpoint' as const, label: id, x: spawn.x, z: spawn.z })),
    ...plan.drones.docks.map(({ x, z }, index) => ({ kind: 'dock' as const, label: `drone ${index + 1}`, x, z })),
    ...plan.bridge.pods.map(({ x, z }, index) => ({ kind: 'pod' as const, label: `pod ${index + 1}`, x, z })),
    { kind: 'seat', label: 'pilot seat', x: plan.bridge.seat.x, z: plan.bridge.seat.z }
  ];
  const actors: Actor[] = plan.guards.map((guard, index) => ({
    name: names[index] ?? `${guard.kind} ${index + 1}`,
    posts: guard.route.posts
  }));
  actors.push({ name: 'drone round', posts: plan.drones.beat.posts });
  return { room: plan.room, actors, marks };
}
