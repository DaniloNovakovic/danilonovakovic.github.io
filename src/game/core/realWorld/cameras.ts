import { aimMiss, type Point3, type View } from './aim';
import { BLASTER } from './blaster';
import type { CellCenter, RealWorldRoom } from './labRoom';
import { hasLineOfFire, noticeRate, STEALTH, type Eye } from './stealth';

/**
 * Cameras (#188): high on a wall over a pool of light, sweeping slowly from
 * side to side. They see the way the aliens do, with the same pink cone and
 * "?" meter: far in the light, a few steps in the dark. Making Danilo out, a
 * camera stops and stares; full, it raises the ship's alarm itself (`shipAlert`).
 * Hacked from a terminal, it's off for half a minute; shot, it's dead for good.
 */
export const CAMERA = {
  /** Hacked off from a terminal, this long before it comes back on. */
  offSeconds: 30
} as const;

/**
 * A camera on a wall: its lens (just out from the wall, for aiming at and
 * for its look), the way it faces in the middle of its sweep, how far it
 * turns either side, how long a sweep there and back takes, and how far
 * into it (seconds) it starts.
 */
export interface CameraPlan {
  id: string;
  lens: Point3;
  look: number;
  sweep: number;
  period: number;
  start: number;
}

/**
 * Sweeping, its "?" empty; noticing someone (stopped, staring, its meter
 * `alert` filling or draining); hacked off for `left` more seconds; or shot
 * dead. `phase` is how far into its sweep it is: it holds still unless sweeping.
 */
export type Camera =
  | { state: 'sweeping'; phase: number }
  | { state: 'noticing'; phase: number; alert: number }
  | { state: 'hacked'; phase: number; left: number }
  | { state: 'dead'; phase: number };

export const startCamera = (plan: CameraPlan): Camera => ({ state: 'sweeping', phase: plan.start });

/** Which way it faces now. */
export const cameraYaw = (plan: CameraPlan, { phase }: Camera) =>
  plan.look + plan.sweep * Math.sin((2 * Math.PI * phase) / plan.period);

/** Where it looks from, and which way: for its look, and its cone. */
export const cameraEye = (plan: CameraPlan, camera: Camera): Eye => ({
  x: plan.lens.x,
  z: plan.lens.z,
  yaw: cameraYaw(plan, camera)
});

/** How full its "?" meter is, 0..1. */
export const meterOf = (camera: Camera) => (camera.state === 'noticing' ? camera.alert : 0);

/** Whether it's watching: not hacked off or shot. */
export const isWatching = (camera: Camera) => camera.state === 'sweeping' || camera.state === 'noticing';

/** Hacked off for `CAMERA.offSeconds` (again, if it already was). A dead one stays dead. */
export const hackCamera = (camera: Camera): Camera =>
  camera.state === 'dead' ? camera : { state: 'hacked', phase: camera.phase, left: CAMERA.offSeconds };

/** Switched back on early (#202): a hacked one sweeps again from where it was. */
export const switchOnCamera = (camera: Camera): Camera =>
  camera.state === 'hacked' ? { state: 'sweeping', phase: camera.phase } : camera;

/** Shot: dead for good. */
export const shootCamera = (camera: Camera): Camera => ({ state: 'dead', phase: camera.phase });

/**
 * One frame: hacked, the clock runs down until it's back on; watching, it
 * looks for `player` (null: not about), filling its meter (stopped, staring)
 * or draining it, and sweeps on once it's empty. `raised`: its meter just
 * filled and it set the alarm off; it starts over, so someone still stood
 * there sets it off again. `sight`: how much further than usual it sees.
 */
export function stepCamera(
  room: RealWorldRoom,
  doorsOpen: boolean,
  plan: CameraPlan,
  camera: Camera,
  player: CellCenter | null,
  sight: number,
  dt: number
): { camera: Camera; raised: boolean } {
  const { phase } = camera;
  if (camera.state === 'dead') return { camera, raised: false };
  if (camera.state === 'hacked') {
    const left = camera.left - dt;
    return { camera: left > 0 ? { ...camera, left } : { state: 'sweeping', phase }, raised: false };
  }
  const rate = player ? noticeRate(room, doorsOpen, 'camera', cameraEye(plan, camera), player, sight) : 0;
  const was = meterOf(camera);
  const alert = rate ? was + rate * dt : Math.max(0, was - STEALTH.drain * dt);
  if (alert >= 1) return { camera: { state: 'sweeping', phase }, raised: true };
  if (alert > 0) return { camera: { state: 'noticing', phase, alert }, raised: false };
  return { camera: { state: 'sweeping', phase: (phase + dt) % plan.period }, raised: false };
}

/**
 * One frame of each camera on a floor, in the plans' order; `raised`: the
 * first (in the plans' order) that made Danilo out and set the alarm off
 * itself, or null.
 */
export function stepCameras(
  room: RealWorldRoom,
  doorsOpen: boolean,
  plans: readonly CameraPlan[],
  cameras: readonly Camera[],
  player: CellCenter | null,
  sight: number,
  dt: number
): { cameras: Camera[]; raised: number | null } {
  let raised: number | null = null;
  const stepped = cameras.map((camera, i) => {
    const step = stepCamera(room, doorsOpen, plans[i], camera, player, sight, dt);
    if (step.raised && raised === null) raised = i;
    return step.camera;
  });
  return { cameras: stepped, raised };
}

/** Whether any camera still watching can see `player` now, as its meter would fill (rule 14: the same look). */
export const camerasSee = (
  room: RealWorldRoom,
  doorsOpen: boolean,
  plans: readonly CameraPlan[],
  cameras: readonly Camera[],
  player: CellCenter,
  sight: number
): boolean =>
  cameras.some(
    (camera, i) =>
      isWatching(camera) && noticeRate(room, doorsOpen, 'camera', cameraEye(plans[i], camera), player, sight) > 0
  );

/** Back on after a Try again: a shot one stays dead; the rest sweep from the start. */
export const restartCameras = (plans: readonly CameraPlan[], cameras: readonly Camera[]): Camera[] =>
  cameras.map((camera, i) => (camera.state === 'dead' ? camera : startCamera(plans[i])));

/** How far the look ray may pass from a camera's lens and still hit it: it's about this big. */
const LENS_SLACK = 0.4;

/**
 * The camera under the crosshair, in the plan's order (the nearest if
 * several), that a shot from `view` would hit: in range, nothing in between,
 * not already dead. Null if none; `along`, how far off it is.
 */
export function aimedCamera(
  room: RealWorldRoom,
  doorsOpen: boolean,
  plans: readonly CameraPlan[],
  cameras: readonly Camera[],
  view: View
): { camera: number; along: number } | null {
  let best: { camera: number; along: number } | null = null;
  cameras.forEach((camera, i) => {
    if (camera.state === 'dead') return;
    const { lens } = plans[i];
    const aim = aimMiss(view, lens, BLASTER.range);
    if (!aim || aim.miss > LENS_SLACK || (best && aim.along >= best.along)) return;
    if (!hasLineOfFire(room, doorsOpen, view, lens)) return;
    best = { camera: i, along: aim.along };
  });
  return best;
}
