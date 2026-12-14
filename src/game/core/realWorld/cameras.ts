import { aimMiss, type Point3, type View } from './aim';
import { BLASTER } from './blaster';
import { isSolidAt, NEIGHBOURS, type CellCenter, type RealWorldRoom } from './labRoom';
import { angleBetween, yawTowards } from './patrol';
import { hasLineOfFire, noticeRate, SIGHT, sightRange, STEALTH, type Eye } from './stealth';

/**
 * Cameras (#188): high on a wall over a pool of light, sweeping slowly from
 * side to side. They see the way the aliens do, with the same "?" meter
 * (and, in dev mode, pink cone): far in the light, a few steps in the dark. Making Danilo out, a
 * camera stops and stares; full, it raises the ship's alarm itself (`shipAlert`).
 * Hacked from a terminal, it's off for half a minute; its breaker pulled (upstairs, #263), the
 * same way off, for as long as the breaker keeps it; shot, it's dead for good.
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

/**
 * How far a camera's lens tips down from level (#298): at the middle of the
 * floor its cone reaches, between the floor just out from under its lens and
 * the far end of its sight (10 m, in full light), so its feed, narrowest up
 * and down, still has both. Its model's housing and its feed look this way.
 */
export const CAMERA_TILT = 0.65;

/**
 * A camera's whole cone (#298), all its sweep, the one truth of what it can
 * spot: its middle (the way it faces mid-sweep, tipped down `CAMERA_TILT`)
 * and how far either side of it the look reaches as it sweeps (its sweep,
 * and its sight cone's half-angle past that). Its model faces its middle and
 * its terminal feed shows all of it; the hatching paints what it covers.
 */
export const cameraCone = (plan: CameraPlan) => ({
  yaw: plan.look,
  pitch: -CAMERA_TILT,
  halfAngle: plan.sweep + SIGHT.camera.halfAngle
});

/** How far behind a lens its wall is looked for: it hangs just out from it. */
const MOUNT_REACH = 1;
const MOUNT_STEP = 0.05;

/**
 * The wall camera `plan` hangs on (#298): the way out of it, a unit step
 * along x or z, and how far the lens stands out from its face. The nearest
 * wall behind the lens, looking each of the four ways; straight behind its
 * look if none is in reach.
 */
export function cameraMount(room: RealWorldRoom, plan: CameraPlan): { x: number; z: number; out: number } {
  const { x, z } = plan.lens;
  let best: { x: number; z: number; out: number } | null = null;
  for (const [dx, dz] of NEIGHBOURS) {
    for (let along = MOUNT_STEP; along <= MOUNT_REACH && (!best || along < best.out); along += MOUNT_STEP) {
      if (!isSolidAt(room.walls, x - dx * along, z - dz * along)) continue;
      // Back to the face itself, to the nearest step.
      best = { x: dx, z: dz, out: along - MOUNT_STEP / 2 };
      break;
    }
  }
  if (best) return best;
  const sx = -Math.sin(plan.look);
  const sz = -Math.cos(plan.look);
  return Math.abs(sx) > Math.abs(sz) ? { x: Math.sign(sx), z: 0, out: 0 } : { x: 0, z: Math.sign(sz), out: 0 };
}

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

/** Hacked off for `seconds` (again, if it already was): from a terminal, or its power cut (#263). A dead one stays dead. */
export const hackCamera = (camera: Camera, seconds: number = CAMERA.offSeconds): Camera =>
  camera.state === 'dead' ? camera : { state: 'hacked', phase: camera.phase, left: seconds };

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

/** How finely a camera's coverage is worked out: a point every this many metres, each standing for the square round it. */
export const COVERAGE_STEP = 0.5;

/** The way, somewhere in its sweep, that camera `plan` faces most nearly towards (x, z). */
function sweepYawTowards(plan: CameraPlan, x: number, z: number) {
  const off = angleBetween(plan.look, yawTowards(plan.lens.x, plan.lens.z, x, z));
  return plan.look + Math.max(-plan.sweep, Math.min(plan.sweep, off));
}

/**
 * Whether camera `plan`, at some point in its sweep, sees someone standing at
 * `at`: its look itself (`noticeRate`, rule 14), turned as near towards them
 * as its sweep goes. The light where they'd stand, walls, glass, shut doors
 * and anything tall all count, as they do for the look. `sight`: how much
 * further than usual it sees (the ship's alert).
 */
export const covers = (room: RealWorldRoom, doorsOpen: boolean, plan: CameraPlan, at: CellCenter, sight = 1): boolean =>
  noticeRate(
    room,
    doorsOpen,
    'camera',
    { x: plan.lens.x, z: plan.lens.z, yaw: sweepYawTowards(plan, at.x, at.z) },
    at,
    sight
  ) > 0;

/**
 * A camera's coverage (#270): every point on the floor, `step` apart, where
 * it would see someone standing at some point in its sweep (`covers`).
 * What the terminal's screen and a hacked-off camera show in green hatching,
 * each point the square round it. Not in a wall or a pane of glass: nobody
 * stands there.
 */
export function cameraCoverage(
  room: RealWorldRoom,
  doorsOpen: boolean,
  plan: CameraPlan,
  sight = 1,
  step = COVERAGE_STEP
): CellCenter[] {
  // Nobody is seen further off than in full light.
  const reach = sightRange('camera', 1, sight);
  const { x: lx, z: lz } = plan.lens;
  const points: CellCenter[] = [];
  for (let col = Math.floor((lx - reach) / step); col * step < lx + reach; col++) {
    for (let row = Math.floor((lz - reach) / step); row * step < lz + reach; row++) {
      const at = { x: (col + 0.5) * step, z: (row + 0.5) * step };
      if (Math.hypot(at.x - lx, at.z - lz) >= reach || isSolidAt(room.walls, at.x, at.z, doorsOpen)) continue;
      if (covers(room, doorsOpen, plan, at, sight)) points.push(at);
    }
  }
  return points;
}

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
