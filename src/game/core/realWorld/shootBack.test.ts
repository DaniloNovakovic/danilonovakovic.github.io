import { describe, expect, it } from 'vitest';
import { retry, shoot, startEscape, stepEscape, type Escape } from './escape';
import { REAL_WORLD_EYE_HEIGHT, type CellCenter } from './labRoom';
import { DECK_ESCAPE as PLAN } from './shipDeck';

const DT = 1 / 30;

/** Inside the security post's corridor door, in the officer's eye as it watches that door from its desk. */
const IN_ITS_EYE = { x: 13.5, z: 36.5 };
/** The far (west) end of the security post: out of the officer's sight, still inside (outside is the story stop). */
const OUT_OF_SIGHT = { x: 4, z: 37.5 };

const armed = (): Escape => ({ ...startEscape(PLAN), armed: true });
const officer = (escape: Escape) => escape.guards[1];

/** Stand at `at` for `seconds` (or until `until`), stepping the deck. */
function stand(escape: Escape, at: CellCenter, seconds: number, until?: (escape: Escape) => boolean) {
  let now = escape;
  for (let t = 0; t < seconds - 1e-9 && !now.caught && !until?.(now); t += DT) now = stepEscape(PLAN, now, at, DT);
  return now;
}

/** Stand in the officer's eye until its "!" is full. */
const spotted = (escape: Escape) => stand(escape, IN_ITS_EYE, 10, (now) => officer(now).alert >= 1);

describe('a full "!"', () => {
  it('unarmed, is caught', () => {
    const escape = spotted(startEscape(PLAN));
    expect(escape.caught).toBe(true);
    expect(officer(escape).state).toBe('caught');
  });

  it('armed, is not caught: the alien draws on you', () => {
    const escape = spotted(armed());
    expect(escape.caught).toBe(false);
    expect(officer(escape).state).toBe('drawing');
  });
});

describe('the alert-red tell', () => {
  it('holds its fire for about 0.7 s, then the first shot hits', () => {
    const drawn = spotted(armed());
    const telling = stand(drawn, IN_ITS_EYE, 0.6);
    expect(officer(telling).state).toBe('drawing');
    expect(telling.hurt.hits).toBe(0);
    const shot = stand(telling, IN_ITS_EYE, 0.15);
    expect(officer(shot).state).toBe('firing');
    expect(shot.hurt.hits).toBe(1);
  });

  it('is time to get out of its sight: it never fires, and goes searching', () => {
    const drawn = spotted(armed());
    const gone = stand(drawn, OUT_OF_SIGHT, 2);
    expect(gone.hurt.hits).toBe(0);
    expect(officer(gone).state).toBe('searching');
  });
});

describe('Danilo’s hit meter', () => {
  it('downs him at the third hit: the sting card, everything held still', () => {
    const drawn = spotted(armed());
    const twice = stand(drawn, IN_ITS_EYE, 10, (now) => now.hurt.hits >= 2);
    expect(twice.caught).toBe(false);
    const down = stand(twice, IN_ITS_EYE, 10);
    expect(down.hurt.hits).toBe(3);
    expect(down.caught).toBe(true);
    expect(stepEscape(PLAN, down, IN_ITS_EYE, 1)).toBe(down);
  });

  it('refills a few seconds after the last hit', () => {
    const drawn = spotted(armed());
    const twice = stand(drawn, IN_ITS_EYE, 10, (now) => now.hurt.hits >= 2);
    const soon = stand(twice, OUT_OF_SIGHT, 2);
    expect(soon.hurt.hits).toBe(2);
    const later = stand(soon, OUT_OF_SIGHT, 4);
    expect(later.hurt.hits).toBe(0);
    expect(later.caught).toBe(false);
  });
});

describe('trying again after being downed', () => {
  it('starts again from the latest checkpoint, the meter full, a stunned alien still down and still counted', () => {
    const atResearcher = { x: 16.2, y: REAL_WORLD_EYE_HEIGHT, z: 8.6, yaw: 0, pitch: -0.1 };
    const stunned = shoot(PLAN, armed(), atResearcher).escape;
    expect(stunned.stuns).toBe(1);
    const down = stand(spotted(stunned), IN_ITS_EYE, 10);
    expect(down.caught).toBe(true);
    const { escape, spawn } = retry(PLAN, down);
    expect(spawn).toEqual(PLAN.checkpoints[down.checkpoint].spawn);
    expect(escape.caught).toBe(false);
    expect(escape.hurt.hits).toBe(0);
    expect(escape.guards[0]).toBe(down.guards[0]);
    expect(escape.guards[0].state).toBe('stunned');
    expect(officer(escape)).toEqual(startEscape(PLAN).guards[1]);
    expect(escape.stuns).toBe(1);
  });
});

describe('shooting an officer that doesn’t go down', () => {
  /** West of its desk, off to the side of where it looks, at the edge of the corridor door's light: it hasn't seen you. */
  const BESIDE = { x: 13, z: 39.6 };
  const aimAtOfficer = (escape: Escape) => {
    const { x, z } = officer(escape).patrol;
    const dx = x - BESIDE.x;
    const dz = z - BESIDE.z;
    const pitch = Math.atan2(1.25 - REAL_WORLD_EYE_HEIGHT, Math.hypot(dx, dz));
    return { ...BESIDE, y: REAL_WORLD_EYE_HEIGHT, yaw: Math.atan2(-dx, -dz), pitch };
  };

  it('turns it on you: it draws, and shoots back after the tell', () => {
    const unseen = stand(armed(), BESIDE, 0.1);
    expect(officer(unseen).alert).toBe(0);
    const { escape, hit } = shoot(PLAN, unseen, aimAtOfficer(unseen));
    expect(hit).toBe(1);
    expect(officer(escape).state).toBe('drawing');
    const later = stand(escape, BESIDE, 1);
    expect(later.hurt.hits).toBe(1);
  });
});
