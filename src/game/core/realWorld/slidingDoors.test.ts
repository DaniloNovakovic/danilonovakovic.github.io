import { describe, expect, it } from 'vitest';
import { startEscape } from './escape';
import { startExplorer, stepExplorer, type Explorer } from './explorer';
import type { Floor } from './freightLift';
import type { Opened } from './interactions';
import {
  autoDoorOpen,
  autoDoorsOf,
  cellAt,
  findCells,
  isSolidAt,
  LAB_ROOM,
  NEIGHBOURS,
  REAL_WORLD_CELL as CELL,
  REAL_WORLD_PLAYER_RADIUS,
  type AutoDoor,
  type RealWorldRoom
} from './labRoom';
import { DECK_ESCAPE, SHIP_DECK } from './shipDeck';
import { doorOpenersOn } from './slidingDoors';

/**
 * Doors (#259): every floor's sliding doors (`P`) open for whoever walks up to
 * them, by one rule, and no door on the ship can be walked through while it's
 * shut. The research floor's doors once stayed shut, and you walked through them.
 */

const DT = 1 / 60;
const FLOORS: ReadonlyArray<readonly [Floor, RealWorldRoom]> = [
  ['upper', LAB_ROOM],
  ['deck', SHIP_DECK]
];
/** Nothing opened: every locked door shut, on both floors. */
const NOTHING_OPEN: Opened = { grate: false, dropGrate: false, serviceDoor: false, lift: null };
const escape = startEscape(DECK_ESCAPE);

const standingAt = (room: RealWorldRoom, x: number, z: number): Explorer => ({
  ...startExplorer(room),
  walker: { x, z, vx: 0, vz: 0 }
});

/** Walk straight from (x, z) towards `to` for `seconds`, `check`ing every frame. */
function walk(
  start: Explorer,
  to: { x: number; z: number },
  seconds: number,
  check: (explorer: Explorer) => void = () => {}
): Explorer {
  let explorer = start;
  const yaw = Math.atan2(-(to.x - start.walker.x), -(to.z - start.walker.z));
  for (let t = 0; t < seconds; t += DT) {
    explorer = stepExplorer(explorer, { forward: 1, strafe: 0, yaw }, DT, NOTHING_OPEN);
    check(explorer);
  }
  return explorer;
}

/** Whether a body at the walker's spot touches the door itself, as it stands shut across its cell. */
function touches(door: AutoDoor, { x, z }: { x: number; z: number }) {
  const across = door.alongZ ? z - door.z : x - door.x;
  const side = door.alongZ ? x - door.x : z - door.z;
  return Math.abs(across) < 0.15 + REAL_WORLD_PLAYER_RADIUS && Math.abs(side) < CELL / 2;
}

/**
 * Where to start a walk through `door`, and where to walk to: either side of
 * it along its way through, just out of its reach (so it starts shut), clear
 * of the furniture by the doorway.
 */
const START = 2.4;
function waysThrough(room: RealWorldRoom, door: AutoDoor) {
  const [dx, dz] = door.alongZ ? [0, 1] : [1, 0];
  const at = (step: number) => ({ x: door.x + dx * step, z: door.z + dz * step });
  return [
    { from: at(-START), to: at(CELL) },
    { from: at(START), to: at(-CELL) }
  ].filter(({ from, to }) => !isSolidAt(room.walls, from.x, from.z) && !isSolidAt(room.walls, to.x, to.z));
}

describe('sliding doors (#259)', () => {
  it('the research floor has its sliding doors: the gowning room, the service chase (#263), the analysis room, the store, the office', () => {
    expect(autoDoorsOf(LAB_ROOM.walls)).toHaveLength(5);
  });

  it("each of the research floor's sliding doors is shut with nobody upstairs", () => {
    // Danilo still down on the deck, the drone asleep on its dock.
    const openers = doorOpenersOn('upper', escape, startExplorer(SHIP_DECK));
    for (const door of autoDoorsOf(LAB_ROOM.walls)) expect(autoDoorOpen(door, openers)).toBe(false);
  });

  it('opens for the drone on its errand upstairs, wherever it is', () => {
    const door = autoDoorsOf(LAB_ROOM.walls)[0];
    const errand = { floor: 'upper' as const, patrol: { x: door.x, z: door.z, yaw: 0, moving: true } };
    const withDrone = { ...escape, errand: errand as unknown as typeof escape.errand };
    expect(autoDoorOpen(door, doorOpenersOn('upper', withDrone, startExplorer(SHIP_DECK)))).toBe(true);
    // Not the deck's: it isn't down there.
    expect(doorOpenersOn('deck', withDrone, startExplorer(LAB_ROOM))).not.toContainEqual(errand.patrol);
  });

  for (const [floor, room] of FLOORS) {
    describe(`on the ${floor === 'deck' ? 'deck' : 'research floor'}`, () => {
      for (const door of autoDoorsOf(room.walls)) {
        it(`the sliding door at (${door.x}, ${door.z}) opens as Danilo walks up, and he walks through it open`, () => {
          const ways = waysThrough(room, door);
          expect(ways.length).toBeGreaterThan(0);
          for (const { from, to } of ways) {
            let touched = false;
            const end = walk(standingAt(room, from.x, from.z), to, 2.5, (explorer) => {
              if (!touches(door, explorer.walker)) return;
              touched = true;
              // Never shut while any of him is in it.
              expect(autoDoorOpen(door, doorOpenersOn(floor, escape, explorer))).toBe(true);
            });
            expect(touched).toBe(true);
            // Through it, to the far side.
            const across = (p: { x: number; z: number }) => (door.alongZ ? p.z - door.z : p.x - door.x);
            expect(Math.sign(across(end.walker))).toBe(Math.sign(across(to)));
          }
        });
      }

      const locked = [...'SLAFD'].flatMap((char) => findCells(room.walls, char).map((cell) => ({ char, ...cell })));
      for (const door of locked) {
        it(`the shut ${door.char} door at (${door.x}, ${door.z}) stops him`, () => {
          for (const [dx, dz] of NEIGHBOURS) {
            const from = { x: door.x + dx * CELL, z: door.z + dz * CELL };
            if (isSolidAt(room.walls, from.x, from.z)) continue;
            const beyond = { x: door.x - dx * CELL, z: door.z - dz * CELL };
            walk(standingAt(room, from.x, from.z), beyond, 2.5, (explorer) => {
              expect(cellAt(room.walls, explorer.walker.x, explorer.walker.z)).not.toBe(door.char);
            });
          }
        });
      }
    });
  }
});
