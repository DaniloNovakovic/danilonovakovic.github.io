import { describe, expect, it } from 'vitest';
import { isSolidAt, LAB_ROOM, REAL_WORLD_CELL, type RealWorldRoom } from '@/game/core/realWorld/labRoom';
import { SHIP_DECK } from '@/game/core/realWorld/shipDeck';
import type { BlockoutPlan } from './blockout';
import { BRIDGE_DRAFT } from './drafts/bridge';
import { SPINE_DRAFT } from './drafts/spine';
import { UPPER_DRAFT } from './drafts/upperDeck';

/**
 * Wall grids are hand-typed strings: a short row, a missing wall or a doubled
 * row only shows up in a screenshot. These checks catch them for every room
 * plan, built or drafted.
 */

const PLANS: Record<string, BlockoutPlan> = {
  'the lab (as built)': { room: LAB_ROOM },
  'the deck (as built)': { room: SHIP_DECK },
  'draft 1 (the spine)': SPINE_DRAFT,
  'draft 2 (the bridge)': BRIDGE_DRAFT,
  'draft 3 (the upper deck)': UPPER_DRAFT
};

/** Nothing typed there: off the end of a row, off the grid, or a space. */
const isVoid = (room: RealWorldRoom, col: number, row: number) => {
  const char = room.walls[row]?.[col];
  return char === undefined || char === ' ';
};

/** Floor cells that open onto nothing: a wall is missing. */
function leaks(room: RealWorldRoom): string[] {
  const found: string[] = [];
  room.walls.forEach((line, row) =>
    [...line].forEach((char, col) => {
      if (char !== '.') return;
      for (const [dc, dr] of [
        [1, 0],
        [-1, 0],
        [0, 1],
        [0, -1]
      ] as const)
        if (isVoid(room, col + dc, row + dr)) found.push(`floor at row ${row}, col ${col} opens onto nothing`);
    })
  );
  return found;
}

/** Things placed in a wall, not on the floor: furniture, draft props, the posts of a round. */
function inWalls(plan: BlockoutPlan): string[] {
  const solid = (x: number, z: number) => isSolidAt(plan.room.walls, x, z, true);
  const at = (x: number, z: number) =>
    `(${x}, ${z}), cell row ${Math.floor(z / REAL_WORLD_CELL)} col ${Math.floor(x / REAL_WORLD_CELL)}`;
  return [
    ...plan.room.furniture.filter(({ x, z }) => solid(x, z)).map(({ kind, x, z }) => `${kind} at ${at(x, z)}`),
    ...(plan.props ?? []).filter(({ x, z }) => solid(x, z)).map(({ label, x, z }) => `${label} at ${at(x, z)}`),
    ...(plan.actors ?? []).flatMap(({ name, posts }) =>
      posts.filter(({ x, z }) => solid(x, z)).map(({ x, z }) => `${name}'s post at ${at(x, z)}`)
    )
  ];
}

describe('room plans', () => {
  for (const [name, plan] of Object.entries(PLANS)) {
    it(`${name}: every floor cell is walled in`, () => {
      expect(leaks(plan.room)).toEqual([]);
    });
    it(`${name}: furniture, props and rounds stand on the floor`, () => {
      expect(inWalls(plan)).toEqual([]);
    });
  }
});
