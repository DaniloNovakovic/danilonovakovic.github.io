import {
  Color,
  DepthTexture,
  Mesh,
  MeshNormalMaterial,
  OrthographicCamera,
  PlaneGeometry,
  Scene,
  ShaderMaterial,
  Vector2,
  Vector3,
  WebGLRenderTarget,
  Matrix4,
  type IUniform,
  type Object3D,
  type PerspectiveCamera,
  type WebGLRenderer
} from 'three';

/** Ink line weight in CSS pixels (Danilo, #144: a little under the prototype's 2.2). */
const LINE_CSS_PX = 1.8;
const WOBBLE = 0.9;
/** Night vision (#305): how hard the dark is lifted (the colour's brightness, linear, times this). */
const NIGHT_GAIN = 14;

/**
 * How the fills come out under the ink. `colour`: as lit (the ship). `hatch`
 * (#274, the flight): on a black card, each fill's brightness becomes pen
 * hatching in the ink's colour, light parts solid, mid tones cross-hatched,
 * dark ones single strokes or bare card; strongly coloured pixels (shots,
 * danger) keep their colour.
 */
export type InkTone = 'colour' | 'hatch';

/** An ink look: everything optional, the ship's look by default. */
export interface InkLook {
  tone?: InkTone;
  /** Line weight and wobble, in CSS pixels and a share of the weight. */
  line?: number;
  wobble?: number;
  /** `hatch`: the card under the ink. */
  paper?: number;
  /** `hatch`: the gap between strokes, CSS pixels. */
  spacing?: number;
  /** `hatch`: the brightness (linear) where strokes start, cross-hatching starts, and it goes solid. */
  levels?: readonly [number, number, number];
  /** `hatch`: a pixel at least this colourful (max - min channel) keeps its colour. */
  spot?: number;
  /** `hatch`: paper grain on the card, 0..1. */
  grain?: number;
  /** The ship (#305): drawn as night vision as far as `setNight` says. */
  nightVision?: boolean;
}

/** A step painted on every surface after lighting, before the ink: `glsl` defines `vec3 overlay(vec3 colour, vec3 world, vec3 normal)`. */
export interface ScreenOverlay {
  uniforms: Record<string, IUniform>;
  glsl: string;
}

const TONES: Record<InkTone, number> = { colour: 0, hatch: 1 };

