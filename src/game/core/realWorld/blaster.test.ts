import { describe, expect, it } from 'vitest';
import { heatPips } from './blaster';
import { hack, operate, retry, shoot, startEscape, stepEscape, type Escape } from './escape';
import { REAL_WORLD_EYE_HEIGHT } from './labRoom';
import { DECK_ESCAPE as PLAN } from './shipDeck';

const DT = 1 / 30;
const NORTH = 0;

/** Armed, in the break room, aiming north at the researcher at its drinks machine. */
const atResearcher = { x: 16.2, y: REAL_WORLD_EYE_HEIGHT, z: 8.6, yaw: NORTH, pitch: -0.1 };
const armed = (): Escape => ({ ...startEscape(PLAN), armed: true });

/** Stood at (x, z), aiming at alien `i` where it stands now, `height` up it (its chest unless given). */
function aimAt(escape: Escape, i: number, x: number, z: number, height = 1.25) {
  const { patrol } = escape.guards[i];
  const dx = patrol.x - x;
  const dz = patrol.z - z;
  const pitch = Math.atan2(height - REAL_WORLD_EYE_HEIGHT, Math.hypot(dx, dz));
  return { x, y: REAL_WORLD_EYE_HEIGHT, z, yaw: Math.atan2(-dx, -dz), pitch };
}
/** Inside the security post's corridor door, the officer at its desk. */
const IN_THE_POST = [13.5, 36.5] as const;

describe('the stun blaster', () => {
  it('stuns a researcher with one hit', () => {
    const { escape, hit } = shoot(PLAN, armed(), atResearcher);
    expect(hit).toBe(0);
    expect(escape.guards[0].state).toBe('stunned');
  });

  it('takes two hits to stun an officer', () => {
    const once = shoot(PLAN, armed(), aimAt(armed(), 1, ...IN_THE_POST));
    expect(once.hit).toBe(1);
    expect(once.escape.guards[1].state).not.toBe('stunned');
    const twice = shoot(PLAN, once.escape, aimAt(once.escape, 1, ...IN_THE_POST));
    expect(twice.escape.guards[1].state).toBe('stunned');
  });

  it('leaves a stunned alien down: it doesn’t move, see or hear', () => {
    const { escape } = shoot(PLAN, armed(), atResearcher);
    const lying = escape.guards[0];
    const later = stepEscape(PLAN, escape, { x: atResearcher.x, z: atResearcher.z }, 20, [{ x: 16, z: 6, reach: 9 }]);
    expect(later.guards[0]).toBe(lying);
    expect(later.caught).toBe(false);
  });

  it('misses what isn’t under the crosshair, and what a wall is in front of', () => {
    expect(shoot(PLAN, armed(), { ...atResearcher, yaw: Math.PI / 2 }).hit).toBeNull();
    // From the laundry, the officer is behind the security post's wall.
    expect(shoot(PLAN, armed(), aimAt(armed(), 1, 6, 30)).hit).toBeNull();
  });

  it('hits an alien anywhere on it: the head (where you’d aim first), the chest, the legs', () => {
    for (const height of [2.2, 1.8, 1.25, 0.5]) {
      expect(shoot(PLAN, armed(), aimAt(armed(), 1, 10, 39.6, height)).hit, `at ${height} m`).toBe(1);
    }
  });

  it('misses over its head, and under its feet', () => {
    expect(shoot(PLAN, armed(), aimAt(armed(), 1, 10, 39.6, 3.1)).hit).toBeNull();
    expect(shoot(PLAN, armed(), aimAt(armed(), 1, 10, 39.6, -0.6)).hit).toBeNull();
  });

  it('does nothing unarmed', () => {
    expect(shoot(PLAN, startEscape(PLAN), atResearcher).hit).toBeNull();
  });
});

