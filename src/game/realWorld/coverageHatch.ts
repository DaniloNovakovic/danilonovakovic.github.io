import {
  BufferAttribute,
  BufferGeometry,
  CanvasTexture,
  DoubleSide,
  Mesh,
  MeshBasicMaterial,
  RepeatWrapping,
  SRGBColorSpace
} from 'three';
import type { CellCenter } from '@/game/core/realWorld';

/**
 * A camera's coverage drawn on the floor (#270): green diagonal hatching over
 * each square the core's `cameraCoverage` gives, so it reads as the security
 * system's, never as a watching alien's pink cone. No rules here.
 */

/** The hatching's green: the terminals' own screen green, brighter. */
const HATCH_GREEN = 0x5cff9d;
/** The hatching repeats every this many metres along x and z: a stripe every half of it. */
const HATCH_PERIOD = 0.6;
/** Just over the floor, under the cones (0.03). */
const HATCH_LIFT = 0.02;
/** How strong it shows: a terminal's own cameras, and one hacked off (dimmed: it's off, for now). */
export const HATCH_OPACITY = { switched: 0.75, off: 0.3 } as const;
/** The tile's size, in pixels. */
const TILE = 64;

/** One tile of white diagonal stripes on clear, that repeats seamlessly. */
function hatchTexture() {
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = TILE;
  const g = canvas.getContext('2d');
  if (g) {
    g.strokeStyle = '#ffffff';
    g.lineWidth = TILE * 0.14;
    g.lineCap = 'square';
    // Two stripes per tile, and their ends at the corners, so the tiles join up.
    for (const k of [-1, -0.5, 0, 0.5, 1]) {
      g.beginPath();
      g.moveTo(k * TILE, TILE);
      g.lineTo(k * TILE + TILE, 0);
      g.stroke();
    }
  }
  const texture = new CanvasTexture(canvas);
  texture.colorSpace = SRGBColorSpace;
  texture.wrapS = texture.wrapT = RepeatWrapping;
  return texture;
}

/** The squares round `points`, `step` across, flat on the floor; the hatching laid in world space, so squares join up. */
function squares(points: readonly CellCenter[], step: number) {
  const position = new Float32Array(points.length * 12);
  const uv = new Float32Array(points.length * 8);
  const index: number[] = [];
  const half = step / 2;
  points.forEach(({ x, z }, i) => {
    const corners = [
      [x - half, z - half],
      [x + half, z - half],
      [x + half, z + half],
      [x - half, z + half]
    ];
    corners.forEach(([cx, cz], c) => {
      position.set([cx, HATCH_LIFT, cz], i * 12 + c * 3);
      uv.set([cx / HATCH_PERIOD, cz / HATCH_PERIOD], i * 8 + c * 2);
    });
    const at = i * 4;
    index.push(at, at + 2, at + 1, at, at + 3, at + 2);
  });
  const geometry = new BufferGeometry();
  geometry.setAttribute('position', new BufferAttribute(position, 3));
  geometry.setAttribute('uv', new BufferAttribute(uv, 2));
  geometry.setIndex(index);
  return geometry;
}

export interface CoverageHatch {
  mesh: Mesh;
  /** Hatch these points' squares (in the room's own coordinates); the last ones go. */
  setPoints(points: readonly CellCenter[], step: number): void;
  /** How strong it shows, 0..1. */
  setOpacity(opacity: number): void;
  dispose(): void;
}

/** One camera's hatching, empty and hidden until it's given points and shown. Every hatch shares one `texture`. */
function coverageHatch(texture: CanvasTexture): CoverageHatch {
  const material = new MeshBasicMaterial({
    color: HATCH_GREEN,
    map: texture,
    transparent: true,
    depthWrite: false,
    side: DoubleSide
  });
  const mesh = new Mesh(new BufferGeometry(), material);
  mesh.userData.noInk = true;
  mesh.frustumCulled = false;
  mesh.visible = false;
  return {
    mesh,
    setPoints(points, step) {
      mesh.geometry.dispose();
      mesh.geometry = squares(points, step);
    },
    setOpacity(opacity) {
      material.opacity = opacity;
    },
    dispose() {
      mesh.geometry.dispose();
      material.dispose();
    }
  };
}

/** `count` cameras' hatchings, sharing one stripe texture. */
export function coverageHatches(count: number) {
  const texture = hatchTexture();
  const hatches = Array.from({ length: count }, () => coverageHatch(texture));
  return {
    hatches,
    dispose() {
      for (const hatch of hatches) hatch.dispose();
      texture.dispose();
    }
  };
}
