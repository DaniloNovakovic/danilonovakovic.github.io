import {
  BoxGeometry,
  BufferGeometry,
  CapsuleGeometry,
  CircleGeometry,
  ConeGeometry,
  CylinderGeometry,
  DoubleSide,
  Float32BufferAttribute,
  Group,
  IcosahedronGeometry,
  Mesh,
  MeshBasicMaterial,
  Points,
  PointsMaterial,
  RingGeometry,
  SphereGeometry,
  TorusGeometry,
  type Material,
  type Object3D
} from 'three';
import { insectOfficer, type Alien } from '../insectAlien';
import { glass, type PropKit } from '../labProps';
import { CONE_OPACITY } from '../sightCone';
import { NIGHT_LAB, seededRandom, type Toon } from '../toon';

/**
 * Flight Home's low-poly toon pieces (#239, #240): Danilo's ship, the drones,
 * the crewed saucers, the escape bubbles, the fled crew's pods, the
 * shots of both kinds, and the stars. Every piece faces up the field
 * (-z); the ink pass outlines everything but the glowing things and the stars.
 */

/** The cleaning drones' enamel (their bigger siblings fly), Danilo's hull, space. */
export const FLIGHT_COLOURS = {
  space: 0x070a18,
  hull: 0x5468a8,
  wing: 0x8b8fa8,
  canopy: 0x9fb4ff,
  engine: 0xffd36e,
  drone: 0x6f7d9e,
  droneDark: 0x3a4466,
  lens: 0xff5b4a,
  shot: 0xffd36e,
  bolt: 0xff9fbf,
  spike: 0xff5a1f,
  saucer: 0x8a93b8,
  saucerDark: 0x3d4570,
  saucerLight: 0x9fe8c8,
  saucerLightOut: 0x1d2440,
  chitin: 0x3b2440,
  eye: 0xe0306a,
  star: 0xe9e4cf,
  /** A hit's flash over an enemy, and a knock-out's spark (#277). */
  flash: 0xffffff,
  /** A bubble's rim and glint: what says "round glass" from above. */
  bubbleRim: 0xe8f0ff
} as const;

const noInk = <T extends Object3D>(object: T): T => {
  object.userData.noInk = true;
  return object;
};

function place<T extends Object3D>(object: T, x = 0, y = 0, z = 0): T {
  object.position.set(x, y, z);
  return object;
}

/** Danilo's ship: a wedge hull nose-first up the field, swept wings, a glass canopy, the engine glowing behind. */
export function danilosShip(toon: Toon) {
  const root = new Group();
  const hull = new Mesh(new ConeGeometry(0.55, 1.8, 4), toon(FLIGHT_COLOURS.hull));
  hull.rotation.set(-Math.PI / 2, Math.PI / 4, 0);
  hull.scale.set(1, 1, 0.45);
  root.add(hull);
  for (const side of [-1, 1]) {
    const wing = place(new Mesh(new BoxGeometry(1.1, 0.08, 0.6), toon(FLIGHT_COLOURS.wing)), side * 0.7, 0, 0.35);
    wing.rotation.y = side * 0.35;
    root.add(wing);
  }
  const canopy = place(new Mesh(new SphereGeometry(0.24, 8, 6), toon(FLIGHT_COLOURS.canopy)), 0, 0.16, -0.05);
  canopy.scale.set(1, 0.7, 1.6);
  root.add(canopy);
  const engine = noInk(
    place(new Mesh(new CylinderGeometry(0.18, 0.12, 0.12, 8), glow(FLIGHT_COLOURS.engine)), 0, 0, 0.9)
  );
  engine.rotation.x = Math.PI / 2;
  root.add(engine);
  return root;
}

const glowMaterials = new Map<number, MeshBasicMaterial>();
/** Unlit, for what glows: no shading, no ink. */
function glow(colour: number) {
  let material = glowMaterials.get(colour);
  if (!material) {
    material = new MeshBasicMaterial({ color: colour, fog: false });
    glowMaterials.set(colour, material);
  }
  return material;
}

