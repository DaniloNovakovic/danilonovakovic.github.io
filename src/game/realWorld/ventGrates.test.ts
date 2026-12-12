// @vitest-environment happy-dom
import { Mesh, Raycaster, Vector3, type Object3D } from 'three';
import { describe, expect, it } from 'vitest';
import { cellAt, floorGrateCentre, LAB_ROOM, SHIP_DECK, toRoom } from '@/game/core/realWorld';
import { buildRoom } from './buildRoom';

/**
 * Looking down through the duct's floor grates (#254): the bolted one over
 * the corridor, where the researcher walks past, and the one you pry off over
 * the storeroom. Both rooms built as the game builds them; from just under
 * each grate, straight down, the first solid thing must be the deck's floor.
 * A floor, a ceiling or anything else left across the shaft shuts the view.
 */

const lab = buildRoom(LAB_ROOM, true);
const deck = buildRoom(SHIP_DECK, true, { lights: false });
const world = [lab.root, lab.always, deck.root, deck.always];
for (const root of world) root.updateMatrixWorld(true);

/** Drawn, and not a light's pool or glow laid flat over something (they hide nothing). */
const blocksView = (object: Object3D) => {
  for (let at: Object3D | null = object; at; at = at.parent) if (!at.visible) return false;
  return !object.userData.noInk;
};

/** What a look straight down from just under `grate` hits first: what it is, and how high. */
function firstBelow(grate: 'g' | 'o') {
  const vent = LAB_ROOM.vent!;
  const centre = floorGrateCentre(vent, grate)!;
  // In the world: the vent is built in the lab's coordinates, placed at the lab's offset (the origin).
  const from = new Vector3(centre.x, vent.floor - 0.1, centre.z);
  const hits = new Raycaster(from, new Vector3(0, -1, 0))
    .intersectObjects(world, true)
    .filter(({ object }) => object instanceof Mesh && blocksView(object));
  return { hit: hits[0], centre };
}

describe('the vent grates look down into the room below (#254)', () => {
  const deckFloor = SHIP_DECK.offset!.y;
  for (const [grate, below] of [
    ['g', 'the corridor, under the bolted grate'],
    ['o', 'the storeroom, under the grate that pries off']
  ] as const) {
    it(`nothing solid between the grate and ${below}`, () => {
      const { hit, centre } = firstBelow(grate);
      expect(hit, 'something under the grate').toBeDefined();
      expect(hit.point.y, 'the first thing under the grate is the deck floor').toBeCloseTo(deckFloor, 1);
      // And that floor is the deck's own, open floor.
      const floor = toRoom(SHIP_DECK, { x: centre.x, y: 0, z: centre.z });
      expect(cellAt(SHIP_DECK.walls, floor.x, floor.z)).toBe('.');
    });
  }

  it("the lab's floor is still whole round the grates", () => {
    // A step off each grate's edge, the floor's there.
    for (const grate of ['g', 'o'] as const) {
      const centre = floorGrateCentre(LAB_ROOM.vent!, grate)!;
      const from = new Vector3(centre.x + 1.2, 0.1, centre.z);
      const hit = new Raycaster(from, new Vector3(0, -1, 0)).intersectObject(lab.root, true)[0];
      expect(hit?.point.y).toBeCloseTo(0, 2);
    }
  });
});
