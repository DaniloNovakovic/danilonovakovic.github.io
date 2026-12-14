import { Color, DirectionalLight, HemisphereLight, Scene, type PerspectiveCamera, type Vector3 } from 'three';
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
