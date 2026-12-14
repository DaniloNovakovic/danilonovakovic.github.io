import { Euler, PerspectiveCamera, Vector3 } from 'three';
import { describe, expect, it } from 'vitest';
import {
  cameraCone,
  cameraMount,
  cameraYaw,
  coverageGrid,
  DECK_ESCAPE,
  SIGHT,
  type CameraPlan,
  type RealWorldRoom
} from '@/game/core/realWorld';
import { cameraCoverage } from '@/game/core/realWorld/cameras';
import { surfaceCovered } from '@/game/core/realWorld/coverage';
import { STEALTH } from '@/game/core/realWorld/stealth';
import { aimFeed, FEED_PX, feedLens, feedPoint, FISHEYE_ABOVE } from './cameraFeed';
import { securityCamera } from './deckProps';
import { makeToon } from './toon';

/**
 * What a camera sees, three ways that agree (#298): its detection cone (the
 * core's `cameraCone`, all its sweep, the one truth), its model in the world
 * and its terminal feed. Every deck and research-floor camera.
 */

const FLOORS: { floor: string; room: RealWorldRoom; plans: readonly CameraPlan[] }[] = [
  { floor: 'deck', room: DECK_ESCAPE.room, plans: DECK_ESCAPE.hack.cameras },
  { floor: 'research floor', room: DECK_ESCAPE.upstairs.room, plans: DECK_ESCAPE.upstairs.cameras }
];
const CAMERAS = FLOORS.flatMap(({ floor, room, plans }) => plans.map((plan) => ({ floor, room, plan })));
/** Someone standing: their feet, their middle and their head. Some of them shows. */
const BODY = [0, 1, 1.6];

/** The way a yaw and pitch look, as a unit vector (-z at 0, 0). */
const lookOf = (yaw: number, pitch: number) => new Vector3(0, 0, -1).applyEuler(new Euler(pitch, yaw, 0, 'YXZ'));

describe('a camera’s cone, model and feed agree (#298)', () => {
  it('covers every deck and research-floor camera', () => {
    expect(CAMERAS.map(({ plan }) => plan.id)).toEqual(['west', 'east', 'gowning', 'office']);
  });

  it.each(CAMERAS)('$floor $plan.id: its cone is all its sweep, round the middle of its sweep', ({ plan }) => {
    const cone = cameraCone(plan);
    expect(cone.yaw).toBe(plan.look);
    expect(cone.halfAngle).toBeCloseTo(plan.sweep + SIGHT.camera.halfAngle);
    // Its sweep goes as far either side of the middle.
    const yaws = Array.from({ length: 200 }, (_, i) =>
      cameraYaw(plan, { state: 'sweeping', phase: (plan.period * i) / 200 })
    );
    expect(Math.max(...yaws) - plan.look).toBeCloseTo(plan.look - Math.min(...yaws), 2);
  });

  it.each(CAMERAS)('$floor $plan.id: the feed looks down the cone’s middle and spans its width', ({ plan }) => {
    const cone = cameraCone(plan);
    const lens = feedLens(plan);
    expect(lens).toEqual({
      yaw: cone.yaw,
      pitch: cone.pitch,
      halfAngle: cone.halfAngle,
      fisheye: cone.halfAngle > FISHEYE_ABOVE
    });
    // The flat picture it's rendered as spans the cone side to side, exactly.
    const camera = new PerspectiveCamera();
    camera.rotation.order = 'YXZ';
    aimFeed(camera, lens);
    camera.updateMatrixWorld();
    const across = 2 * Math.atan(Math.tan((camera.fov * Math.PI) / 360) * camera.aspect);
    expect(across).toBeCloseTo(2 * cone.halfAngle);
    expect(camera.aspect).toBeCloseTo(FEED_PX.w / FEED_PX.h);
    expect(camera.getWorldDirection(new Vector3()).angleTo(lookOf(cone.yaw, cone.pitch))).toBeLessThan(1e-6);
    // Straight down its middle is the middle of the feed; the cone's edges, level with it, its edges.
    const ahead = lookOf(cone.yaw, cone.pitch).add(new Vector3(plan.lens.x, plan.lens.y, plan.lens.z));
    expect(feedPoint(plan, ahead)).toMatchObject({ u: expect.closeTo(0, 6), v: expect.closeTo(0, 6), shown: true });
    for (const side of [-1, 1]) {
      const off = lookOf(cone.yaw, cone.pitch).applyAxisAngle(
        new Vector3(0, 1, 0).applyEuler(new Euler(cone.pitch, cone.yaw, 0, 'YXZ')),
        -side * cone.halfAngle
      );
      const at = off.add(new Vector3(plan.lens.x, plan.lens.y, plan.lens.z));
      expect(feedPoint(plan, at).u).toBeCloseTo(side, 6);
    }
  });

  it.each(CAMERAS)('$floor $plan.id: everyone it can spot is on its feed', ({ room, plan }) => {
    // Right under it, close enough to touch, it makes anyone out whichever way it faces: not by its lens.
    const near = ({ x, z }: { x: number; z: number }) => Math.hypot(x - plan.lens.x, z - plan.lens.z) < STEALTH.touch;
    for (const doorsOpen of [false, true])
      for (const { x, z } of cameraCoverage(room, doorsOpen, plan).filter((at) => !near(at)))
        expect(
          BODY.some((y) => feedPoint(plan, { x, y, z }).shown),
          `${x}, ${z} (doors ${doorsOpen ? 'open' : 'shut'})`
        ).toBe(true);
  });

  it.each(CAMERAS)('$floor $plan.id: the model hangs off its wall and faces the cone’s middle', ({ room, plan }) => {
    const mount = cameraMount(room, plan);
    // Just out from its wall, the way it looks.
    expect(Math.abs(mount.x) + Math.abs(mount.z)).toBe(1);
    expect(mount.out).toBeGreaterThan(0.2);
    expect(mount.out).toBeLessThan(0.6);
    expect(-Math.sin(plan.look) * mount.x - Math.cos(plan.look) * mount.z).toBeGreaterThan(0);

    const model = securityCamera(
      { toon: makeToon(), animate() {}, reducedMotion: false },
      Math.atan2(mount.x, mount.z)
    );
    model.aim(cameraYaw(plan, { state: 'sweeping', phase: 0 }), true);
    model.root.updateMatrixWorld(true);
    const cone = cameraCone(plan);
    const facing = new Vector3(0, 0, -1).transformDirection(model.housing.matrixWorld);
    expect(facing.angleTo(lookOf(cone.yaw, cone.pitch))).toBeLessThan(1e-6);
    // Its bracket reaches back into the wall.
    const bracket = model.root.children[0];
    const back = new Vector3(0, 0, -1).transformDirection(bracket.matrixWorld);
    expect(back.x).toBeCloseTo(-mount.x);
    expect(back.z).toBeCloseTo(-mount.z);
  });

  it.each(CAMERAS)('$floor $plan.id: the hatching leaves the wall it hangs on bare', ({ room, plan }) => {
    const mount = cameraMount(room, plan);
    const grid = coverageGrid(room, false, [plan]);
    // Its wall's face, either side of it and below it, facing out at it.
    const face = { x: plan.lens.x - mount.x * mount.out, z: plan.lens.z - mount.z * mount.out };
    const normal = { x: mount.x, y: 0, z: mount.z };
    for (const along of [-2, -1, -0.5, 0.5, 1, 2])
      for (const y of [0.5, 1.5, 2.4])
        expect(
          surfaceCovered(grid, 0, plan, { x: face.x + mount.z * along, y, z: face.z + mount.x * along }, normal)
        ).toBe(false);
  });
});
