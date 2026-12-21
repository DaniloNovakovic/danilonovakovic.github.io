import { describe, expect, it } from 'vitest';
import {
  DECK_ESCAPE,
  escapeLog,
  LAB_ROOM,
  hack,
  operate,
  REAL_WORLD_EYE_HEIGHT,
  SHIP_ALERT,
  SHIP_DECK,
  shoot,
  startEscape,
  startExplorer,
  stepEscape,
  type Escape,
  type Explorer
} from '@/game/core/realWorld';
import {
  createRealWorldDebugHook,
  installRealWorldDebugHook,
  REAL_WORLD_DEBUG_GLOBAL,
  type RealWorldDebugTarget
} from './debugHook';
import type { RenderStats } from './renderStats';

/** Nobody hit or stunned, in `guards` order. */
const NOBODY = DECK_ESCAPE.guards.map(() => false);

const NO_STATS: RenderStats = {
  msPerFrame: 0,
  calls: 0,
  triangles: 0,
  meshes: 0,
  visibleMeshes: 0,
  geometries: 0,
  materials: 0,
  lights: {},
  programs: 0
};

/** A stand-in for the booted real world: Danilo on the deck at the start, the aliens on their rounds. */
function fakeWorld(explorer: Explorer = startExplorer(SHIP_DECK), escape: Escape = startEscape(DECK_ESCAPE)) {
  const world = {
    explorer,
    escape,
    yaw: 1.5,
    pitch: 0,
    frozen: false,
    waking: false,
    cones: false,
    advanced: [] as number[],
    target: {} as RealWorldDebugTarget
  };
  world.target = {
    explorer: () => world.explorer,
    escape: () => world.escape,
    yaw: () => world.yaw,
    pitch: () => world.pitch,
    waking: () => world.waking,
    setEscape(escape) {
      world.escape = escape;
    },
    place(explorer, yaw, pitch) {
      world.explorer = explorer;
      if (yaw !== undefined) world.yaw = yaw;
      if (pitch !== undefined) world.pitch = pitch;
    },
    setFrozen(frozen) {
      world.frozen = frozen;
    },
    // The open screen's "door" choice, wherever the view has put it on the page.
    screenPoint: (choice) =>
      !world.escape.screen
        ? null
        : choice === 'door'
          ? { x: 320, y: 200 }
          : choice === 'back'
            ? { x: 600, y: 20 }
            : null,
    renderStats: (frames) => ({ ...NO_STATS, msPerFrame: frames }),
    setCones(on) {
      world.cones = on;
    },
    // One frame of the deck, Danilo out of the aliens' way (as if falling).
    advance(dt) {
      world.advanced.push(dt);
      world.escape = stepEscape(DECK_ESCAPE, world.escape, null, dt, []);
    }
  };
  return world;
}

/** Pressing the post's alarm panel, `pressed` seconds in. */
const raiseTask = (pressed: number) => ({
  kind: 'raise' as const,
  panel: 0,
  way: [],
  pressed,
  seen: { x: 13.5, z: 36.5 }
});

