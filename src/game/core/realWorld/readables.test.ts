import { describe, expect, it } from 'vitest';
import {
  aimedUpstairs,
  isUpstairsScreen,
  operate,
  readSwitch,
  screenOf,
  startEscape,
  stepEscape,
  type Escape
} from './escape';
import { distanceTo, footprintsOf, LAB_ROOM, REAL_WORLD_EYE_HEIGHT, REAL_WORLD_PLAYER_RADIUS } from './labRoom';
import { DECK_ESCAPE as PLAN } from './shipDeck';
import { hasLineOfSight } from './stealth';

const DT = 1 / 30;
const { readables } = PLAN.upstairs;

/** Standing `back` metres north of the page, on its side of whatever it lies on, looking down at it. */
function standingOver(face: { x: number; y: number; z: number }, back: number) {
  const at = { x: face.x, z: face.z - back };
  const pitch = Math.atan2(face.y - REAL_WORLD_EYE_HEIGHT, back);
  // Yaw 0 looks north: he looks south, at the page.
  return { at, view: { x: at.x, y: REAL_WORLD_EYE_HEIGHT, z: at.z, yaw: Math.PI, pitch } };
}

describe('pages left open upstairs (#262, #260)', () => {
  it('has the night watch’s shift journal and the lead’s notebook', () => {
    expect(readables.map(({ id }) => id)).toEqual(['shiftJournal', 'leadNotebook']);
  });

  for (const page of readables) {
    describe(page.id, () => {
      // Where he can stand to read it: clear of the furniture, on the side its top points away from.
      const reader = standingOver(page.face, 1.45);

      it('is in reach from where he can stand, clear of what it lies on', () => {
        const blocked = footprintsOf(LAB_ROOM).some(
          (footprint) => distanceTo(footprint, reader.at.x, reader.at.z) < REAL_WORLD_PLAYER_RADIUS
        );
        expect(blocked).toBe(false);
        expect(aimedUpstairs(PLAN, startEscape(PLAN), reader.view)).toBe(readSwitch(page.id));
      });

      it('leans him in over it: nothing to pick, only to read; not offered again while he reads', () => {
        const reading = operate(PLAN, startEscape(PLAN), readSwitch(page.id));
        expect(reading.screen).toBe(readSwitch(page.id));
        expect(isUpstairsScreen(reading.screen)).toBe(true);
        expect(screenOf(PLAN, reading.screen)?.choices).toEqual([]);
        expect(aimedUpstairs(PLAN, reading, reader.view)).toBeNull();
      });

      it('keeps him over it while he stands there, and lets him go once he walks off', () => {
        let escape: Escape = operate(PLAN, startEscape(PLAN), readSwitch(page.id));
        for (let t = 0; t < 2; t += DT) escape = stepEscape(PLAN, escape, null, DT, [], reader.at);
        expect(escape.screen).toBe(readSwitch(page.id));
        escape = stepEscape(PLAN, escape, null, DT, [], { x: page.face.x, z: page.face.z - 4 });
        expect(escape.screen).toBeNull();
      });

      it('is out of the corridor cameras’ sight, and so is whoever reads it, even with every door open', () => {
        for (const { lens } of PLAN.upstairs.cameras) {
          expect(hasLineOfSight(LAB_ROOM, true, lens, page.face)).toBe(false);
          expect(hasLineOfSight(LAB_ROOM, true, lens, reader.at)).toBe(false);
        }
      });
    });
  }

  it('does nothing for a page that isn’t there', () => {
    const escape = startEscape(PLAN);
    expect(operate(PLAN, escape, readSwitch('nothing'))).toBe(escape);
  });
});
