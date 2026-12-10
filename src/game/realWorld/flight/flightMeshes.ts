import {
  BoxGeometry,
  BufferGeometry,
  CapsuleGeometry,
  ConeGeometry,
  CylinderGeometry,
  Float32BufferAttribute,
  Group,
  IcosahedronGeometry,
  Mesh,
  MeshBasicMaterial,
  Points,
  PointsMaterial,
  SphereGeometry,
  TetrahedronGeometry,
  type Material,
  type Object3D
} from 'three';
import { seededRandom, type Toon } from '../toon';

/**
 * Flight Home's low-poly toon pieces (#239): Danilo's ship, the drones, their
 * scrap, the shots and bolts, and the stars. Every piece faces up the field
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
  star: 0xe9e4cf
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

/** A popped drone's scrap: a few chunks that fly apart and fall away. */
export function droneScrap(toon: Toon, seed: number) {
  const random = seededRandom(seed);
  const root = new Group();
  const chunks = Array.from({ length: 6 }, (_, i) => {
    const chunk = new Mesh(
      new TetrahedronGeometry(0.12 + random() * 0.12),
      toon(i % 2 ? FLIGHT_COLOURS.drone : FLIGHT_COLOURS.droneDark)
    );
    const angle = random() * Math.PI * 2;
    const speed = 2 + random() * 2.5;
    chunk.userData.velocity = { x: Math.cos(angle) * speed, y: 1 + random() * 2, z: Math.sin(angle) * speed };
    chunk.userData.spin = { x: random() * 9, y: random() * 9 };
    root.add(chunk);
    return chunk;
  });
  return { root, chunks };
}

/** Danilo's shot: a short warm streak. */
export const shotMesh = () => {
  const shot = noInk(new Mesh(new CapsuleGeometry(0.07, 0.5, 2, 6), glow(FLIGHT_COLOURS.shot)));
  shot.rotation.x = Math.PI / 2;
  return shot;
};

/** A drone's bolt: soft and round, pink. */
export const boltMesh = () => noInk(new Mesh(new IcosahedronGeometry(0.2, 1), glow(FLIGHT_COLOURS.bolt)));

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
