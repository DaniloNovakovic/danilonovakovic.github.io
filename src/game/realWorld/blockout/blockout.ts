import type { EscapePlan } from '@/game/core/realWorld/escape';
import { REAL_WORLD_CELL, type Area, type Facing, type RealWorldRoom } from '@/game/core/realWorld/labRoom';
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
  /** The part of the plan this draft is about, in room coordinates: what "focus" zooms to. */
  focus?: Area;
}

/**
 * A ship's floors, drawn on one frame (the world's coordinates, each room
 * placed by its `offset`), so switching floors keeps everything lined up, like
 * a game's map.
 */
export interface ShipMap {
  floors: readonly Floor[];
}

export interface Floor {
  name: string;
  plan: BlockoutPlan;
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

/** Where a room's plan sits in the world (its north-west corner). */
export const offsetOf = (room: RealWorldRoom) => ({ x: room.offset?.x ?? 0, z: room.offset?.z ?? 0 });

export const shifted = (area: Area, by: { x: number; z: number }): Area => ({
  x0: area.x0 + by.x,
  z0: area.z0 + by.z,
  x1: area.x1 + by.x,
  z1: area.z1 + by.z
});

/** What a plan covers, in the world's coordinates. */
function extentOf(plan: BlockoutPlan): Area {
  const cols = Math.max(...plan.room.walls.map((row) => row.length));
  const size = { x0: 0, z0: 0, x1: cols * REAL_WORLD_CELL, z1: plan.room.walls.length * REAL_WORLD_CELL };
  return shifted(size, offsetOf(plan.room));
}

/** The frame every floor of `map` is drawn in: all of them, with a cell's margin. */
export function frameOf(map: ShipMap): Area {
  const extents = map.floors.map(({ plan }) => extentOf(plan));
  return {
    x0: Math.min(...extents.map((area) => area.x0)) - REAL_WORLD_CELL,
    z0: Math.min(...extents.map((area) => area.z0)) - REAL_WORLD_CELL,
    x1: Math.max(...extents.map((area) => area.x1)) + REAL_WORLD_CELL,
    z1: Math.max(...extents.map((area) => area.z1)) + REAL_WORLD_CELL
  };
}

/** A plan's `focus`, in the world's coordinates. */
export const focusOf = (plan: BlockoutPlan): Area | null =>
  plan.focus ? shifted(plan.focus, offsetOf(plan.room)) : null;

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
  actors.push({ name: 'drone round', posts: [plan.drones.corridor, ...plan.drones.round, plan.drones.corridor] });
  actors.push({ name: 'drone to the lift', posts: [plan.drones.corridor, ...plan.drones.errand.toLift] });
  return { room: plan.room, actors, marks };
}
