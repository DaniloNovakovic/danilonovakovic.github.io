import { BoxGeometry, Group, Mesh, MeshBasicMaterial, PointLight, Scene } from 'three';
import { describe, expect, it } from 'vitest';
import { measureRender, type MeasuredRenderer } from './renderStats';

/** A renderer whose every pass adds 2 draw calls and 24 triangles, as three's `info` counts them. */
function fakeRenderer() {
  const renderer = {
    info: {
      autoReset: true,
      render: { calls: 0, triangles: 0 },
      programs: [{}, {}, {}],
      reset() {
        renderer.info.render = { calls: 0, triangles: 0 };
      }
    },
    finished: 0,
    getContext: () => ({
      finish() {
        renderer.finished++;
      }
    })
  };
  const pass = () => {
    renderer.info.render.calls += 2;
    renderer.info.render.triangles += 24;
  };
  return { renderer: renderer satisfies MeasuredRenderer, pass };
}

describe('measureRender', () => {
  it('sums every pass of one frame, waits for the GPU each frame, and leaves autoReset as it was', () => {
    const { renderer, pass } = fakeRenderer();
    const stats = measureRender(renderer, new Scene(), () => (pass(), pass(), pass()), 5);
    expect(stats.calls).toBe(6);
    expect(stats.triangles).toBe(72);
    expect(renderer.finished).toBe(5);
    expect(renderer.info.autoReset).toBe(true);
    expect(stats.programs).toBe(3);
  });

  it('counts meshes, the ones drawn, shared geometry and materials, and visible lights by type', () => {
    const { renderer } = fakeRenderer();
    const scene = new Scene();
    const box = new BoxGeometry();
    const paint = new MeshBasicMaterial();
    const hidden = new Group();
    hidden.visible = false;
    hidden.add(new Mesh(box, paint), new PointLight());
    scene.add(
      new Mesh(box, paint),
      new Mesh(new BoxGeometry(), [paint, new MeshBasicMaterial()]),
      new PointLight(),
      hidden
    );

    const stats = measureRender(renderer, scene, () => {}, 1);
    expect(stats).toMatchObject({
      meshes: 3,
      visibleMeshes: 2,
      geometries: 2,
      materials: 2,
      lights: { PointLight: 1 }
    });
  });
});
