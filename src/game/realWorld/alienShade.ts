import { Color, Mesh, MeshBasicMaterial, MeshToonMaterial, type Material, type Object3D } from 'three';
import { NIGHT_LAB } from './toon';

/** What an alien's body fades to where Danilo can't make it out: the dark itself, so only the ink shows, faintly. */
const UNSEEN = new Color(0x0f1328);
/** The rim of light round an alien in the dark: cold, like the night outside. */
const RIM_COLOUR = new Color(NIGHT_LAB.glass);
/** How bright the rim gets at its strongest, and how tight to the silhouette it hugs. */
const RIM_MAX = 0.55;
const RIM_POWER = 2.5;
/** Steps of a few percent: no need to recolour every frame. */
const STEPS = 32;

export interface AlienShade {
  /**
   * Draw it as Danilo makes it out: `clarity` (0..1, from the core's
   * `clarity`) how clearly, `exposure` (0..1, the core's `exposure` of the
   * light where it stands) how lit. Unclear, its body fades into the dark;
   * its eyes glint and a rim of light catches its edge a little before the
   * rest of it can be made out, and the rim only in the dark.
   */
  show(clarity: number, exposure: number): void;
  dispose(): void;
}

/** A material of the alien's own, and the colour it was given. */
interface Own<M extends MeshToonMaterial | MeshBasicMaterial> {
  material: M;
  base: Color;
}

/**
 * An alien's body drawn by the visibility rule (#266): its materials made
 * its own (they're shared with the props otherwise), so each alien can fade
 * into the dark on its own. The glowing eyes (the basic materials) are its
 * glints; a rim of light is added to the rest. No rules here: the core
 * decides how clearly it's seen.
 */
export function shadeAlien(root: Object3D): AlienShade {
  const toons = new Map<Material, Own<MeshToonMaterial>>();
  const eyes = new Map<Material, Own<MeshBasicMaterial>>();
  const rim = { value: 0 };
  const own = (material: Material): Material => {
    if (material instanceof MeshToonMaterial) {
      let mine = toons.get(material);
      if (!mine) {
        const copy = material.clone();
        copy.onBeforeCompile = (shader) => {
          shader.uniforms.rimStrength = rim;
          shader.uniforms.rimColour = { value: RIM_COLOUR };
          shader.fragmentShader = shader.fragmentShader
            .replace('void main() {', 'uniform float rimStrength;\nuniform vec3 rimColour;\nvoid main() {')
            .replace(
              '#include <opaque_fragment>',
              `#include <opaque_fragment>
              float facing = abs(dot(normalize(normal), normalize(vViewPosition)));
              gl_FragColor.rgb += rimColour * rimStrength * pow(1.0 - facing, ${RIM_POWER.toFixed(1)});`
            );
        };
        copy.customProgramCacheKey = () => 'alien-rim';
        toons.set(material, (mine = { material: copy, base: material.color.clone() }));
      }
      return mine.material;
    }
    if (material instanceof MeshBasicMaterial) {
      let mine = eyes.get(material);
      if (!mine) eyes.set(material, (mine = { material: material.clone(), base: material.color.clone() }));
      return mine.material;
    }
    return material;
  };
  root.traverse((object) => {
    if (object instanceof Mesh && !Array.isArray(object.material)) object.material = own(object.material);
  });

  let shown = -1;
  return {
    show(clarity, exposure) {
      const step = Math.round(clarity * STEPS) / STEPS;
      const lit = Math.round(exposure * STEPS) / STEPS;
      const key = step * (STEPS + 1) + lit;
      if (key === shown) return;
      shown = key;
      // The glints and the rim come before the body: a shape you can just make out.
      const glint = Math.sqrt(step);
      for (const { material, base } of toons.values()) material.color.copy(UNSEEN).lerp(base, step);
      for (const { material, base } of eyes.values()) material.color.copy(UNSEEN).lerp(base, glint);
      rim.value = RIM_MAX * glint * (1 - lit);
    },
    dispose() {
      for (const { material } of toons.values()) material.dispose();
      for (const { material } of eyes.values()) material.dispose();
    }
  };
}
