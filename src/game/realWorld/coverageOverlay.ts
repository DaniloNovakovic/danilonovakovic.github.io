import {
  Color,
  DataTexture,
  Matrix4,
  NearestFilter,
  RedFormat,
  UnsignedByteType,
  Vector3,
  Vector4,
  type IUniform
} from 'three';
import {
  COVERAGE_MAX_CAMERAS,
  MOUNT_SLACK,
  SURFACE_REACH,
  type CameraPlan,
  type CoverageGrid
} from '@/game/core/realWorld';
import type { ScreenOverlay } from './inkPass';

/**
 * The cameras' coverage painted on every surface they see (#292): floor,
 * walls and props, in green diagonal hatching, so it reads as the security
 * system's, never as a watching alien's pink cone. A screen-space step of
 * the ink pass's composite (`ScreenOverlay`): each pixel's room position comes
 * from the depth buffer and its facing from the normal buffer, and is judged
 * the core's way (`surfaceCovered`) against its `CoverageGrid`. Nothing extra
 * is drawn into the scene, so a terminal's feeds (rendered straight from
 * the scene) never show it, and it stays apart from the lighting. No rules here.
 */

/** The hatching's green: the terminals' own screen green, brighter. */
const HATCH_GREEN = 0x1fe87a;
/** A stripe every this many metres, measured along x + y + z: diagonal on the floor and on every wall. */
const HATCH_PERIOD = 0.32;
/** A stripe's share of the period. */
const HATCH_WIDTH = 0.38;
/** How strong it shows: a camera watching, and one hacked off (dimmed: it's off, for now). */
export const COVERAGE_STRENGTH = { on: 0.7, off: 0.32 } as const;

/** What one floor shows: its grid, its cameras, how strong each shows (0: not), and from world into its room's coordinates. */
export interface CoverageLayer {
  grid: CoverageGrid;
  plans: readonly CameraPlan[];
  strengths: readonly number[];
  toRoom: Matrix4;
}

export interface CoverageOverlay extends ScreenOverlay {
  /** Show `layer` (the floor Danilo's on), or nothing. */
  show(layer: CoverageLayer | null): void;
  dispose(): void;
}

const GLSL = /* glsl */ `
  #define COVER_MAX ${COVERAGE_MAX_CAMERAS}
  uniform sampler2D tCover;
  uniform mat4 coverToRoom;
  uniform vec4 coverGrid; // x0, z0, cols, rows
  uniform float coverStep, coverOn;
  uniform vec3 coverLens[COVER_MAX];
  uniform vec3 coverMount[COVER_MAX]; // the way out of its wall (x, z), and the lens's distance out from it
  uniform float coverStrength[COVER_MAX];
  uniform vec3 coverColour;
  vec3 overlay(vec3 c, vec3 world, vec3 n) {
    vec3 p = (coverToRoom * vec4(world, 1.0)).xyz;
    // The stripes, worked out before any branch so their smoothing (fwidth) holds.
    float u = (p.x + p.y + p.z) / ${HATCH_PERIOD.toFixed(3)};
    float aa = fwidth(u) * 2.0;
    float d = abs(fract(u) - 0.5) * 2.0;
    float stripe = 1.0 - smoothstep(${HATCH_WIDTH.toFixed(3)} - aa, ${HATCH_WIDTH.toFixed(3)} + aa, 1.0 - d);
    // Far off, the stripes blur into an even tint rather than shimmer.
    stripe = mix(stripe, ${HATCH_WIDTH.toFixed(3)}, clamp(aa - 0.5, 0.0, 1.0));
    if (coverOn < 0.5) return c;
    vec3 rn = normalize(mat3(coverToRoom) * n);
    // Judged where someone standing against it would be: the core's SURFACE_REACH.
    vec2 q = p.xz + rn.xz * ${SURFACE_REACH.toFixed(3)};
    vec2 cell = floor((q - coverGrid.xy) / coverStep);
    if (cell.x < 0.0 || cell.y < 0.0 || cell.x >= coverGrid.z || cell.y >= coverGrid.w) return c;
    float bits = floor(texture2D(tCover, (cell + 0.5) / coverGrid.zw).r * 255.0 + 0.5);
    float s = 0.0;
    for (int i = 0; i < COVER_MAX; i++) {
      float bit = mod(floor(bits / exp2(float(i))), 2.0);
      vec3 lens = coverLens[i];
      vec3 mount = coverMount[i];
      bool wall = dot(p.xz - lens.xz, mount.xy) <= ${MOUNT_SLACK.toFixed(3)} - mount.z;
      // Seen by camera i: in its cell, not above its lens, facing it, not its own wall.
      if (bit > 0.5 && p.y <= lens.y && dot(rn, lens - p) > 0.0 && !wall) s = max(s, coverStrength[i]);
    }
    return mix(c, coverColour, stripe * s);
  }
`;

/** The coverage overlay, showing nothing until it's given a layer. */
export function createCoverageOverlay(): CoverageOverlay {
  let texture: DataTexture | null = null;
  let uploaded: CoverageGrid | null = null;
  const lenses = Array.from({ length: COVERAGE_MAX_CAMERAS }, () => new Vector3());
  const mounts = Array.from({ length: COVERAGE_MAX_CAMERAS }, () => new Vector3());
  const strengths = new Array<number>(COVERAGE_MAX_CAMERAS).fill(0);
  const uniforms: Record<string, IUniform> = {
    tCover: { value: null },
    coverToRoom: { value: new Matrix4() },
    coverGrid: { value: new Vector4() },
    coverStep: { value: 1 },
    coverOn: { value: 0 },
    coverLens: { value: lenses },
    coverMount: { value: mounts },
    coverStrength: { value: strengths },
    coverColour: { value: new Color(HATCH_GREEN) }
  };
  /** The grid's cells as a texture, one byte a cell, made again only when the grid is a new one. */
  const upload = (grid: CoverageGrid) => {
    if (grid === uploaded) return;
    uploaded = grid;
    texture?.dispose();
    texture = new DataTexture(grid.cells, Math.max(1, grid.cols), Math.max(1, grid.rows), RedFormat, UnsignedByteType);
    texture.magFilter = texture.minFilter = NearestFilter;
    texture.generateMipmaps = false;
    texture.unpackAlignment = 1;
    texture.needsUpdate = true;
    uniforms.tCover.value = texture;
    uniforms.coverGrid.value.set(grid.x0, grid.z0, grid.cols, grid.rows);
    uniforms.coverStep.value = grid.step;
  };
  return {
    uniforms,
    glsl: GLSL,
    show(layer) {
      const on = !!layer && layer.grid.cols > 0 && layer.strengths.some((s) => s > 0);
      uniforms.coverOn.value = on ? 1 : 0;
      if (!on) return;
      upload(layer.grid);
      uniforms.coverToRoom.value.copy(layer.toRoom);
      strengths.fill(0);
      layer.plans.forEach(({ lens }, i) => {
        lenses[i].set(lens.x, lens.y, lens.z);
        const mount = layer.grid.mounts[i];
        mounts[i].set(mount.x, mount.z, mount.out);
        strengths[i] = layer.strengths[i] ?? 0;
      });
    },
    dispose() {
      texture?.dispose();
    }
  };
}
