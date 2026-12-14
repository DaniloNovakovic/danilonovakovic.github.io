import { MeshBasicMaterial, type IUniform, type PerspectiveCamera, type Texture } from 'three';
import { cameraCone, type CameraPlan, type Point3 } from '@/game/core/realWorld';

/**
 * A camera's terminal feed (#298): it shows the camera's whole cone, all its
 * sweep (the core's `cameraCone`), held still on the cone's middle, so
 * everything the camera can spot is on it and agrees with the hatching. A
 * cone wider than `FISHEYE_ABOVE` either side is shown through a fish-eye:
 * rendered as a wide flat picture, then bent so its middle isn't squeezed
 * small (equidistant: the angle off the middle goes evenly across), its
 * corners dark. `feedPoint` is the same sum the picture's shader does, for
 * the tests. No rules here.
 */

/** A feed's picture on the screen, in pixels. */
export const FEED_PX = { w: 284, h: 150 } as const;
const FEED_ASPECT = FEED_PX.w / FEED_PX.h;
/** Rendered this many times finer than shown: a fish-eye's middle is a small part of its flat picture. */
const FEED_SUPERSAMPLE = 2;
/** The size a feed is rendered at. */
export const FEED_RENDER_PX = { w: FEED_PX.w * FEED_SUPERSAMPLE, h: FEED_PX.h * FEED_SUPERSAMPLE } as const;
/** A cone wider than this either side (90° across) is shown through a fish-eye. */
export const FISHEYE_ABOVE = Math.PI / 4;
/** Clear of the camera's own housing round its lens. */
const FEED_NEAR = 0.4;
export const FEED_FAR = 30;

/** Which way a feed looks (yaw, pitch), how far either side it shows (`halfAngle`), and whether it's a fish-eye. */
export interface FeedLens {
  yaw: number;
  pitch: number;
  halfAngle: number;
  fisheye: boolean;
}

/** Camera `plan`'s feed: its whole cone, from the cone's middle. */
export function feedLens(plan: CameraPlan): FeedLens {
  const { yaw, pitch, halfAngle } = cameraCone(plan);
  return { yaw, pitch, halfAngle, fisheye: halfAngle > FISHEYE_ABOVE };
}

/** Set `camera` (its rotation order 'YXZ', standing at the lens) to render `lens`'s flat picture. */
export function aimFeed(camera: PerspectiveCamera, lens: FeedLens) {
  // Side to side the flat picture spans the cone exactly; up and down, as the feed's shape gives.
  camera.fov = (2 * Math.atan(Math.tan(lens.halfAngle) / FEED_ASPECT) * 180) / Math.PI;
  camera.aspect = FEED_ASPECT;
  camera.near = FEED_NEAR;
  camera.far = FEED_FAR;
  camera.updateProjectionMatrix();
  camera.rotation.set(lens.pitch, lens.yaw, 0);
}

/**
 * Where `at` shows on camera `plan`'s feed, its lens at `plan.lens`: `u`
 * across (-1 left edge, 1 right), `v` up, in the same units (the top edge at
 * 1 / the feed's aspect). `shown`: it's on the picture, inside its frame and
 * not in a fish-eye's dark corners.
 */
export function feedPoint(plan: CameraPlan, at: Point3): { u: number; v: number; shown: boolean } {
  const lens = feedLens(plan);
  // Into the feed's own frame: undo its yaw, then its pitch. It looks down its -z.
  const dx = at.x - plan.lens.x;
  const dy = at.y - plan.lens.y;
  const dz = at.z - plan.lens.z;
  const x = dx * Math.cos(lens.yaw) - dz * Math.sin(lens.yaw);
  const z0 = dx * Math.sin(lens.yaw) + dz * Math.cos(lens.yaw);
  const y = dy * Math.cos(lens.pitch) + z0 * Math.sin(lens.pitch);
  const z = z0 * Math.cos(lens.pitch) - dy * Math.sin(lens.pitch);
  const off = Math.atan2(Math.hypot(x, y), -z);
  const round = Math.atan2(y, x);
  // Where it is on the flat picture, -1..1 each way.
  const tan = Math.tan(lens.halfAngle);
  const flat = { u: (Math.tan(off) * Math.cos(round)) / tan, v: (Math.tan(off) * Math.sin(round) * FEED_ASPECT) / tan };
  const onFlat = off < Math.PI / 2 && Math.abs(flat.u) <= 1 && Math.abs(flat.v) <= 1;
  const u = lens.fisheye ? (off / lens.halfAngle) * Math.cos(round) : flat.u;
  const v = lens.fisheye ? (off / lens.halfAngle) * Math.sin(round) : flat.v / FEED_ASPECT;
  return { u, v, shown: onFlat && Math.abs(u) <= 1 && Math.abs(v) <= 1 / FEED_ASPECT };
}

/** The fish-eye's bend, as `feedPoint` has it, the other way: from a spot on the feed to the flat picture. */
const FISHEYE_GLSL = /* glsl */ `
#ifdef USE_MAP
  vec2 feedUv = vMapUv;
  float feedShown = 1.0;
  if (feedFisheye > 0.5) {
    vec2 p = vec2(vMapUv.x * 2.0 - 1.0, (vMapUv.y * 2.0 - 1.0) / feedAspect);
    float r = length(p);
    float off = min(r * feedHalf, 1.55);
    vec2 q = r > 1e-5 ? p / r * tan(off) / tan(feedHalf) : vec2(0.0);
    q.y *= feedAspect;
    feedUv = q * 0.5 + 0.5;
    // Past the flat picture's edge, the fish-eye's corners: dark, softly.
    float edge = max(abs(q.x), abs(q.y));
    feedShown = 1.0 - smoothstep(0.96, 1.0, edge);
  }
  vec4 sampledDiffuseColor = texture2D(map, clamp(feedUv, 0.0, 1.0));
  diffuseColor *= sampledDiffuseColor;
  diffuseColor.rgb *= feedShown;
#endif
`;

/** The material a feed's picture (`map`, rendered by `aimFeed`) is shown with on the screen, tinted `color`. */
export function feedMaterial(map: Texture, lens: FeedLens, color: number) {
  const material = new MeshBasicMaterial({ map, color });
  const uniforms: Record<string, IUniform> = {
    feedHalf: { value: lens.halfAngle },
    feedAspect: { value: FEED_ASPECT },
    feedFisheye: { value: lens.fisheye ? 1 : 0 }
  };
  material.onBeforeCompile = (shader) => {
    Object.assign(shader.uniforms, uniforms);
    shader.fragmentShader = shader.fragmentShader
      .replace('void main() {', 'uniform float feedHalf, feedAspect, feedFisheye;\nvoid main() {')
      .replace('#include <map_fragment>', FISHEYE_GLSL);
  };
  return material;
}
