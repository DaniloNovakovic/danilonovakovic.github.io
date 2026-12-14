import {
  CapsuleGeometry,
  ConeGeometry,
  CylinderGeometry,
  DoubleSide,
  Group,
  Mesh,
  MeshBasicMaterial,
  SphereGeometry,
  TorusGeometry,
  type Object3D
} from 'three';
import type { FlightPlan } from '@/game/core/realWorld/flight';
import { insectOfficer, type Alien } from '../insectAlien';
import { glass, noInk, type PropKit } from '../labProps';
import { NIGHT_LAB } from '../toon';
import { FLIGHT_COLOURS, glow } from './flightMeshes';
import { INK_TONES } from './flightLook';

/**
 * The mothership's pieces (#243), drawn in #274's pen: a wide hatched saucer
 * with a dome and a wing either side, the hull mostly strokes and bare card
 * so the emitters under it, glowing the tractor pink with a halo, are the
 * brightest thing on it; the pod-shaped hangar's dark mouth with a cream
 * rim; the insect crew looking out of the dome's gallery. Colour only where
 * it can hurt: the emitters and their beams. Every piece faces Danilo (+z);
 * the field's `x`/`y` about its middle are local `x`/`-z`.
 */
export const MOTHERSHIP_STYLE = {
  /** How high over the field it flies. */
  height: 1.6,
  /** The tractor pink (the searchlights' and the deck cameras'), the emitters' halo, and how see-through. */
  pink: NIGHT_LAB.brain,
  halo: { radius: 1.25, opacity: 0.2 },
  /** Its beams: the part that hits (exactly as wide: no haze that would lie about it), the showing line; opacities. */
  beam: { core: 0.7, warn: 0.32, warnRadius: 0.07 },
  /** Beads round each emitter: they go dark a few at a time as it's shot (no health bar). */
  beads: 8,
  /** The insect crew in the dome's gallery. */
  crew: 3
} as const;

function place<T extends Object3D>(object: T, x = 0, y = 0, z = 0): T {
  object.position.set(x, y, z);
  return object;
}

const seeThrough = (colour: number, opacity: number) =>
  new MeshBasicMaterial({ color: colour, transparent: true, opacity, depthWrite: false, side: DoubleSide, fog: false });

/** One beam emitter: a housing hanging under the hull, its lens and halo, its beads, its own white hit flash. */
function emitterPod(kit: PropKit, radius: number) {
  const root = new Group();
  const { toon } = kit;
  root.add(
    place(
      new Mesh(new CylinderGeometry(radius * 0.7, radius * 1.05, radius * 0.7, 12), toon(INK_TONES.strokes)),
      0,
      radius * 0.45
    )
  );
  root.add(
    place(new Mesh(new TorusGeometry(radius * 1.05, radius * 0.12, 6, 18), toon(INK_TONES.bare)), 0, radius * 0.1)
  );
  const lens = noInk(new Mesh(new SphereGeometry(radius * 0.62, 14, 10), glow(MOTHERSHIP_STYLE.pink)));
  const halo = noInk(
    new Mesh(
      new SphereGeometry(radius * MOTHERSHIP_STYLE.halo.radius, 16, 10),
      seeThrough(MOTHERSHIP_STYLE.pink, MOTHERSHIP_STYLE.halo.opacity)
    )
  );
  const beads = Array.from({ length: MOTHERSHIP_STYLE.beads }, (_, k) => {
    const angle = ((k + 0.5) / MOTHERSHIP_STYLE.beads) * Math.PI * 2;
    const bead = noInk(
      place(
        new Mesh(new SphereGeometry(radius * 0.11, 6, 4), glow(FLIGHT_COLOURS.saucerLight)),
        Math.cos(angle) * radius * 1.05,
        radius * 0.1,
        Math.sin(angle) * radius * 1.05
      )
    );
    root.add(bead);
    return bead;
  });
  const flash = noInk(new Mesh(new SphereGeometry(radius * 1.2, 12, 8), seeThrough(FLIGHT_COLOURS.flash, 0)));
  flash.visible = false;
  root.add(lens, halo, flash);
  return { root, lens, halo, beads, flash };
}

export type EmitterPod = ReturnType<typeof emitterPod>;

/**
 * The mothership: a `body` (turned and tilted as it turns away) with its
 * hull, the hangar, the crew, and its `emitters`, each where the plan puts it.
 */