describe('the blaster’s charge', () => {
  /** Shoot at nothing (up at the ceiling), `gap` seconds after the last shot. */
  const shootAfter = (escape: Escape, gap: number) => {
    const stepped = gap > 0 ? stepEscape(PLAN, escape, null, gap) : escape;
    return shoot(PLAN, stepped, { ...atResearcher, pitch: 1.2 });
  };

  it('overheats after four quick shots, then cools down and fires again', () => {
    let escape = armed();
    for (let i = 0; i < 4; i++) {
      const shot = shootAfter(escape, 0.25);
      expect(shot.fired, `shot ${i + 1}`).toBe(true);
      escape = shot.escape;
    }
    expect(escape.charge.overheated).toBe(true);
    expect(shootAfter(escape, 0.25).fired).toBe(false);
    expect(shootAfter(escape, 1).fired).toBe(false);
    expect(shootAfter(escape, 3).fired).toBe(true);
  });

  it('never overheats on shots a second apart', () => {
    let escape = armed();
    for (let i = 0; i < 12; i++) {
      const shot = shootAfter(escape, 1);
      expect(shot.fired, `shot ${i + 1}`).toBe(true);
      escape = shot.escape;
    }
  });

  it('shows on the gun as four pips: one more lit each quick shot, all of them when it overheats', () => {
    let escape = armed();
    const lit = [heatPips(escape.charge)];
    for (let i = 0; i < 4; i++) {
      escape = shootAfter(escape, 0.25).escape;
      lit.push(heatPips(escape.charge));
    }
    expect(lit).toEqual([0, 1, 2, 3, 4]);
    expect(heatPips(stepEscape(PLAN, escape, null, 5).charge)).toBe(0);
  });
});

describe('the stun count', () => {
  it('quietly counts each alien stunned, not each hit or each shot', () => {
    let escape = armed();
    expect(escape.stuns).toBe(0);
    escape = shoot(PLAN, escape, aimAt(escape, 1, ...IN_THE_POST)).escape;
    expect(escape.stuns).toBe(0);
    escape = stepEscape(PLAN, escape, null, 2);
    escape = shoot(PLAN, escape, aimAt(escape, 1, ...IN_THE_POST)).escape;
    expect(escape.stuns).toBe(1);
    // Down already: the shot goes over it.
    escape = stepEscape(PLAN, escape, null, 2);
    escape = shoot(PLAN, escape, aimAt(escape, 1, ...IN_THE_POST)).escape;
    expect(escape.stuns).toBe(1);
    escape = shoot(PLAN, escape, atResearcher).escape;
    expect(escape.stuns).toBe(2);
  });
});

describe('stunned aliens and trying again', () => {
  it('stay stunned where they lay; the rest go back to their rounds, and the count stands', () => {
    let escape = shoot(PLAN, armed(), atResearcher).escape;
    escape = shoot(PLAN, escape, aimAt(escape, 1, ...IN_THE_POST)).escape;
    const lying = escape.guards[0];
    const again = retry(PLAN, { ...stepEscape(PLAN, escape, null, 3), caught: true }).escape;
    expect(again.guards[0]).toEqual(lying);
    expect(again.guards[1]).toEqual(startEscape(PLAN).guards[1]);
    expect(again.stuns).toBe(1);
  });

  it('a stunned alien isn’t called to break time, and the break still ends', () => {
    let escape = shoot(PLAN, armed(), atResearcher).escape;
    escape = hack(PLAN, operate(PLAN, escape, 'pa'), 'break');
    expect(escape.breakTime!.errands[0]).toBeNull();
    for (let t = 0; t < 90 && escape.breakTime; t += DT) escape = stepEscape(PLAN, escape, null, DT);
    expect(escape.breakTime).toBeNull();
    expect(escape.guards[0].state).toBe('stunned');
  });

  it('a stunned alien on its way to the break is out of it, and the break still ends', () => {
    let escape = hack(PLAN, operate(PLAN, armed(), 'pa'), 'break');
    escape = stepEscape(PLAN, escape, null, 1);
    escape = shoot(PLAN, escape, aimAt(escape, 0, 16.2, 8.6)).escape;
    expect(escape.guards[0].state).toBe('stunned');
    const lying = escape.guards[0];
    for (let t = 0; t < 90 && escape.breakTime; t += DT) escape = stepEscape(PLAN, escape, null, DT);
    expect(escape.breakTime).toBeNull();
    expect(escape.guards[0]).toEqual(lying);
  });
});