const FRAGMENT = /* glsl */ `
  uniform sampler2D tColor, tDepth, tNormal;
  #ifdef OVERLAY
  uniform mat4 projInv, camWorld;
  #endif
  uniform vec2 res;
  uniform float thick, wobble, near, far, boil, spacing, spot, grain;
  uniform vec3 ink, paper, levels;
  varying vec2 vUv;
  float lin(float d) { float z = d * 2.0 - 1.0; return (2.0 * near * far) / (far + near - z * (far - near)); }
  float hash(vec2 p) { return fract(sin(dot(p, vec2(12.9898, 78.233))) * 43758.5453); }
  float noise(vec2 p) {
    vec2 i = floor(p), f = fract(p);
    f = f * f * (3.0 - 2.0 * f);
    return mix(mix(hash(i), hash(i + vec2(1.0, 0.0)), f.x), mix(hash(i + vec2(0.0, 1.0)), hash(i + vec2(1.0, 1.0)), f.x), f.y);
  }
  #ifdef NIGHT
  uniform float night, nightSeed;
  // Night vision (#305): the dark lifted into a low-colour green, fading off with distance and
  // towards the edges, under a fine grain. Lines stay ink.
  vec3 nightView(vec3 c, float depth) {
    float lifted = 1.0 - exp(-dot(c, vec3(0.299, 0.587, 0.114)) * NIGHT_GAIN);
    float reach = clamp(1.2 - depth / 9.0, 0.2, 1.0);
    vec2 q = (vUv - 0.5) * vec2(res.x / res.y, 1.0);
    float rim = mix(0.35, 1.0, smoothstep(0.85, 0.3, length(q)));
    float grain = hash(floor(vUv * res / 2.0) + nightSeed * 7.31) - 0.5;
    return vec3(0.34, 1.0, 0.44) * max(0.0, (0.05 + 0.85 * lifted * reach) * rim + grain * 0.09);
  }
  #endif
  float d0; vec3 n0;
  float edgeAt(vec2 uv, vec2 o) {
    float d = lin(texture2D(tDepth, uv + o).x);
    vec3 n = texture2D(tNormal, uv + o).xyz * 2.0 - 1.0;
    float depthEdge = step(0.06 * d0 + 0.05, abs(d - d0));
    float normalEdge = step(0.35, 1.0 - dot(n, n0));
    return max(depthEdge, normalEdge);
  }
  #if TONE == 1
  // A pen stroke every spacing pixels along u, w its share of the gap: 1 on the stroke.
  float strokes(float u, float w) {
    float d = abs(fract(u) - 0.5) * 2.0;
    return 1.0 - smoothstep(w, w + 0.18, d);
  }
  // How much of the card the pen covers at this brightness: none, strokes, cross-hatching, solid.
  float cover(float tone, vec2 p) {
    if (tone >= levels.z) return 1.0;
    if (tone < levels.x) return 0.0;
    // The strokes wander a little, and are redrawn with the boil.
    float n = (noise(p / 38.0 + boil * 5.3) - 0.5) * 0.6;
    float a = strokes((p.x + p.y) / spacing + n, 0.22);
    if (tone < levels.y) return a;
    return max(a, strokes((p.x - p.y) / spacing - n, 0.22));
  }
  #endif
  void main() {
    vec2 px = 1.0 / res;
    vec2 seed = vec2(boil * 7.13, boil * 3.71);
    vec2 w = (vec2(noise(vUv * res / 55.0 + seed), noise(vUv * res / 55.0 + 17.0 + seed)) - 0.5) * wobble * thick * px;
    vec2 uv = vUv + w;
    d0 = lin(texture2D(tDepth, uv).x);
    n0 = texture2D(tNormal, uv).xyz * 2.0 - 1.0;
    vec2 o = thick * px;
    float e = 0.0;
    e = max(e, edgeAt(uv, vec2(o.x, 0.0))); e = max(e, edgeAt(uv, vec2(-o.x, 0.0)));
    e = max(e, edgeAt(uv, vec2(0.0, o.y))); e = max(e, edgeAt(uv, vec2(0.0, -o.y)));
    e = max(e, edgeAt(uv, o * 0.7)); e = max(e, edgeAt(uv, -o * 0.7));
    e = max(e, edgeAt(uv, vec2(o.x, -o.y) * 0.7)); e = max(e, edgeAt(uv, vec2(-o.x, o.y) * 0.7));
    // The ink thins out with distance, like a pen lifting.
    float fade = clamp(1.15 - d0 / 34.0, 0.35, 1.0);
    vec3 c = texture2D(tColor, vUv).rgb;
  #ifdef OVERLAY
    // Each pixel's place in the world and its facing, for a step painted on the surfaces (#292).
    vec4 v = projInv * vec4(vUv * 2.0 - 1.0, texture2D(tDepth, vUv).x * 2.0 - 1.0, 1.0);
    vec3 world = (camWorld * vec4(v.xyz / v.w, 1.0)).xyz;
    vec3 normal = normalize(mat3(camWorld) * (texture2D(tNormal, vUv).xyz * 2.0 - 1.0));
    c = overlay(c, world, normal);
  #endif
  #ifdef NIGHT
    if (night > 0.0) c = mix(c, nightView(c, d0), night);
  #endif
  #if TONE == 1
    vec2 p = vUv * res;
    float chroma = max(c.r, max(c.g, c.b)) - min(c.r, min(c.g, c.b));
    vec3 base = mix(paper, ink, cover(dot(c, vec3(0.299, 0.587, 0.114)), p));
    base += (noise(p * 0.9 + boil * 13.0) - 0.5) * grain;
    // Spot colour stays itself.
    c = mix(base, c, step(spot, chroma));
  #endif
    gl_FragColor = vec4(mix(c, ink, e * fade), 1.0);
    #include <colorspace_fragment>
  }
`;

export interface InkPass {
  resize(): void;
  /**
   * Draw `scene` with ink lines; objects tagged `userData.noInk` get no
   * outline. `boil` reseeds the lines' wobble (and the hatching's): step it a
   * few times a second for hand-drawn line boil; hold it still for none.
   */
  render(scene: Scene, camera: PerspectiveCamera, boil?: number): void;
  /** With `nightVision` (#305): how far the view is night vision, 0..1, and the grain's seed. */
  setNight(amount: number, seed: number): void;
  dispose(): void;
}