/** A sweep drone: the cleaning drone's bigger, flying sibling. A dome on a rim, four rotors, a red lens forward. */
export function sweepDrone(toon: Toon) {
  const root = new Group();
  const shell = toon(FLIGHT_COLOURS.drone);
  const dark = toon(FLIGHT_COLOURS.droneDark);
  const dome = new Mesh(new SphereGeometry(0.5, 10, 6, 0, Math.PI * 2, 0, Math.PI / 2), shell);
  dome.scale.y = 0.55;
  root.add(dome, place(new Mesh(new CylinderGeometry(0.52, 0.46, 0.14, 10), dark), 0, -0.04));
  const rotors: Mesh[] = [];
  for (const angle of [0.25, 0.75, 1.25, 1.75].map((turn) => turn * Math.PI)) {
    const x = Math.cos(angle) * 0.62;
    const z = Math.sin(angle) * 0.62;
    const arm = place(new Mesh(new BoxGeometry(0.34, 0.05, 0.06), dark), x * 0.7, 0, z * 0.7);
    arm.rotation.y = -angle;
    const rotor = place(new Mesh(new CylinderGeometry(0.2, 0.2, 0.03, 8), shell), x, 0.05, z);
    rotors.push(rotor);
    root.add(arm, rotor);
  }
  root.add(noInk(place(new Mesh(new SphereGeometry(0.09, 8, 6), glow(FLIGHT_COLOURS.lens)), 0, 0.05, -0.48)));
  return { root, rotors };
}

/** Danilo's shot: a short warm streak. */
export const shotMesh = () => {
  const shot = noInk(new Mesh(new CapsuleGeometry(0.07, 0.5, 2, 6), glow(FLIGHT_COLOURS.shot)));
  shot.rotation.x = Math.PI / 2;
  return shot;
};

/** A soft shot (#240): smooth, round and pink, no outline. The blaster stuns it out of the air. */
export const boltMesh = () => noInk(new Mesh(new SphereGeometry(0.22, 12, 8), glow(FLIGHT_COLOURS.bolt)));

/**
 * A spiky shot (#240): hard and outlined, a burst of spikes in burnt orange,
 * the blaster can't touch it. Shape tells it from a soft one, even in greyscale:
 * one geometry (each face of a small icosahedron raised into a point), one draw.
 */
export function spikeMesh() {
  const core = new IcosahedronGeometry(0.16, 0).toNonIndexed();
  const corners = core.getAttribute('position');
  const positions: number[] = [];
  for (let i = 0; i < corners.count; i += 3) {
    const [a, b, c] = [i, i + 1, i + 2].map((k) => [corners.getX(k), corners.getY(k), corners.getZ(k)]);
    const tip = [0, 1, 2].map((axis) => ((a[axis] + b[axis] + c[axis]) / 3) * 2.6);
    for (const [p, q] of [
      [a, b],
      [b, c],
      [c, a]
    ])
      positions.push(...p, ...q, ...tip);
  }
  core.dispose();
  const geometry = new BufferGeometry();
  geometry.setAttribute('position', new Float32BufferAttribute(positions, 3));
  geometry.computeVertexNormals();
  return new Mesh(geometry, glow(FLIGHT_COLOURS.spike));
}

/** How many rim lights a saucer has: they go dark a few at a time as it takes hits. */
const SAUCER_LIGHTS = 6;
/** Armour plates round its top (#277): they chip off a few at a time as it takes hits. */
const SAUCER_PLATES = 4;

/**
 * Which of `count` pieces (rim lights, armour plates) a saucer with `hits`
 * of its `toughness` has lost: the first `hits / toughness` share of them.
 */
export const lostTo = (k: number, count: number, hits: number, toughness: number) => (k * toughness) / count < hits;

/**
 * A crewed saucer (#240): a chunky disc with a dark rim, a ring of green rim
 * lights, armour plates round its top, and under a glass dome its pilot, an
 * insect head with glowing eyes (the whole alien is too many meshes for a
 * grid of them). `flash`, a white shell over it, its own material, shows a hit (#277).
 */
