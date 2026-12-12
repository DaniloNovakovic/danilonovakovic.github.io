import { describe, expect, it } from 'vitest';
import { spotBodies } from './alarm';
import { retry, startEscape, stepEscape } from './escape';
import type { RealWorldRoom } from './labRoom';
import { DECK_ESCAPE } from './shipDeck';
import { startGuard, stepGuard, type Guard, type GuardPlan } from './stealth';
import { CALM } from './shipAlert';

/**
 * A dozing post (#209): the desk guard late in a long shift. It sees nothing
 * until a noise wakes it; then it's like any guard that heard one.
 */

const DT = 1 / 60;
const SOUTH = Math.PI;
const EAST = -Math.PI / 2;

/** An empty, lit room: five cells square, a strip over every floor cell. */
const ROOM: RealWorldRoom = {
  walls: ['#######', '#.....#', '#.....#', '#.....#', '#.....#', '#.....#', '#######'],
  furniture: [],
  strips: [4.5, 7.5, 10.5, 13.5, 16.5].flatMap((x) => [4.5, 7.5, 10.5, 13.5, 16.5].map((z) => ({ x, z }))),
  wake: { x: 10.5, z: 16.5, yaw: 0 }
};

/** Sat at the desk, facing south down the room, dozing. */
const DESK = { x: 10.5, z: 4.5, look: SOUTH, wait: Infinity, doze: true };
const OFFICER: GuardPlan = {
  kind: 'officer',
  route: { posts: [DESK], speed: 1.4, turnSpeed: 2, mode: 'pingPong' }
};
/** Right in front of it, in full light. */
const IN_FRONT = { x: 10.5, z: 9 };

function run(
  guard: Guard,
  seconds: number,
  player = IN_FRONT,
  noises = [] as { x: number; z: number; reach: number }[]
) {
  let next = stepGuard(ROOM, OFFICER, guard, player, false, DT, noises);
  for (let t = DT; t < seconds; t += DT) next = stepGuard(ROOM, OFFICER, next, player, false, DT);
  return next;
}

describe('a dozing post', () => {
  it('starts the guard dozing at it', () => {
    expect(startGuard(OFFICER).state).toBe('dozing');
    expect(startGuard({ ...OFFICER, route: { ...OFFICER.route, posts: [{ ...DESK, doze: false }] } }).state).toBe(
      'patrol'
    );
  });

  it('never fills its meter, even with Danilo standing in full light right in front of it', () => {
    const guard = run(startGuard(OFFICER), 10);
    expect(guard.alert).toBe(0);
    expect(guard.state).toBe('dozing');
    // Right up against it, too.
    expect(run(startGuard(OFFICER), 3, { x: 10.5, z: 5.2 }).alert).toBe(0);
  });

  it('wakes at a can it hears: it goes to look, then sees as usual', () => {
    const can = { x: 13.5, z: 13.5, reach: 10 };
    const heard = run(startGuard(OFFICER), DT, { x: 3.5, z: 16.5 }, [can]);
    expect(heard.state).toBe('investigating');
    expect(heard.woken).toBe(true);
    // Awake now: back at its desk, Danilo in front of it fills its meter.
    const back = run(heard, 30, { x: 3.5, z: 16.5 });
    expect(back.state).toBe('patrol');
    expect(run(back, 1).alert).toBeGreaterThan(0);
  });

  it('wakes at a noise it hears but can’t walk to, and stays at its post', () => {
    // A sealed cupboard behind the desk's wall: heard through it, no way in.
    const walls = ROOM.walls.map((row, z) => row + (z === 1 ? '.#' : '##'));
    const room = { ...ROOM, walls };
    const bang = { x: 22.5, z: 4.5, reach: 40 };
    const guard = stepGuard(room, OFFICER, startGuard(OFFICER), IN_FRONT, false, DT, [bang]);
    expect(guard.woken).toBe(true);
    expect(guard.state).not.toBe('dozing');
    expect(guard.patrol).toMatchObject({ x: DESK.x, z: DESK.z });
    // Awake: Danilo in front of it fills its meter now.
    expect(stepGuard(room, OFFICER, guard, IN_FRONT, false, 1).alert).toBeGreaterThan(0);
  });

  it('sleeps through a noise out of its hearing', () => {
    const far = { x: 13.5, z: 16.5, reach: 3 };
    expect(run(startGuard(OFFICER), DT, { x: 3.5, z: 16.5 }, [far]).state).toBe('dozing');
  });

  it('doesn’t spot a stunned guard lying in front of it', () => {
    const body = { ...startGuard({ ...OFFICER, kind: 'researcher' }), state: 'stunned' as const };
    const guards = [startGuard(OFFICER), { ...body, patrol: { ...body.patrol, x: 10.5, z: 9 } }];
    spotBodies(ROOM, [OFFICER, OFFICER], guards, false, 1);
    expect(guards[0].state).toBe('dozing');
    expect(guards[0].task).toBeNull();
  });
});

describe('a dozing post on the deck', () => {
  /** The deck with its first alien dozing at its first post. */
  const [first, ...rest] = DECK_ESCAPE.guards;
  const [post, ...posts] = first.route.posts;
  const PLAN = {
    ...DECK_ESCAPE,
    guards: [
      { ...first, route: { ...first.route, posts: [{ ...post, wait: Infinity, doze: true }, ...posts] } },
      ...rest
    ]
  };

  it('wakes every dozing guard on high alert', () => {
    const calm = stepEscape(PLAN, startEscape(PLAN), null, DT);
    expect(calm.guards[0].state).toBe('dozing');
    const alerted = stepEscape(PLAN, { ...calm, shipAlert: { ...CALM, level: 'alarm' } }, null, DT);
    expect(alerted.guards[0].state).not.toBe('dozing');
    expect(alerted.guards[0].woken).toBe(true);
  });

  it('doesn’t see the armoury standing open', () => {
    // Stood in the dark a step from the armoury's door (#212), facing it: awake, it would see it open.
    const { front } = PLAN.cage;
    const facingDoor = (doze: boolean) => {
      const guards = [...PLAN.guards];
      const posts = [{ x: front.x - 2, z: front.z, look: EAST, wait: Infinity, doze }];
      guards[0] = { ...first, route: { ...first.route, posts } };
      const plan = { ...PLAN, guards };
      return stepEscape(plan, { ...startEscape(plan), cageOpen: true }, null, DT);
    };
    expect(facingDoor(false).cageSeen[0]).toBe(true);
    const dozing = facingDoor(true);
    expect(dozing.cageSeen[0]).toBe(false);
    expect(dozing.guards[0].state).toBe('dozing');
  });

  it('dozes off again after a Try again', () => {
    const woken = stepEscape(PLAN, { ...startEscape(PLAN), shipAlert: { ...CALM, level: 'alarm' } }, null, DT);
    expect(retry(PLAN, { ...woken, shipAlert: CALM }).escape.guards[0].state).toBe('dozing');
  });
});
