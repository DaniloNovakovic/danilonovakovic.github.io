import { describe, expect, it } from 'vitest';
import type { Point3 } from './aim';
import type { Floor } from './freightLift';
import { isSolidAt, NEIGHBOURS, REAL_WORLD_CELL, unlocked, type CellCenter, type RealWorldRoom } from './labRoom';
import { DECK_ESCAPE as PLAN } from './shipDeck';
import { hasLineOfSight } from './stealth';
import { usablesOf, usedFacesOn, type Usable } from './usables';
import { inRib, wallRibs, type WallRib } from './wallRibs';

/**
 * Nothing usable hides behind a pillar (#271): on every floor, each terminal,
 * panel and switch is in view from a way into its room. A clear look from
 * just inside one of the room's doorways to just in front of its face: no
 * wall, nothing tall, no rib up the wall in the way, and not so far round to
 * the side that its face is edge-on.
 */

/** Doors: each opens onto the floor either side of it, where the ways in are. */
const DOORS = new Set(['P', 'A', 'S', 'L', 'D', 'F']);
/** Standing this far in from a doorway's edge, a step into the room. */
const STEP_IN = 0.6;
/** Further round to the side of a face than this, it's edge-on: not in view, only passed. */
const EDGE_ON = (75 * Math.PI) / 180;
/** Looked at just this far in front of its face on a wall. */
const IN_FRONT = 0.2;
/** Off a wall (a screen on a cabinet, a button on a desk), this far towards whoever looks: clear of what it's on. */
const OFF_WALL_IN_FRONT = 0.6;

/** Things used that needn't be in view from a way in, each with why. None today. */
const EXCEPTIONS: Readonly<Record<string, string>> = {};

/** Every way in: just inside each doorway, on each side of it that's floor. */
function waysIn(room: RealWorldRoom): CellCenter[] {
  const ways: CellCenter[] = [];
  room.walls.forEach((row, zi) =>
    [...row].forEach((char, xi) => {
      if (!DOORS.has(char)) return;
      for (const [dx, dz] of NEIGHBOURS) {
        if (room.walls[zi + dz]?.[xi + dx] !== '.') continue;
        ways.push({
          x: (xi + 0.5 + dx / 2) * REAL_WORLD_CELL + dx * STEP_IN,
          z: (zi + 0.5 + dz / 2) * REAL_WORLD_CELL + dz * STEP_IN
        });
      }
    })
  );
  return ways;
}

/** The way out of the wall a face on one looks, or null for one that isn't on a wall (a desk's button, a seat). */
function outOfWall(room: RealWorldRoom, { x, z }: Point3): readonly [number, number] | null {
  return NEIGHBOURS.find(([dx, dz]) => isSolidAt(room.walls, x - dx * 0.2, z - dz * 0.2)) ?? null;
}

/** Whether `face` is in view from `from`: a clear look to just in front of it, and not edge-on. */
function inViewFrom(room: RealWorldRoom, ribs: readonly WallRib[], face: Point3, from: CellCenter): boolean {
  const out = outOfWall(room, face);
  const away = Math.hypot(from.x - face.x, from.z - face.z);
  const [dx, dz] = out ?? [(from.x - face.x) / away, (from.z - face.z) / away];
  const ahead = out ? IN_FRONT : OFF_WALL_IN_FRONT;
  const target = { x: face.x + dx * ahead, z: face.z + dz * ahead };
  if (out && Math.acos(((from.x - face.x) * dx + (from.z - face.z) * dz) / away) > EDGE_ON) return false;
  if (!hasLineOfSight(room, true, from, target)) return false;
  const steps = Math.ceil(Math.hypot(target.x - from.x, target.z - from.z) / 0.05);
  for (let i = 0; i <= steps; i++) {
    const x = from.x + ((target.x - from.x) * i) / steps;
    const z = from.z + ((target.z - from.z) * i) / steps;
    if (ribs.some((rib) => inRib(rib, x, z))) return false;
  }
  return true;
}

/** Each floor as Danilo can walk it, every locked door open: the plan, and its ways in as drawn. */
const FLOORS: Readonly<Record<Floor, { plan: RealWorldRoom; room: RealWorldRoom }>> = {
  deck: { plan: PLAN.room, room: unlocked(PLAN.room, 'LAF') },
  upper: { plan: PLAN.upstairs.room, room: unlocked(PLAN.upstairs.room, 'DF') }
};

/** What on its floor isn't in view from any way in, as its ribs stand. */
function hidden(ribsOf: (floor: Floor) => readonly WallRib[]): string[] {
  return usablesOf(PLAN)
    .filter(({ floor, face }: Usable) => {
      const { plan, room } = FLOORS[floor];
      return !waysIn(plan).some((way) => inViewFrom(room, ribsOf(floor), face, way));
    })
    .map(({ id }) => id);
}

/** The ribs as built: clear of everything used on the floor's walls. */
const builtRibs = (floor: Floor) => wallRibs(FLOORS[floor].plan, usedFacesOn(PLAN, floor));

describe('nothing usable hides behind a pillar (#271)', () => {
  it('has every terminal, panel and switch in view from a way into its room, on every floor', () => {
    expect(hidden(builtRibs).filter((id) => !(id in EXCEPTIONS))).toEqual([]);
  });

  it('lists only exceptions that are still hidden, each with its reason', () => {
    const stillHidden = hidden(builtRibs);
    for (const [id, reason] of Object.entries(EXCEPTIONS)) {
      expect(stillHidden).toContain(id);
      expect(reason.length).toBeGreaterThan(10);
    }
  });

  it('puts no rib up the wall in front of anything used', () => {
    for (const floor of ['deck', 'upper'] as const) {
      const ribs = builtRibs(floor);
      for (const face of usedFacesOn(PLAN, floor)) {
        expect(ribs.some((rib) => Math.hypot(rib.x - face.x, rib.z - face.z) < 0.6)).toBe(false);
      }
    }
  });

  it('fails with the pillar put back: a rib on the checkpoint wall in front of its damage-control panel', () => {
    const anyRibs = (floor: Floor) => wallRibs(FLOORS[floor].plan);
    expect(hidden(anyRibs)).toContain('terminal antechamber');
  });
});