export function crewedSaucer(toon: Toon) {
  const root = new Group();
  const body = new Group();
  root.add(body);
  const hull = new Mesh(new SphereGeometry(0.8, 14, 6), toon(FLIGHT_COLOURS.saucer));
  hull.scale.y = 0.32;
  body.add(hull, place(new Mesh(new CylinderGeometry(0.86, 0.86, 0.1, 14), toon(FLIGHT_COLOURS.saucerDark)), 0, 0));
  body.add(place(new Mesh(new CylinderGeometry(0.3, 0.42, 0.14, 10), toon(FLIGHT_COLOURS.saucerDark)), 0, -0.24));
  const head = place(new Mesh(new CapsuleGeometry(0.11, 0.22, 3, 8), toon(FLIGHT_COLOURS.chitin)), 0, 0.36, 0.04);
  head.rotation.x = Math.PI / 2 - 0.5;
  body.add(head);
  for (const side of [-1, 1])
    body.add(noInk(place(new Mesh(new SphereGeometry(0.05, 6, 4), glow(FLIGHT_COLOURS.eye)), side * 0.07, 0.42, -0.1)));
  body.add(
    noInk(
      place(
        new Mesh(new SphereGeometry(0.38, 12, 6, 0, Math.PI * 2, 0, Math.PI / 2), glass(NIGHT_LAB.glass, 0.3)),
        0,
        0.2
      )
    )
  );
  const lights = Array.from({ length: SAUCER_LIGHTS }, (_, i) => {
    const angle = ((i + 0.5) / SAUCER_LIGHTS) * Math.PI * 2;
    const light = noInk(
      place(
        new Mesh(new SphereGeometry(0.07, 6, 4), glow(FLIGHT_COLOURS.saucerLight)),
        Math.cos(angle) * 0.86,
        0,
        Math.sin(angle) * 0.86
      )
    );
    body.add(light);
    return light;
  });
  const plates = Array.from({ length: SAUCER_PLATES }, (_, i) => {
    const angle = ((i + 0.25) / SAUCER_PLATES) * Math.PI * 2;
    const plate = place(
      new Mesh(new BoxGeometry(0.34, 0.07, 0.2), toon(FLIGHT_COLOURS.saucerDark)),
      Math.cos(angle) * 0.56,
      0.17,
      Math.sin(angle) * 0.56
    );
    plate.rotation.set(0, -angle + Math.PI / 2, 0.28);
    body.add(plate);
    return plate;
  });
  const flash = noInk(
    new Mesh(
      new SphereGeometry(0.9, 14, 6),
      new MeshBasicMaterial({
        color: FLIGHT_COLOURS.flash,
        transparent: true,
        opacity: 0,
        depthWrite: false,
        fog: false
      })
    )
  );
  flash.scale.y = 0.42;
  flash.visible = false;
  body.add(flash);
  return { root, body, lights, plates, flash };
}

/** A rim light gone dark. */
export const saucerLightOut = () => glow(FLIGHT_COLOURS.saucerLightOut);
export const saucerLightOn = () => glow(FLIGHT_COLOURS.saucerLight);

/**
 * The searchlight's lamp (#241): a pink glow under a crewed saucer, the pink
 * of the deck cameras' cones (and the aliens), so it reads as one of theirs.
 */
export const searchlightLamp = () =>
  noInk(place(new Mesh(new SphereGeometry(0.22, 10, 6), glow(NIGHT_LAB.brain)), 0, -0.3, 0));

/**
 * A searchlight's cone (#241): a flat pink fan `range` long, `halfAngle` either
 * side of straight down the field (+z), its tip at the origin; turn it with
 * `rotation.y`. It has its own material, to tint as its meter fills.
 */
