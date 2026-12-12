import { describe, expect, it } from 'vitest';
import type { View } from './aim';
import { operate, shoot, startEscape, stepEscape, type Escape } from './escape';
import { REAL_WORLD_EYE_HEIGHT, type CellCenter } from './labRoom';
import { DECK_ESCAPE as PLAN } from './shipDeck';
import { lightAt, noticeRate } from './stealth';
import { isRaised } from './shipAlert';

/**
 * The ops room's glass onto the pod corridor, and the corridor's emergency
 * floor lights (#214): from the lit ops room the navigator makes out only
 * whoever's up against the glass, in a floor light's pool; seen through it,
 * nobody's caught on the spot, it has to go round.
 */

const DT = 1 / 30;
const NORTH = 0;
const NAVIGATOR = PLAN.bridge.crew[3];
const navigator = (escape: Escape) => escape.guards[NAVIGATOR];
/** In the pod corridor, up against the glass, in front of the navigator's console. */
const AGAINST_THE_GLASS = { x: 52.5, z: 41.4 };
/** Across the corridor from it, along the pods' wall. */
const BY_THE_PODS = { x: 52.5, z: 39.6 };

/** At its console, facing the glass. */
const atConsole = () => {
  const { patrol } = navigator(startEscape(PLAN));
  return { x: patrol.x, z: patrol.z, yaw: patrol.yaw };
};

/** Step the deck `seconds` on with Danilo at `at`, or until `until`. */
function run(escape: Escape, at: CellCenter | null, seconds: number, until?: (escape: Escape) => boolean) {
  let now = escape;
  for (let t = 0; t < seconds - 1e-9 && !now.caught && !until?.(now); t += DT) now = stepEscape(PLAN, now, at, DT);
  return now;
}

describe('the ops room’s glass and the pod corridor (#214)', () => {
  it('lets the navigator make him out up against the glass, in a floor light, and not along the pods’ wall', () => {
    expect(lightAt(PLAN.room, AGAINST_THE_GLASS.x, AGAINST_THE_GLASS.z)).toBeGreaterThan(0.9);
    expect(lightAt(PLAN.room, BY_THE_PODS.x, BY_THE_PODS.z)).toBeLessThan(0.2);
    const eye = atConsole();
    expect(noticeRate(PLAN.room, false, 'researcher', eye, AGAINST_THE_GLASS)).toBeGreaterThan(0);
    expect(noticeRate(PLAN.room, false, 'researcher', eye, BY_THE_PODS)).toBe(0);
    // Without the floor lights the corridor's dark, and it sees nobody there at all.
    const unlit = { ...PLAN.room, strips: PLAN.room.strips!.filter(({ emergency }) => !emergency) };
    expect(noticeRate(unlit, false, 'researcher', eye, AGAINST_THE_GLASS)).toBe(0);
  });

  it('can’t catch him through it: a full look sends the navigator round to him, and only there does it catch him', () => {
    const seen = run(startEscape(PLAN), AGAINST_THE_GLASS, 4);
    expect(seen.caught).toBe(false);
    expect(navigator(seen).state).toBe('searching');
    expect(navigator(seen).investigation?.phase).toBe('going');
    // He waits there: it comes round by a door, out into the corridor, and catches him.
    const found = run(seen, AGAINST_THE_GLASS, 60);
    expect(found.caught).toBe(true);
    expect(navigator(found).patrol.z).toBeLessThan(42);
  });

  describe('a shot seen through the glass', () => {
    const muster = PLAN.alarm.panels.findIndex(({ id }) => id === 'bridge');
    const { stand } = PLAN.alarm.panels[muster];
    /** Against the glass, shooting at the pods' wall, in the navigator's eye. */
    const view: View = { ...AGAINST_THE_GLASS, y: REAL_WORLD_EYE_HEIGHT, yaw: NORTH, pitch: 0 };
    const witnessed = (escape: Escape) => shoot(PLAN, { ...escape, armed: true }, view).escape;

    it('sends the navigator running to the muster station’s alarm panel by the pods, and it raises high alert', () => {
      const saw = witnessed(startEscape(PLAN));
      expect(navigator(saw).state).toBe('raising');
      expect(navigator(saw).task).toMatchObject({ kind: 'raise', panel: muster });
      const raised = run(saw, null, 40, (now) => isRaised(now.shipAlert));
      expect(raised.shipAlert.level).toBe('alarm');
      expect(Math.hypot(navigator(raised).patrol.x - stand.x, navigator(raised).patrol.z - stand.z)).toBeLessThan(0.6);
    });

    it('is stopped by hacking that panel first: it presses, nothing happens, and it goes searching', () => {
      const hacked = operate(PLAN, startEscape(PLAN), 'alarm:bridge');
      const after = run(witnessed(hacked), null, 40, (now) => navigator(now).state !== 'raising');
      expect(navigator(after).state).toBe('searching');
      expect(run(after, null, 10).shipAlert.level).toBe('calm');
    });
  });
});