/**
 * Screen-space ink (ADR-0007): edges come from depth and normals, so the line
 * keeps one weight at any distance, with a slight hand-drawn wobble. `look`
 * turns the fills into pen hatching on a black card (#274);
 * left out, it's the ship's look. `overlay`: a step painted on every
 * surface after lighting, before the ink (the cameras' coverage, #292).
 * `look.nightVision`: the ship's night vision in full dark (#305), as far as `setNight` says.
 */
export function createInkPass(
  renderer: WebGLRenderer,
  camera: PerspectiveCamera,
  ink: number,
  look: InkLook = {},
  overlay?: ScreenOverlay
): InkPass {
  const size = new Vector2();
  const colorTarget = new WebGLRenderTarget(1, 1, { depthTexture: new DepthTexture(1, 1) });
  const normalTarget = new WebGLRenderTarget(1, 1);
  const normalMaterial = new MeshNormalMaterial();
  const line = look.line ?? LINE_CSS_PX;
  const spacing = look.spacing ?? 5;
  const material = new ShaderMaterial({
    defines: {
      TONE: TONES[look.tone ?? 'colour'],
      ...(overlay ? { OVERLAY: 1 } : {}),
      ...(look.nightVision ? { NIGHT: 1, NIGHT_GAIN: NIGHT_GAIN.toFixed(1) } : {})
    },
    uniforms: {
      ...overlay?.uniforms,
      projInv: { value: new Matrix4() },
      camWorld: { value: new Matrix4() },
      tColor: { value: colorTarget.texture },
      tDepth: { value: colorTarget.depthTexture },
      tNormal: { value: normalTarget.texture },
      res: { value: new Vector2() },
      thick: { value: line },
      wobble: { value: look.wobble ?? WOBBLE },
      near: { value: camera.near },
      far: { value: camera.far },
      ink: { value: new Color(ink) },
      paper: { value: new Color(look.paper ?? 0x000000) },
      boil: { value: 0 },
      spacing: { value: spacing },
      levels: { value: new Vector3(...(look.levels ?? [0.05, 0.2, 0.6])) },
      spot: { value: look.spot ?? 0.3 },
      grain: { value: look.grain ?? 0 },
      night: { value: 0 },
      nightSeed: { value: 0 }
    },
    vertexShader: 'varying vec2 vUv; void main() { vUv = uv; gl_Position = vec4(position.xy, 0.0, 1.0); }',
    fragmentShader: overlay ? FRAGMENT.replace('varying vec2 vUv;', `varying vec2 vUv;\n${overlay.glsl}`) : FRAGMENT
  });
  const quadGeometry = new PlaneGeometry(2, 2);
  const quadScene = new Scene();
  quadScene.add(new Mesh(quadGeometry, material));
  const quadCamera = new OrthographicCamera(-1, 1, 1, -1, 0, 1);
  const hidden: Object3D[] = [];

  return {
    resize() {
      renderer.getDrawingBufferSize(size);
      colorTarget.setSize(size.x, size.y);
      normalTarget.setSize(size.x, size.y);
      material.uniforms.res.value.copy(size);
    },
    render(scene, view, boil = 0) {
      material.uniforms.thick.value = line * renderer.getPixelRatio();
      material.uniforms.spacing.value = spacing * renderer.getPixelRatio();
      material.uniforms.boil.value = boil;
      material.uniforms.projInv.value.copy(view.projectionMatrixInverse);
      material.uniforms.camWorld.value.copy(view.matrixWorld);
      renderer.setRenderTarget(colorTarget);
      renderer.render(scene, view);

      hidden.length = 0;
      scene.traverseVisible((object) => {
        if (object.userData.noInk) hidden.push(object);
      });
      for (const object of hidden) object.visible = false;
      const background = scene.background;
      scene.background = null;
      scene.overrideMaterial = normalMaterial;
      renderer.setRenderTarget(normalTarget);
      renderer.setClearColor(0x8080ff, 1);
      renderer.render(scene, view);
      scene.overrideMaterial = null;
      scene.background = background;
      for (const object of hidden) object.visible = true;

      renderer.setRenderTarget(null);
      renderer.render(quadScene, quadCamera);
    },
    setNight(amount, seed) {
      material.uniforms.night.value = amount;
      material.uniforms.nightSeed.value = seed;
    },
    dispose() {
      colorTarget.depthTexture?.dispose();
      colorTarget.dispose();
      normalTarget.dispose();
      normalMaterial.dispose();
      material.dispose();
      quadGeometry.dispose();
    }
  };
}
