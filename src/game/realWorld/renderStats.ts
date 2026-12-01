import type { BufferGeometry, Light, Material, Mesh, Object3D } from 'three';

/** What one frame of the real world costs to draw: for performance checks through the debug hook. */
export interface RenderStats {
  /** Median time for one full frame (every pass), waiting for the GPU to finish, in ms. */
  msPerFrame: number;
  /** Draw calls and triangles in one full frame, summed over every pass. */
  calls: number;
  triangles: number;
  /** Meshes and lines in the scene, and how many of them are drawn (visible down their parents). */
  meshes: number;
  visibleMeshes: number;
  /** Distinct geometries and materials among the meshes. */
  geometries: number;
  materials: number;
  /** Visible lights by type (`PointLight`, …): each one is looped over by every lit pixel. */
  lights: Record<string, number>;
  /** Shader programs compiled so far. */
  programs: number;
}

/** The slice of a WebGLRenderer the measuring needs. */
export interface MeasuredRenderer {
  info: {
    autoReset: boolean;
    reset(): void;
    render: { calls: number; triangles: number };
    programs: unknown[] | null;
  };
  getContext(): { finish(): void };
}

const median = (values: number[]) => {
  const sorted = [...values].sort((a, b) => a - b);
  return sorted[Math.floor(sorted.length / 2)] ?? 0;
};

type Drawable = Mesh & { isMesh?: boolean; isLine?: boolean };

/**
 * Draws `frames` frames with `drawFrame` (every pass of one frame), each timed
 * to the GPU's finish, and counts what the scene holds. Headless timings are
 * only comparable with each other: compare before and after, not to a budget.
 */
export function measureRender(
  renderer: MeasuredRenderer,
  scene: Object3D,
  drawFrame: () => void,
  frames = 30
): RenderStats {
  const gl = renderer.getContext();
  const { info } = renderer;
  const autoReset = info.autoReset;
  info.autoReset = false;
  const times: number[] = [];
  let calls = 0;
  let triangles = 0;
  try {
    for (let i = 0; i < Math.max(1, frames); i++) {
      info.reset();
      const start = performance.now();
      drawFrame();
      gl.finish();
      times.push(performance.now() - start);
      ({ calls, triangles } = info.render);
    }
  } finally {
    info.autoReset = autoReset;
  }

  let meshes = 0;
  let visibleMeshes = 0;
  const geometries = new Set<BufferGeometry>();
  const materials = new Set<Material>();
  const lights: Record<string, number> = {};
  scene.traverse((object) => {
    const drawable = object as Drawable;
    if (!drawable.isMesh && !drawable.isLine) return;
    meshes++;
    geometries.add(drawable.geometry);
    for (const material of ([] as Material[]).concat(drawable.material)) materials.add(material);
  });
  scene.traverseVisible((object) => {
    const drawable = object as Drawable;
    if (drawable.isMesh || drawable.isLine) visibleMeshes++;
    if ((object as Light).isLight) lights[object.type] = (lights[object.type] ?? 0) + 1;
  });

  return {
    msPerFrame: Math.round(median(times) * 100) / 100,
    calls,
    triangles,
    meshes,
    visibleMeshes,
    geometries: geometries.size,
    materials: materials.size,
    lights,
    programs: info.programs?.length ?? 0
  };
}