export function mothershipHull(kit: PropKit, plan: FlightPlan) {
  const { toon } = kit;
  const rules = plan.mothership;
  const root = new Group();
  const body = new Group();
  root.add(body);
  const shell = toon(INK_TONES.cross);
  const dark = toon(INK_TONES.bare);
  const mid = toon(INK_TONES.strokes);
  // The hull's parts, flattened: the dome's disc in the middle, a wing either side.
  rules.hull.forEach((part, k) => {
    const disc = place(new Mesh(new SphereGeometry(part.radius, 24, 10), k ? mid : shell), part.x, 0, -part.y);
    disc.scale.y = k ? 0.26 : 0.32;
    const edge = place(new Mesh(new TorusGeometry(part.radius * 0.98, 0.1, 6, 32), dark), part.x, 0, -part.y);
    edge.rotation.x = Math.PI / 2;
    body.add(disc, edge);
  });
  const [middle] = rules.hull;
  // The dome over the middle, a glass gallery round its front, the crew looking out at Danilo.
  const dome = place(
    new Mesh(new SphereGeometry(middle.radius * 0.55, 20, 8, 0, Math.PI * 2, 0, Math.PI / 2), mid),
    0,
    middle.radius * 0.2,
    -middle.y - 0.4
  );
  dome.scale.y = 0.75;
  body.add(dome);
  const gallery = noInk(
    place(
      new Mesh(
        new CylinderGeometry(middle.radius * 0.62, middle.radius * 0.66, 0.5, 24, 1, true, -Math.PI / 2, Math.PI),
        glass(INK_TONES.solid, 0.25)
      ),
      0,
      middle.radius * 0.32,
      -middle.y - 0.4
    )
  );
  gallery.rotation.y = Math.PI;
  body.add(gallery);
  const crew: Alien[] = Array.from({ length: MOTHERSHIP_STYLE.crew }, (_, i) => {
    const alien = insectOfficer(kit);
    alien.root.scale.setScalar(0.32);
    const across = (i - (MOTHERSHIP_STYLE.crew - 1) / 2) * 0.75;
    alien.root.position.set(across, middle.radius * 0.18, -middle.y + middle.radius * 0.35);
    body.add(alien.root);
    return alien;
  });
  // Spines along the dome: the insects' architecture, a silhouette from the side.
  for (const [x, lean] of [
    [-0.9, -0.3],
    [0, 0],
    [0.9, 0.3]
  ] as const) {
    const spine = place(new Mesh(new ConeGeometry(0.12, 1.4, 5), dark), x, middle.radius * 0.6, -middle.y - 0.6);
    spine.rotation.z = -lean;
    body.add(spine);
  }
  // The pod-shaped hangar, under the dome, its mouth facing Danilo: dark inside, a cream rim round it.
  const hangar = new Group();
  hangar.position.set(rules.hangar.x, -0.35, -rules.hangar.y);
  const mouth = new Mesh(new CapsuleGeometry(0.55, 1.3, 4, 12), dark);
  mouth.rotation.z = Math.PI / 2;
  mouth.scale.set(1, 1, 0.45);
  const rim = noInk(new Mesh(new TorusGeometry(0.62, 0.06, 6, 24), glow(INK_TONES.solid)));
  rim.scale.set(1.75, 1, 1);
  rim.rotation.x = Math.PI / 2;
  rim.position.y = -0.05;
  hangar.add(mouth, rim);
  body.add(hangar);
  const radius = rules.emitter.radius;
  const emitters = rules.emitters.map(({ x, y }) => {
    const pod = emitterPod(kit, radius);
    pod.root.position.set(x, -0.45, -y);
    body.add(pod.root);
    return pod;
  });
  return { root, body, emitters, crew, hangar };
}

export type MothershipHull = ReturnType<typeof mothershipHull>;

/**
 * A tractor beam (#243): a pink core exactly as wide as the part that hits,
 * and a thin pink line for when it's only showing where it'll come.
 * One unit long along +y: stretch and turn it from the emitter down.
 */
export function mothershipBeam(width: number) {
  const { beam } = MOTHERSHIP_STYLE;
  const root = new Group();
  const tube = (radius: number, opacity: number) => {
    const material = seeThrough(MOTHERSHIP_STYLE.pink, opacity);
    const mesh = noInk(place(new Mesh(new CylinderGeometry(radius, radius, 1, 12, 1, true), material), 0, 0.5));
    mesh.frustumCulled = false;
    root.add(mesh);
    return { mesh, material };
  };
  const core = tube(width / 2, beam.core);
  const line = tube(beam.warnRadius, beam.warn);
  return { root, core, line };
}
