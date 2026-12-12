import { describe, expect, it } from 'vitest';
import { FLIGHT_HOME } from './flightPlan';
import { addProjectiles, flyProjectiles, launch, meets } from './projectiles';

const DT = 1 / 60;
const SHIP = { x: 0, y: 2 };
const heading = ({ vx, vy }: { vx: number; vy: number }) => Math.atan2(vy, vx);

describe('the projectile system (#279)', () => {
  it('flies each one on at its velocity, older', () => {
    const [p] = flyProjectiles(FLIGHT_HOME, [launch('spiky', { x: 1, y: 10 }, { x: 3, y: -6 })], SHIP, 0.5);
    expect(p).toMatchObject({ x: 2.5, y: 7, age: 0.5 });
  });

  it('a thrown thing falls faster and faster', () => {
    let list = [launch('crate', { x: 0, y: 15 }, { x: 0, y: -1 })];
    for (let i = 0; i < 60; i++) list = flyProjectiles(FLIGHT_HOME, list, SHIP, DT);
    expect(list[0].vy).toBeCloseTo(-1 - FLIGHT_HOME.projectiles.crate.fall, 5);
  });

  it('a homing one turns after Danilo, no faster than `turn`, and only for `homes` seconds', () => {
    const sideways = launch('soft', { x: -6, y: 12 }, { x: 0, y: -3 }, { turn: 1, homes: 0.5 });
    const [once] = flyProjectiles(FLIGHT_HOME, [sideways], SHIP, 0.1);
    expect(heading(once) - heading(sideways)).toBeCloseTo(0.1, 5);
    let list = [once];
    for (let i = 0; i < 60; i++) list = flyProjectiles(FLIGHT_HOME, list, SHIP, DT);
    const after = heading(list[0]);
    list = flyProjectiles(FLIGHT_HOME, list, { x: 100, y: 2 }, 0.5);
    expect(heading(list[0])).toBeCloseTo(after, 9);
    expect(list[0].homes).toBe(0);
  });

  it('anything off the field is gone', () => {
    const { field } = FLIGHT_HOME;
    const list = [
      launch('soft', { x: 0, y: -0.99 }, { x: 0, y: -1 }),
      launch('stroke', { x: 0, y: field.depth - 0.01 }, { x: 0, y: 18 }),
      launch('soft', { x: field.width / 2 + 2.99, y: 10 }, { x: 1, y: 0 }),
      launch('soft', { x: 0, y: 10 }, { x: 0, y: -1 })
    ];
    expect(flyProjectiles(FLIGHT_HOME, list, SHIP, 0.1).map(({ y }) => y)).toEqual([9.9]);
  });

  it('meets what it passed on the way this frame, not only where it ended up', () => {
    const [fast] = flyProjectiles(FLIGHT_HOME, [launch('stroke', { x: 0, y: 5 }, { x: 0, y: 60 })], SHIP, 0.1);
    expect(meets(fast, { x: 0.1, y: 8 }, 0.2, 0.1)).toBe(true);
    expect(meets(fast, { x: 0.5, y: 8 }, 0.2, 0.1)).toBe(false);
    expect(meets(fast, { x: 0, y: 12 }, 0.2, 0.1)).toBe(false);
  });

  it('no more of a kind than it may have on the field', () => {
    const most = FLIGHT_HOME.projectiles.crate.most;
    const list = Array.from({ length: most - 1 }, () => launch('crate', SHIP, { x: 0, y: -1 }));
    const added = addProjectiles(FLIGHT_HOME, list, [
      launch('crate', SHIP, { x: 0, y: -1 }),
      launch('crate', SHIP, { x: 0, y: -1 }),
      launch('soft', SHIP, { x: 0, y: -1 })
    ]);
    expect(added).toBe(2);
    expect(list.filter(({ kind }) => kind === 'crate')).toHaveLength(most);
  });
});
