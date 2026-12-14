import { Color, DirectionalLight, HemisphereLight, Scene, Vector3, type PerspectiveCamera } from 'three';
import type { FlightPlan } from '@/game/core/realWorld/flight';
import { FLIGHT_COLOURS } from './flightMeshes';

/** Tilted top-down: about 60° down, from a little behind the ship. */
export const TILT = (60 * Math.PI) / 180;
/** The camera looks at this share of the way up the field. */
const LOOK_AT = 0.42;
/** Room left round the field on screen, in metres. */
const MARGIN = 0.8;

/**
 * Fit the whole field on screen, `w` by `h` CSS pixels, in portrait or
 * landscape, tilted down from behind the ship: the camera goes to
 * `cameraAt`. Returns metres on the field per CSS pixel where the ship
 * flies (a drag moves it as far as the thumb went). Shared by the flight
 * and its backdrop's story (#275), so both see the same.
 */
export function fitFlightCamera(
  { field }: Pick<FlightPlan, 'field'>,
  camera: PerspectiveCamera,
  cameraAt: Vector3,
  w: number,
  h: number
): number {
  const lookAtY = field.depth * LOOK_AT;
  camera.aspect = w / h;
  const tanV = Math.tan((camera.fov * Math.PI) / 360);
  const tanH = tanV * camera.aspect;
  // The near edge is nearer the camera than where it looks, so it's the wider one on screen.
  const nearer = lookAtY * Math.cos(TILT);
  const distance = Math.max(
    (field.width / 2 + MARGIN) / tanH + nearer,
    ((field.depth / 2) * Math.sin(TILT) + MARGIN) / tanV
  );
  cameraAt.set(0, distance * Math.sin(TILT), -lookAtY + distance * Math.cos(TILT));
  camera.position.copy(cameraAt);
  camera.lookAt(0, 0, -lookAtY);
  camera.updateProjectionMatrix();
  // At the ship's band: about `nearer` closer than where the camera looks.
  return (2 * (distance - nearer) * tanH) / w;
}

/**
 * Side-on (#243), for the mothership: the camera off the field's +x side,
 * lower (about 35° down), looking across it, so up the field runs left to
 * right on screen and Danilo faces the mothership across it.
 */
const SIDE = {
  tilt: (35 * Math.PI) / 180,
  /** How much over the field must fit: the mothership's top, over the far end. */
  height: 4,
  /** How near the screen's edge the field may come (of the half-screen). */
  fill: 0.94
} as const;

const along = (a: number, b: number, f: number) => a + (b - a) * f;

/** A camera's place: what it looks at, how far back, turned how far round (0 behind the ship, π/2 side-on), how far down. */
interface Pose {
  target: Vector3;
  distance: number;
  yaw: number;
  pitch: number;
}

function placeAt(camera: PerspectiveCamera, cameraAt: Vector3, { target, distance, yaw, pitch }: Pose) {
  cameraAt.set(
    target.x + distance * Math.sin(yaw) * Math.cos(pitch),
    target.y + distance * Math.sin(pitch),
    target.z + distance * Math.cos(yaw) * Math.cos(pitch)
  );
  camera.position.copy(cameraAt);
  camera.lookAt(target);
  camera.updateMatrixWorld();
}

/** The side-on pose that fits the field (and the mothership over its far end) on screen: the nearest that does. */
function sidePose({ field }: Pick<FlightPlan, 'field'>, camera: PerspectiveCamera, cameraAt: Vector3): Pose {
  const target = new Vector3(0, SIDE.height / 3, -field.depth / 2);
  const corners = [-1, 1].flatMap((x) =>
    [0, -field.depth].flatMap((z) => [0, SIDE.height].map((y) => new Vector3((x * field.width) / 2, y, z)))
  );
  const point = new Vector3();
  const fits = (distance: number) => {
    placeAt(camera, cameraAt, { target, distance, yaw: Math.PI / 2, pitch: SIDE.tilt });
    return corners.every((corner) => {
      point.copy(corner).project(camera);
      return point.z < 1 && Math.abs(point.x) <= SIDE.fill && Math.abs(point.y) <= SIDE.fill;
    });
  };
  // Never past half the camera's far plane: there, nothing fits.
  let near = 1;
  let far = camera.far / 2;
  for (let k = 0; k < 40; k++) {
    const middle = (near + far) / 2;
    if (fits(middle)) far = middle;
    else near = middle;
  }
  return { target, distance: far, yaw: Math.PI / 2, pitch: SIDE.tilt };
}

/**
 * Earth in view (#244): pulled all the way back, the camera is `distance`
 * times as far off, looks `drop` metres lower (down past the field, toward
 * Earth below it) and `pitch` radians further down: the field a small
 * stage up top, Earth risen under it.
 */
const BACK = { distance: 2.4, drop: 14, pitch: 0.12 } as const;

/**
 * The camera between its places: `side` 0 tilted top-down from behind the
 * ship (`fitFlightCamera`), 1 side-on for the mothership (#243), and
 * between, swinging round the field, eased; then `back` 0..1 of the way
 * pulled back for Earth in view (#244). Returns metres on the field per
 * CSS pixel where the ship flies, as `fitFlightCamera` does, and which way
 * the screen's right is on the field (radians from +x toward up the field):
 * the keys and a drag follow the view.
 */
export function aimFlightCamera(
  plan: Pick<FlightPlan, 'field'>,
  camera: PerspectiveCamera,
  cameraAt: Vector3,
  w: number,
  h: number,
  side: number,
  back = 0
): { metresPerPixel: number; turn: number } {
  const tilted = fitFlightCamera(plan, camera, cameraAt, w, h);
  if (side <= 0 && back <= 0) return { metresPerPixel: tilted, turn: 0 };
  const behind: Pose = {
    target: new Vector3(0, 0, -plan.field.depth * LOOK_AT),
    distance: cameraAt.distanceTo(new Vector3(0, 0, -plan.field.depth * LOOK_AT)),
    yaw: 0,
    pitch: TILT
  };
  const across = side > 0 ? sidePose(plan, camera, cameraAt) : behind;
  const ease = side * side * (3 - 2 * side);
  const distance = along(behind.distance, across.distance, ease);
  const pose: Pose = {
    target: behind.target.clone().lerp(across.target, ease),
    distance: distance * along(1, BACK.distance, back),
    yaw: along(0, Math.PI / 2, ease),
    pitch: along(TILT, SIDE.tilt, ease) + BACK.pitch * back
  };
  pose.target.y -= BACK.drop * back;
  placeAt(camera, cameraAt, pose);
  camera.updateProjectionMatrix();
  const tanH = Math.tan((camera.fov * Math.PI) / 360) * camera.aspect;
  const sideways = (2 * across.distance * tanH) / w;
  return { metresPerPixel: along(tilted, sideways, ease), turn: pose.yaw };
}

/** The flight's scene: black card, and neutral light (#274: a tinted one would turn the greys into colour, and the pen keeps colour for danger). */
export function flightScene() {
  const scene = new Scene();
  scene.background = new Color(FLIGHT_COLOURS.space);
  const sky = new HemisphereLight(0xffffff, 0x404040, 1.6);
  const sun = new DirectionalLight(0xffffff, 1.4);
  sun.position.set(-0.4, 1, 0.5);
  scene.add(sky, sun);
  return scene;
}