describe('real-world debug hook', () => {
  it('reports where Danilo is, the aliens on their rounds, and the escape so far', () => {
    const world = fakeWorld();
    const hook = createRealWorldDebugHook(world.target);

    expect(hook.state()).toEqual({
      danilo: { room: 'deck', x: 20.75, z: 22.5, yaw: 1.5, pitch: 0, crouched: false },
      checkpoint: 'storeroom',
      guards: [
        {
          kind: 'researcher',
          floor: 'deck',
          liftLeg: null,
          x: 16.2,
          z: 5.3,
          yaw: expect.any(Number),
          alert: 0,
          state: 'patrol',
          lookAt: null,
          wary: 0,
          onBreak: null,
          hits: 0,
          stunned: false,
          fight: null,
          raising: null,
          reviving: null
        },
        {
          kind: 'officer',
          floor: 'deck',
          liftLeg: null,
          x: 15.5,
          z: 41.3,
          yaw: expect.any(Number),
          alert: 0,
          state: 'patrol',
          lookAt: null,
          wary: 0,
          onBreak: null,
          hits: 0,
          stunned: false,
          fight: null,
          raising: null,
          reviving: null
        },
        // Up at the bridge (#213): the checkpoint's desk guard (dozing) and runner, the pilot, the navigator.
        ...DECK_ESCAPE.guards.slice(2).map(({ kind, route: { posts } }) => ({
          kind,
          floor: 'deck',
          liftLeg: null,
          x: posts[0].x,
          z: posts[0].z,
          yaw: expect.any(Number),
          alert: 0,
          state: posts[0].doze ? 'dozing' : 'patrol',
          lookAt: null,
          wary: 0,
          onBreak: null,
          hits: 0,
          stunned: false,
          fight: null,
          raising: null,
          reviving: null
        }))
      ],
      doorOpen: false,
      cageOpen: false,
      armed: false,
      charge: { heat: 0, overheated: false, pips: 0 },
      hurt: { hits: 0, level: 0, sinceHit: Infinity },
      downed: false,
      stuns: 0,
      record: { shots: 0, struck: NOBODY, stunned: NOBODY, alarms: 0, searches: 0, standDowns: 0, powerFaults: 0 },
      log: escapeLog(DECK_ESCAPE, startEscape(DECK_ESCAPE)),
      breakTime: null,
      shipAlert: { level: 'calm', quiet: 0, quietLeft: null, source: null, lastSeen: null },
      panels: [
        { id: 'post', hacked: false },
        { id: 'breakRoom', hacked: false },
        { id: 'bridge', hacked: false }
      ],
      cameras: [
        { id: 'west', state: 'sweeping', yaw: expect.any(Number), meter: 0, hackLeft: null },
        { id: 'east', state: 'sweeping', yaw: expect.any(Number), meter: 0, hackLeft: null }
      ],
      upstairsCameras: [
        { id: 'gowning', state: 'sweeping', yaw: expect.any(Number), meter: 0, hackLeft: null },
        { id: 'office', state: 'sweeping', yaw: expect.any(Number), meter: 0, hackLeft: null }
      ],
      screen: null,
      lockedDoorOpen: false,
      lift: { floor: 'deck', doors: 'shut', called: false },
      drone: null,
      errand: null,
      labDoorOpen: false,
      caught: false,
      storyStop: null,
      paused: false,
      waking: false
    });
  });

  it('shows each camera’s state, meter and hack timer, and the screen he’s at with its choices (#188, #202)', () => {
    const start = startEscape(DECK_ESCAPE);
    const escape: Escape = {
      ...start,
      cameras: [
        { state: 'noticing', phase: 2, alert: 0.4 },
        { state: 'hacked', phase: 0, left: 12.5 }
      ],
      screen: 'corridor',
      lockedDoorOpen: true
    };
    const state = createRealWorldDebugHook(fakeWorld(undefined, escape).target).state();

    expect(state.cameras).toEqual([
      { id: 'west', state: 'noticing', yaw: expect.any(Number), meter: 0.4, hackLeft: null },
      { id: 'east', state: 'hacked', yaw: expect.any(Number), meter: 0, hackLeft: 12.5 }
    ]);
    expect(state.screen).toEqual({
      id: 'corridor',
      choices: [
        { choice: 'cameras', status: 'on', pickable: true },
        { choice: 'door', status: 'off', pickable: true },
        { choice: 'alarm', status: 'on', pickable: true }
      ]
    });
    expect(state.lockedDoorOpen).toBe(true);
  });

  it('says where a choice is on the page while Danilo is at a screen, for a check’s mouse (#202)', () => {
    const world = fakeWorld(undefined, { ...startEscape(DECK_ESCAPE), screen: 'corridor' });
    const hook = createRealWorldDebugHook(world.target);
    expect(hook.screenPoint('door')).toEqual({ x: 320, y: 200 });
    expect(hook.screenPoint('back')).toEqual({ x: 600, y: 20 });
    world.escape = { ...world.escape, screen: null };
    expect(hook.screenPoint('door')).toBeNull();
  });

  it('shows aliens shooting back: the tell, the shots, and Danilo’s hit meter', () => {
    const start = { ...startEscape(DECK_ESCAPE), armed: true };
    const [researcher, officer] = start.guards;
    const escape = {
      ...start,
      guards: [
        { ...researcher, state: 'drawing' as const, fight: 0.3 },
        { ...officer, state: 'firing' as const, fight: 2 }
      ],
      hurt: { hits: 3, sinceHit: 0 }
    };
    const state = createRealWorldDebugHook(fakeWorld(undefined, escape).target).state();

    expect(state.guards[0].fight).toEqual({ phase: 'drawing', seconds: 0.3, shots: 0 });
    expect(state.guards[1].fight).toEqual({ phase: 'firing', seconds: 2, shots: 2 });
    expect(state.hurt).toEqual({ hits: 3, level: 1, sinceHit: 0 });
    expect(state.downed).toBe(true);
  });

  it('shows the ship’s alert: its level, how long until it comes down, what raised it, which panels are hacked, and each alien raising or reviving', () => {
    const start = operate(DECK_ESCAPE, { ...startEscape(DECK_ESCAPE), armed: true }, 'alarm:breakRoom');
    const [researcher, officer] = start.guards;
    const escape: Escape = {
      ...start,
      shipAlert: {
        level: 'alarm',
        quiet: 3,
        source: { cause: 'camera', id: 'office', spot: { floor: 'upper', at: { x: 52, z: 25 } } },
        lastSeen: { floor: 'upper', at: { x: 52.5, z: 23.4 } }
      },
      guards: [
        { ...researcher, state: 'stunned', hits: 1 },
        { ...officer, state: 'reviving', task: { kind: 'revive', body: 0, way: [], shaken: 2.5 } }
      ]
    };
    const state = createRealWorldDebugHook(fakeWorld(undefined, escape).target).state();

    expect(state.shipAlert).toEqual({
      level: 'alarm',
      quiet: 3,
      quietLeft: SHIP_ALERT.alarmQuietSeconds - 3,
      source: { cause: 'camera', id: 'office', spot: { floor: 'upper', at: { x: 52, z: 25 } } },
      lastSeen: { floor: 'upper', x: 52.5, z: 23.4 }
    });
    expect(state.panels).toEqual([
      { id: 'post', hacked: false },
      { id: 'breakRoom', hacked: true },
      { id: 'bridge', hacked: false }
    ]);
    expect(state.guards[1]).toMatchObject({ state: 'reviving', raising: null, reviving: { body: 0, progress: 0.5 } });

    const running = {
      ...escape,
      guards: [researcher, { ...officer, state: 'raising' as const, task: raiseTask(0.25) }]
    };
    const raising = createRealWorldDebugHook(fakeWorld(undefined, running).target).state().guards[1];
    expect(raising).toMatchObject({ raising: { panel: 'post', progress: 0.25 }, reviving: null });
  });

  it('says when Danilo is still getting up, so a check waits before aiming', () => {
    const world = fakeWorld();
    world.waking = true;
    expect(createRealWorldDebugHook(world.target).state().waking).toBe(true);
  });

  it('shows the blaster at work: who’s stunned, the hits, the heat, and the stun count', () => {
    const armed = { ...startEscape(DECK_ESCAPE), armed: true };
    // In the break room, aiming north at the researcher at its drinks machine.
    const view = { x: 16.2, y: REAL_WORLD_EYE_HEIGHT, z: 8.6, yaw: 0, pitch: -0.1 };
    const world = fakeWorld(undefined, shoot(DECK_ESCAPE, armed, view).escape);
    const state = createRealWorldDebugHook(world.target).state();

    expect(state.guards[0]).toMatchObject({ state: 'stunned', hits: 1, stunned: true });
    expect(state.guards[1]).toMatchObject({ hits: 0, stunned: false });
    expect(state.charge).toEqual({ heat: 0.25, overheated: false, pips: 1 });
    expect(state.stuns).toBe(1);
  });

  it('says the lab when Danilo is still upstairs', () => {
    const world = fakeWorld(startExplorer(LAB_ROOM));
    expect(createRealWorldDebugHook(world.target).state().danilo.room).toBe('lab');
  });

  it('shows the break: time to the chime, and every alien on its way there', () => {
    const world = fakeWorld(
      undefined,
      hack(DECK_ESCAPE, operate(DECK_ESCAPE, startEscape(DECK_ESCAPE), 'pa'), 'break')
    );
    const { breakTime, guards } = createRealWorldDebugHook(world.target).state();

    expect(breakTime).toEqual({ left: 35 });
    expect(guards.map((guard) => guard.onBreak)).toEqual(['going', 'going', null, null, null, null]);
  });

  it('teleports Danilo, standing still, keeping his facing unless given one', () => {
    const world = fakeWorld({ ...startExplorer(SHIP_DECK), walker: { x: 20, z: 22, vx: 1, vz: -1 } });
    const hook = createRealWorldDebugHook(world.target);

    hook.teleport(4.4, 3.9);
    expect(hook.state().danilo).toEqual({ room: 'deck', x: 4.4, z: 3.9, yaw: 1.5, pitch: 0, crouched: false });
    expect(world.explorer.walker).toMatchObject({ vx: 0, vz: 0 });

    hook.teleport(17.3, 40, 2.23);
    expect(hook.state().danilo).toEqual({ room: 'deck', x: 17.3, z: 40, yaw: 2.23, pitch: 0, crouched: false });

    // Looking down at the desk's release button, say.
    hook.teleport(16.3, 39.9, Math.PI, -0.5);
    expect(hook.state().danilo).toMatchObject({ yaw: Math.PI, pitch: -0.5 });
  });

  it('crouches Danilo, as C does, and keeps him crouched through a teleport (#304)', () => {
    const world = fakeWorld(startExplorer(SHIP_DECK));
    const hook = createRealWorldDebugHook(world.target);
    expect(hook.crouch(true).danilo.crouched).toBe(true);
    hook.teleport(4.4, 3.9);
    expect(hook.state().danilo.crouched).toBe(true);
    expect(hook.crouch(false).danilo.crouched).toBe(false);
  });

  it('says where the pilot seat is and who flees on a breach, so a check stages the bridge from the deck (#189)', () => {
    const hook = createRealWorldDebugHook(fakeWorld().target);
    const { seat, crew } = hook.bridge();
    expect(seat).toEqual({
      x: DECK_ESCAPE.bridge.seat.x,
      z: DECK_ESCAPE.bridge.seat.z,
      look: DECK_ESCAPE.bridge.seat.look
    });
    const { guards } = hook.stage({ fled: crew });
    expect(crew.every((i) => guards[i].state === 'gone')).toBe(true);
  });

  it('freezes the game clock, and steps it in frame-sized steps', () => {
    const world = fakeWorld();
    const hook = createRealWorldDebugHook(world.target);

    hook.pause();
    expect(world.frozen).toBe(true);
    expect(hook.state().paused).toBe(true);

    hook.step(0.1);
    expect(world.advanced).toHaveLength(6);
    expect(Math.max(...world.advanced)).toBeLessThanOrEqual(1 / 60);
    expect(world.advanced.reduce((sum, dt) => sum + dt, 0)).toBeCloseTo(0.1);

    hook.resume();
    expect(world.frozen).toBe(false);
    expect(hook.state().paused).toBe(false);
  });

  it('steps through a whole break: both aliens go, and both come back to their rounds', () => {
    const world = fakeWorld(
      undefined,
      hack(DECK_ESCAPE, operate(DECK_ESCAPE, startEscape(DECK_ESCAPE), 'pa'), 'break')
    );
    const hook = createRealWorldDebugHook(world.target);

    const during = hook.step(10);
    expect(during.breakTime?.left).toBeCloseTo(25);
    expect(during.guards.map((guard) => guard.onBreak)).toEqual(['going', 'going', null, null, null, null]);

    const after = hook.step(60);
    expect(after.breakTime).toBeNull();
    expect(after.guards.map((guard) => [guard.state, guard.onBreak])).toEqual(
      DECK_ESCAPE.guards.map(({ route }) => [route.posts[0].doze ? 'dozing' : 'patrol', null])
    );
  });

  it('stages the ship: its alert level (or calm), panels hacked, the break called off', () => {
    const world = fakeWorld(
      undefined,
      hack(DECK_ESCAPE, operate(DECK_ESCAPE, startEscape(DECK_ESCAPE), 'pa'), 'break')
    );
    const hook = createRealWorldDebugHook(world.target);
    const onRounds = startEscape(DECK_ESCAPE).guards.map(({ patrol, state }) => ({ state, x: patrol.x, z: patrol.z }));
    hook.step(5);

    const staged = hook.stage({ shipAlert: 'alarm', panels: { breakRoom: true }, breakTime: null });
    expect(staged.shipAlert).toMatchObject({ level: 'alarm', quiet: 0, quietLeft: SHIP_ALERT.alarmQuietSeconds });
    expect(staged.panels).toEqual([
      { id: 'post', hacked: false },
      { id: 'breakRoom', hacked: true },
      { id: 'bridge', hacked: false }
    ]);
    expect(staged.breakTime).toBeNull();
    // Back where each left its round for the break, not stranded halfway there.
    expect(staged.guards.map(({ onBreak, state, x, z }) => ({ onBreak, state, x, z }))).toEqual(
      onRounds.map((at) => ({ onBreak: null, ...at }))
    );

    expect(hook.stage({ shipAlert: 'alert' }).shipAlert.level).toBe('alert');
    expect(hook.stage({ shipAlert: 'calm' }).shipAlert.level).toBe('calm');
  });

  it('teleports Danilo onto the other floor when given one: upstairs, the research floor round the lab', () => {
    const world = fakeWorld();
    const hook = createRealWorldDebugHook(world.target);

    // The goods-in bay, facing the lift's doors.
    hook.teleport(49.5, 15, 0, 0, 'upper');
    expect(world.explorer.room).toBe(LAB_ROOM);
    expect(hook.state().danilo).toEqual({ room: 'lab', x: 49.5, z: 15, yaw: 0, pitch: 0, crouched: false });

    hook.teleport(20, 22, undefined, undefined, 'deck');
    expect(world.explorer.room).toBe(SHIP_DECK);
    expect(hook.state().danilo).toMatchObject({ room: 'deck', x: 20, z: 22 });
  });

  it('teleports Danilo within the floor he is on when given that floor, not back to its wake-up spot (#311)', () => {
    const world = fakeWorld({ ...startExplorer(SHIP_DECK), walker: { x: 20, z: 22, vx: 0, vz: 0 } });
    const hook = createRealWorldDebugHook(world.target);
    hook.crouch(true);

    // The corridor terminal, on the deck already.
    hook.teleport(4, 49.5, Math.PI / 2, -0.1, 'deck');
    expect(world.explorer.room).toBe(SHIP_DECK);
    expect(hook.state().danilo).toEqual({ room: 'deck', x: 4, z: 49.5, yaw: Math.PI / 2, pitch: -0.1, crouched: true });

    hook.teleport(49.5, 15, 0, 0, 'upper');
    hook.teleport(40, 15, undefined, undefined, 'upper');
    expect(world.explorer.room).toBe(LAB_ROOM);
    expect(hook.state().danilo).toMatchObject({ room: 'lab', x: 40, z: 15, yaw: 0, crouched: true });
  });

  it('stages an alien upstairs: on the research floor where asked, searching round it', () => {
    const hook = createRealWorldDebugHook(fakeWorld().target);

    const staged = hook.stage({ upstairs: { 0: { x: 30, z: 22.5, yaw: Math.PI / 2 } } });
    expect(staged.guards[0]).toMatchObject({ floor: 'upper', x: 30, z: 22.5, state: 'searching' });
    expect(staged.guards[1].floor).toBe('deck');
  });

  it('stages a body: an alien laid down stunned where asked, and the rules take it from there', () => {
    const hook = createRealWorldDebugHook(fakeWorld().target);

    // In the light inside the post's corridor door, where the officer at its desk sees it.
    const staged = hook.stage({ stunned: { 0: { x: 13.5, z: 37 } } });
    expect(staged.guards[0]).toMatchObject({ x: 13.5, z: 37, state: 'stunned', stunned: true, hits: 1 });

    expect(hook.step(3).guards[1].state).toBe('reviving');
  });

  it('stages a hull breach’s end (#240): the crew given gone, fled by pod', () => {
    const hook = createRealWorldDebugHook(fakeWorld().target);
    const staged = hook.stage({ fled: [2, 3] });
    expect(staged.guards.map(({ state }) => state === 'gone')).toEqual(staged.guards.map((_, i) => i === 2 || i === 3));
  });

  it('stages the logger’s record (#233): a body laid down counts as stunned, shots and alarms as given', () => {
    const hook = createRealWorldDebugHook(fakeWorld().target);
    const { record, log } = hook.stage({ stunned: { 0: { x: 13.5, z: 37 } }, shots: 3, alarms: 1 });
    expect(record).toEqual({
      shots: 3,
      struck: [true, ...NOBODY.slice(1)],
      stunned: [true, ...NOBODY.slice(1)],
      alarms: 1,
      searches: 0,
      standDowns: 0,
      powerFaults: 0
    });
    expect(log).toContainEqual({ line: 'stunned', who: { kind: 'researcher', n: 1 } });
    expect(log).toContainEqual({ line: 'shots', count: 3 });
  });

  it('refuses to lay down an alien that caught Danilo, instead of hanging', () => {
    const start = startEscape(DECK_ESCAPE);
    const [researcher, officer] = start.guards;
    const escape: Escape = { ...start, caught: true, guards: [{ ...researcher, state: 'caught' }, officer] };
    const hook = createRealWorldDebugHook(fakeWorld(undefined, escape).target);

    expect(() => hook.stage({ stunned: { 0: { x: 13.5, z: 37 } } })).toThrow(/caught/);
  });

  it('measures 30 frames unless told otherwise', () => {
    const hook = createRealWorldDebugHook(fakeWorld().target);

    expect(hook.renderStats().msPerFrame).toBe(30);
    expect(hook.renderStats(5).msPerFrame).toBe(5);
  });

  it('shows and hides the watchers’ sight cones (#270)', () => {
    const world = fakeWorld();
    const hook = createRealWorldDebugHook(world.target);

    hook.setCones(true);
    expect(world.cones).toBe(true);
    hook.setCones(false);
    expect(world.cones).toBe(false);
  });

  it('removes only its own hook on uninstall, and lets the clock run again', () => {
    const first = fakeWorld();
    const target: Record<string, unknown> = {};
    const uninstallFirst = installRealWorldDebugHook(target, first.target);
    (target[REAL_WORLD_DEBUG_GLOBAL] as { pause(): void }).pause();
    const uninstallSecond = installRealWorldDebugHook(target, fakeWorld().target);
    const second = target[REAL_WORLD_DEBUG_GLOBAL];

    uninstallFirst();
    expect(first.frozen).toBe(false);
    expect(target[REAL_WORLD_DEBUG_GLOBAL]).toBe(second);
    uninstallSecond();
    expect(target).not.toHaveProperty(REAL_WORLD_DEBUG_GLOBAL);
  });
});