export function coneFan(range: number, halfAngle: number) {
  const geometry = new CircleGeometry(range, 24, -Math.PI / 2 - halfAngle, 2 * halfAngle);
  geometry.rotateX(-Math.PI / 2);
  const material = new MeshBasicMaterial({
    color: NIGHT_LAB.brain,
    transparent: true,
    opacity: CONE_OPACITY,
    depthWrite: false,
    side: DoubleSide,
    fog: false
  });
  const fan = noInk(new Mesh(geometry, material));
  fan.frustumCulled = false;
  return { fan, material };
}

/**
 * A tractor beam (#241): a see-through pink column, narrow at the saucer,
 * wide at Danilo. One unit tall along +y, narrow end up: stretch and turn it
 * to run from Danilo up to the saucer.
 */
export function tractorBeam() {
  const geometry = new CylinderGeometry(0.3, 0.9, 1, 12, 1, true);
  const material = new MeshBasicMaterial({
    color: NIGHT_LAB.brain,
    transparent: true,
    opacity: 0.35,
    depthWrite: false,
    side: DoubleSide,
    fog: false
  });
  return { beam: noInk(new Mesh(geometry, material)), material };
}

/**
 * An escape bubble's look (#240, #277): small and clearly a ball of thin
 * glass, the pilot big inside it. Named, to restyle (#274).
 */
export const BUBBLE_STYLE = {
  /** The pilot fills this much of the ball's height (the deck's officer is about 2.1 tall). */
  pilotFill: 1.6,
  /** The glass: barely there, so the pilot shows through. */
  glassOpacity: 0.16,
  /** A bright rim facing the view, this share of the radius thick: it reads round from any angle. */
  rim: { thickness: 0.12, opacity: 0.75 },
  /** A glint up and to the left on the glass. */
  glint: { size: 0.16, opacity: 0.9 }
} as const;

/**
 * An escape bubble (#240, #277): a knocked-out saucer's pilot, the deck's own
 * insect officer shrunk inside a ball of thin glass, claws up. A bright rim
 * and a glint, turned to face the view (`face`), make it read round. The
 * pilot sits on a `pivot` in the middle, to tumble. Nobody's hurt.
 */
export function escapeBubble(kit: PropKit, radius: number) {
  const root = new Group();
  const pivot = new Group();
  const pilot: Alien = insectOfficer(kit);
  const scale = (radius * BUBBLE_STYLE.pilotFill) / 2.1;
  pilot.root.scale.setScalar(scale);
  // Stood in the middle of the ball.
  pilot.root.position.y = -1.05 * scale;
  pivot.add(pilot.root);
  const ball = noInk(new Mesh(new SphereGeometry(radius, 16, 10), glass(NIGHT_LAB.glass, BUBBLE_STYLE.glassOpacity)));
  const face = new Group();
  const shine = (opacity: number) =>
    new MeshBasicMaterial({
      color: FLIGHT_COLOURS.bubbleRim,
      transparent: true,
      opacity,
      depthWrite: false,
      side: DoubleSide,
      fog: false
    });
  const rim = noInk(
    new Mesh(new RingGeometry(radius * (1 - BUBBLE_STYLE.rim.thickness), radius, 24), shine(BUBBLE_STYLE.rim.opacity))
  );
  const glint = noInk(
    place(
      new Mesh(new CircleGeometry(radius * BUBBLE_STYLE.glint.size, 10), shine(BUBBLE_STYLE.glint.opacity)),
      -radius * 0.42,
      radius * 0.45,
      0.01
    )
  );
  face.add(rim, glint);
  root.add(pivot, ball, face);
  return { root, pivot, pilot, face };
}

/** The stars far below the field: a wide box of points, scrolled toward Danilo to fly. */
export const STARS = { count: 900, width: 120, below: { near: 6, far: 50 }, depth: 140 } as const;

