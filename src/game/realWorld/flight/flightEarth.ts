import {
  Color,
  Mesh,
  Vector3,
  type MeshToonMaterial,
  type Object3D,
  type PerspectiveCamera,
  type Quaternion
} from 'three';
import { earthSizeAt, endingAt, type Flight, type FlightPlan } from '@/game/core/realWorld/flight';
import type { Toon } from '../toon';
import { earthGlobe } from './spaceMeshes';

/**
 * Earth on the way home (#317), as each camera sees it. Earth is the
 * farthest thing there is: it's drawn `distance` metres off along a fixed
 * direction from the camera (inside its far plane, past every landmark), so
 * it never slides as the stars stream and the nebula drifts. "Ahead" is
 * where each camera is flying: up-screen tilted top-down; side-on (#243),
 * right of the field, behind the mothership. Where on screen is `at`
 * (-1..1 each way, as Earth first shows) sliding a little to `grown` (at
 * full size): it barely moves. Its size is an angular radius (radians).
 */
const EARTH_STYLE = {
  distance: 180,
  radius: { from: 0.008, to: 0.1 },
  /** The approach (#317): it swings to the middle of the view and grows to fill it (`reduced`, under reduced motion: no rush at the screen). */
  fill: { normal: 0.8, reduced: 0.32 },
  tilted: { at: [0.32, 0.8], grown: [0.24, 0.66] },
  side: { at: [0.64, 0.7], grown: [0.58, 0.6] },
  spin: 0.02,
  /**
   * Drawn after the nebula's veil (#317: its `renderOrder` is 10 and 11), so
   * the haze never dims the destination; nearer things still hide it by depth.
   */
  order: 12,
  /**
   * The dive: it glows to solid cream by `solid` of the way down (the pen
   * draws anything that light solid, with no hatching), and past `unInk` the
   * pen stops outlining it.
   */
  solid: 0.3,
  unInk: 0.5
} as const;

const WHITE = new Color(0xffffff);

/**
 * Earth's own fills, each a copy of its pen tone (the toon's materials are
 * shared with the Moon and the rest): drawn over the nebula, and lightened to
 * solid cream as the dive comes, so its hatching fades out.
 */
function ownFills(root: Object3D) {
  const fills: { material: MeshToonMaterial; base: Color }[] = [];
  root.traverse((object) => {
    if (!(object instanceof Mesh)) return;
    const material = (object.material as MeshToonMaterial).clone();
    material.transparent = true;
    material.emissive.copy(WHITE);
    material.emissiveIntensity = 0;
    object.material = material;
    object.renderOrder = EARTH_STYLE.order;
    fills.push({ material, base: material.color.clone() });
  });
  return fills;
}

type Anchor = readonly [number, number];

const along = (a: number, b: number, f: number) => a + (b - a) * f;
const between = (a: Anchor, b: Anchor, f: number): [number, number] => [along(a[0], b[0], f), along(a[1], b[1], f)];

/** Where Earth is on screen, `size` grown, the camera `side` of the way round to side-on (eased as the camera is), the approach `approach` done. */
export function earthOnScreen(size: number, side: number, approach: number): [number, number] {
  const S = EARTH_STYLE;
  const ease = side * side * (3 - 2 * side);
  const tilted = between(S.tilted.at, S.tilted.grown, size);
  const sideOn = between(S.side.at, S.side.grown, size);
  return between(between(tilted, sideOn, ease), [0, 0], approach);
}

/** Earth's angular radius, `size` grown, the approach `approach` done: steady on the way, then fast (exponential) toward `fill`. */
export function earthRadius(size: number, approach: number, fill: number): number {
  const { from, to } = EARTH_STYLE.radius;
  const flown = along(from, to, size);
  return flown * Math.pow(fill / flown, approach);
}

/** The point `distance` off from a camera at `at` facing `facing`, through `ndc` on its screen. */
function through(camera: PerspectiveCamera, at: Vector3, facing: Quaternion, [x, y]: Anchor, distance: number) {
  const tanV = Math.tan((camera.fov * Math.PI) / 360);
  return new Vector3(x * tanV * camera.aspect, y * tanV, -1)
    .normalize()
    .applyQuaternion(facing)
    .multiplyScalar(distance)
    .add(at);
}

/**
 * Earth for the flight (#317): not in view before its stage, then growing
 * steadily with how far home Danilo has come; past the last wave it comes on
 * to fill the view for the dive. `show` places it for the camera as it is now.
 */
export function createFlightEarth(plan: FlightPlan, toon: Toon, reducedMotion: boolean) {
  const S = EARTH_STYLE;
  const { root, globe } = earthGlobe(toon);
  const fills = ownFills(root);
  const fill = reducedMotion ? S.fill.reduced : S.fill.normal;
  /** As the dive comes (`dive`, 0..1), the hatching fades: the fills lighten to solid, then the outline goes. */
  const soften = (dive: number) => {
    const glow = Math.min(1, dive / S.solid);
    for (const { material, base } of fills) {
      material.color.copy(base).lerp(WHITE, glow);
      material.emissiveIntensity = glow;
    }
    root.userData.noInk = dive > S.unInk;
  };
  return {
    /** Add to the scene. */
    root,
    /** Earth as `flight` has it, for `camera` at `at` facing `facing`, `side` of the way round to side-on, `clock` seconds in. */
    show(
      flight: Flight,
      view: { camera: PerspectiveCamera; at: Vector3; facing: Quaternion; side: number },
      clock: number
    ) {
      const size = earthSizeAt(plan, flight.homeward);
      root.visible = size > 0;
      if (!root.visible) return;
      const { approach, dive } = flight.phase === 'cleared' ? endingAt(plan, flight.homeT) : { approach: 0, dive: 0 };
      soften(dive);
      const anchor = earthOnScreen(size, view.side, approach);
      root.position.copy(through(view.camera, view.at, view.facing, anchor, S.distance));
      root.scale.setScalar(S.distance * Math.sin(earthRadius(size, approach, fill)));
      globe.rotation.y = reducedMotion ? 0 : clock * S.spin;
    }
  };
}