export function starField() {
  const random = seededRandom(239);
  const positions: number[] = [];
  for (let i = 0; i < STARS.count; i++) {
    positions.push(
      (random() - 0.5) * STARS.width,
      -(STARS.below.near + random() * (STARS.below.far - STARS.below.near)),
      -random() * STARS.depth + STARS.depth * 0.3
    );
  }
  const geometry = new BufferGeometry();
  geometry.setAttribute('position', new Float32BufferAttribute(positions, 3));
  const material = new PointsMaterial({ color: FLIGHT_COLOURS.star, size: 2, sizeAttenuation: false, fog: false });
  return noInk(new Points(geometry, material));
}

/** Free every geometry and material under `root` (shared materials only once). */
export function disposeAll(root: Object3D) {
  const materials = new Set<Material>();
  root.traverse((object) => {
    if (object instanceof Mesh || object instanceof Points) {
      object.geometry.dispose();
      const list = Array.isArray(object.material) ? object.material : [object.material];
      for (const material of list) materials.add(material);
    }
  });
  for (const material of materials) material.dispose();
  for (const material of glowMaterials.values()) material.dispose();
  glowMaterials.clear();
}

/** Each power-up's colour (#242), for its halo and its chip: but they read apart by shape first. */
export const POWER_UP_COLOURS = {
  coffee: 0xc8874a,
  buddy: NIGHT_LAB.fluid,
  wide: FLIGHT_COLOURS.shot,
  patch: NIGHT_LAB.paper
} as const;

/** Coffee (#242): a mug from the break room's machine, a handle on its side, coffee to the brim. */
export function coffeeCup(toon: Toon) {
  const root = new Group();
  root.add(new Mesh(new CylinderGeometry(0.2, 0.16, 0.38, 10), toon(NIGHT_LAB.paper)));
  root.add(place(new Mesh(new CylinderGeometry(0.17, 0.17, 0.02, 10), toon(0x4a2a1a)), 0, 0.18));
  const handle = place(new Mesh(new TorusGeometry(0.1, 0.035, 6, 10), toon(NIGHT_LAB.paper)), 0.21, 0);
  root.add(handle);
  return root;
}

/**
 * The wide stun (#242): three of Danilo's shots side by side on a bar, the
 * way the blaster fires while it's on: three abreast, straight up the field.
 */
export function wideStun(toon: Toon) {
  const root = new Group();
  for (const x of [-0.2, 0, 0.2]) {
    const shot = place(new Mesh(new CapsuleGeometry(0.06, 0.34, 2, 6), glow(FLIGHT_COLOURS.shot)), x, 0, -0.05);
    shot.rotation.x = -Math.PI / 2;
    root.add(shot);
  }
  root.add(place(new Mesh(new BoxGeometry(0.56, 0.06, 0.08), toon(FLIGHT_COLOURS.hull)), 0, 0, 0.2));
  return root;
}

/** The hull patch (#242): a square plate of Danilo's hull, riveted at the corners, a raised plus across it. */
export function hullPatch(toon: Toon) {
  const root = new Group();
  root.add(new Mesh(new BoxGeometry(0.5, 0.06, 0.5), toon(FLIGHT_COLOURS.hull)));
  const plus = toon(NIGHT_LAB.paper);
  root.add(place(new Mesh(new BoxGeometry(0.36, 0.06, 0.1), plus), 0, 0.05));
  root.add(place(new Mesh(new BoxGeometry(0.1, 0.06, 0.36), plus), 0, 0.05));
  for (const x of [-0.19, 0.19])
    for (const z of [-0.19, 0.19])
      root.add(place(new Mesh(new SphereGeometry(0.03, 5, 4), toon(FLIGHT_COLOURS.wing)), x, 0.04, z));
  return root;
}

/** A drop's halo (#242): a flat ring as wide as the drop really is, so what touches it is what picks it up. */
export function dropHalo(radius: number, colour: number) {
  const ring = noInk(
    new Mesh(
      new RingGeometry(radius * 0.8, radius, 24),
      new MeshBasicMaterial({ color: colour, transparent: true, opacity: 0.7, side: DoubleSide, fog: false })
    )
  );
  ring.rotation.x = -Math.PI / 2;
  return ring;
}
