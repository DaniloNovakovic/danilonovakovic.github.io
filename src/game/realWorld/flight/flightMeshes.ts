import {
  BackSide,
  BoxGeometry,
  BufferGeometry,
  CanvasTexture,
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
import { FLIGHT_INK, INK_TONES } from './flightLook';

/**
 * Flight Home's low-poly toon pieces (#239, #240): Danilo's ship, the drones,
 * the crewed saucers, the escape bubbles, the fled crew's pods, the
 * shots of both kinds, and the stars. Every piece faces up the field
 * (-z); the ink pass outlines everything but the glowing things and the stars.
 */

/**
 * What each piece is drawn in (#274, white pen on black card): a grey the pen
 * turns into solid ink, cross-hatching, strokes or bare card, or a spot colour
 * kept for danger. Danilo's hull is the one solid-white thing on the field, so
 * he's always the brightest; the enemies are hatched; their shots are the
 * only big patches of colour.
 */
export const FLIGHT_COLOURS = {
  space: 0x000000,
  hull: INK_TONES.solid,
  wing: INK_TONES.cross,
  canopy: INK_TONES.strokes,
  engine: INK_TONES.solid,
  drone: INK_TONES.cross,
  droneDark: INK_TONES.bare,
  lens: 0xff3b30,
  /** Danilo's shot: a stroke of the pen, no colour. */
  shot: INK_TONES.solid,
  /** Enemy shots, the spot inks: hot pink round ones, orange stars. */
  bolt: 0xff2e88,
  spike: 0xff6a00,
  saucer: INK_TONES.cross,
  saucerDark: INK_TONES.bare,
  saucerLight: INK_TONES.solid,
  saucerLightOut: INK_TONES.bare,
  chitin: INK_TONES.strokes,
  eye: 0xff4f8b,
  star: FLIGHT_INK.ink,
  /** A hit's flash over an enemy, and a knock-out's spark (#277). */
  flash: INK_TONES.solid,
  /** A bubble's rim and glint: what says "round glass" from above. */
  bubbleRim: FLIGHT_INK.ink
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
  root.add(...keyline(root));
  return root;
}

/**
 * Danilo's keyline (#274): a black band round his ship's silhouette (each
 * solid part again, `KEYLINE` times as big, only its far side drawn), so the
 * white ship stays apart from anything hatched behind it, a searchlight's
 * cone included. The pen still outlines its outer edge.
 */
const KEYLINE = 1.22;
function keyline(root: Group) {
  const black = new MeshBasicMaterial({ color: 0x000000, side: BackSide, fog: false });
  return root.children
    .filter((part): part is Mesh => part instanceof Mesh && !part.userData.noInk)
    .map((part) => {
      const band = noInk(new Mesh(part.geometry, black));
      band.position.copy(part.position);
      band.rotation.copy(part.rotation);
      band.scale.copy(part.scale).multiplyScalar(KEYLINE);
      return band;
    });
}

const glowMaterials = new Map<number, MeshBasicMaterial>();
/** Unlit, for what glows: no shading, no ink. */
export function glow(colour: number) {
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

/**
 * The shots' look (#274), in metres. Three ways apart besides colour:
 * Danilo's are long thin pen strokes, white; a soft one is a round blot as
 * wide as it really hits, ringed in pen a little way out (a ring says "you
 * can shoot this down"); a spiky one is a bare star, no ring.
 */
const SHOT_SIZES = {
  stroke: { radius: 0.05, length: 0.75 },
  blot: 0.22,
  /** The pen ring round a soft shot: from, to (radius). */
  ring: [0.3, 0.37],
  /** The spiky star's core; its points reach 2.6 times as far. */
  star: 0.18
} as const;

/** Danilo's shot: a stroke of the white pen, up the field. */
export const shotMesh = () => {
  const { radius, length } = SHOT_SIZES.stroke;
  const shot = noInk(new Mesh(new CapsuleGeometry(radius, length, 2, 6), glow(FLIGHT_COLOURS.shot)));
  shot.rotation.x = Math.PI / 2;
  return shot;
};

/**
 * Danilo's other weapons' shots (#278), in the same white pen, each its own
 * shape so they read apart without colour: the mop's swipe a short curved
 * smear (bristle ticks along it), coffee's drip a little teardrop, the
 * searchlight lance's beam a long double rule. Each faces up the field (-z),
 * on a pivot the view turns the way it flies.
 */
export function mopSwipe() {
  const root = new Group();
  const arc = noInk(new Mesh(new TorusGeometry(0.26, 0.04, 4, 12, Math.PI * 0.7), glow(FLIGHT_COLOURS.shot)));
  // Flat on the field, bowed forward (up the field).
  arc.rotation.set(-Math.PI / 2, 0, Math.PI * 0.15);
  arc.position.z = 0.18;
  root.add(arc);
  for (const angle of [0.3, 0.5, 0.7].map((turn) => turn * Math.PI)) {
    const tick = noInk(new Mesh(new BoxGeometry(0.03, 0.03, 0.14), glow(FLIGHT_COLOURS.shot)));
    tick.position.set(Math.cos(angle) * 0.26, 0, 0.18 - Math.sin(angle) * 0.26 + 0.09);
    tick.rotation.y = Math.PI / 2 - angle;
    root.add(tick);
  }
  return root;
}

export function coffeeDrip() {
  const root = new Group();
  root.add(noInk(new Mesh(new SphereGeometry(0.09, 8, 6), glow(FLIGHT_COLOURS.shot))));
  // The point trails behind it.
  const tail = noInk(new Mesh(new ConeGeometry(0.085, 0.2, 8), glow(FLIGHT_COLOURS.shot)));
  tail.rotation.x = -Math.PI / 2;
  tail.position.z = 0.13;
  root.add(tail);
  return root;
}

export function lanceBeam() {
  const root = new Group();
  for (const x of [-0.09, 0.09]) {
    root.add(place(noInk(new Mesh(new BoxGeometry(0.06, 0.03, 1.7), glow(FLIGHT_COLOURS.shot))), x));
  }
  return root;
}

/** A weapon drop's frame (#278): a square in the pen as wide as the drop really is (a power-up's halo is round). */
export function weaponFrame(radius: number) {
  const root = new Group();
  const side = radius * 1.6;
  for (const [x, z, turned] of [
    [0, -side / 2, false],
    [0, side / 2, false],
    [-side / 2, 0, true],
    [side / 2, 0, true]
  ] as const) {
    const bar = place(noInk(new Mesh(new BoxGeometry(side + 0.05, 0.03, 0.05), glow(FLIGHT_COLOURS.shot))), x, 0, z);
    if (turned) bar.rotation.y = Math.PI / 2;
    root.add(bar);
  }
  return root;
}

/**
 * A soft shot (#240): a smooth round blot of hot pink in a pen ring, the ring
 * turned to face a camera tilted `tilt` radians down. The blaster stuns it out of the air.
 */
export function boltMesh(tilt: number) {
  const blot = noInk(new Mesh(new SphereGeometry(SHOT_SIZES.blot, 12, 8), glow(FLIGHT_COLOURS.bolt)));
  const ring = noInk(new Mesh(new RingGeometry(...SHOT_SIZES.ring, 20), glow(FLIGHT_INK.ink)));
  ring.rotation.x = -tilt;
  blot.add(ring);
  return blot;
}

/**
 * A spiky shot (#240): hard, a burst of spikes in solid orange, no ring: the
 * blaster can't touch it. Shape tells it from a soft one, even in greyscale:
 * one geometry (each face of a small icosahedron raised into a point), one draw.
 */
export function spikeMesh() {
  const core = new IcosahedronGeometry(SHOT_SIZES.star, 0).toNonIndexed();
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
  // No pen over it: its facets' lines would wash the orange out.
  return noInk(new Mesh(geometry, glow(FLIGHT_COLOURS.spike)));
}

/**
 * Things thrown that aren't bullets (#279), in the pen: hatched like the
 * enemies, with the spiky shots' orange on them (they hurt, and the blaster
 * can't stop them), and no pen ring (it can't shoot them). Each about as wide
 * as it really hits (`radius`), on a pivot to tumble.
 *
 * A crate from the ship's hold: a hatched box strapped in orange.
 */
export function thrownCrate(toon: Toon, radius: number) {
  const side = radius * 1.35;
  const root = new Group();
  root.add(new Mesh(new BoxGeometry(side, side, side), toon(INK_TONES.cross)));
  const strap = glow(FLIGHT_COLOURS.spike);
  root.add(noInk(new Mesh(new BoxGeometry(side * 1.04, side * 0.16, side * 1.04), strap)));
  root.add(noInk(new Mesh(new BoxGeometry(side * 0.16, side * 1.04, side * 1.04), strap)));
  return root;
}

/** A spanner from the crew's toolbox: a hatched handle, an open jaw at one end, its jaw tipped in orange. */
export function thrownSpanner(toon: Toon, radius: number) {
  const root = new Group();
  const length = radius * 2;
  const metal = toon(INK_TONES.cross);
  root.add(new Mesh(new BoxGeometry(radius * 0.32, radius * 0.18, length * 0.78), metal));
  const jaw = place(
    new Mesh(new TorusGeometry(radius * 0.32, radius * 0.12, 6, 12, Math.PI * 1.45), metal),
    0,
    0,
    -length * 0.45
  );
  jaw.rotation.set(Math.PI / 2, 0, Math.PI * 0.27);
  const tip = noInk(
    place(new Mesh(new SphereGeometry(radius * 0.2, 8, 6), glow(FLIGHT_COLOURS.spike)), 0, 0, length * 0.42)
  );
  root.add(jaw, tip);
  return root;
}

/**
 * A wind-up's look (#279): a pen ring round the shooter that closes in as it
 * winds up (still under reduced motion), and round it `marks` marks that fill
 * in one by one, like a clock: soft-shot blots in their pink for soft fire,
 * bare orange points for anything the blaster can't stop. Nothing blinks.
 */
export const TELEGRAPH_STYLE = {
  marks: 8,
  /** The marks sit this far out (a little past the biggest enemy). */
  reach: 1.15,
  blot: 0.1,
  point: 0.16,
  /** The ring closes in from this many times `reach` to once it (reduced motion: holds at `reducedRing`). */
  ring: { from: 2, width: 0.05, opacity: 0.85 },
  reducedRing: 1.25,
  /** A wall's row, previewed: a blot where each shot will be. */
  wallBlot: 0.14
} as const;

/** One wind-up: the closing ring, and its marks in both kinds (show one set). */
export function telegraphMeshes() {
  const root = new Group();
  const ring = noInk(
    new Mesh(
      new RingGeometry(1 - TELEGRAPH_STYLE.ring.width, 1, 32),
      new MeshBasicMaterial({
        color: FLIGHT_INK.ink,
        transparent: true,
        opacity: TELEGRAPH_STYLE.ring.opacity,
        depthWrite: false,
        side: DoubleSide,
        fog: false
      })
    )
  );
  const markSet = (geometry: () => BufferGeometry, colour: number) =>
    Array.from({ length: TELEGRAPH_STYLE.marks }, (_, i) => {
      // From the top, clockwise, like a clock.
      const angle = Math.PI / 2 - (i / TELEGRAPH_STYLE.marks) * Math.PI * 2;
      const mark = noInk(
        place(
          new Mesh(geometry(), glow(colour)),
          Math.cos(angle) * TELEGRAPH_STYLE.reach,
          Math.sin(angle) * TELEGRAPH_STYLE.reach
        )
      );
      mark.rotation.z = angle;
      root.add(mark);
      return mark;
    });
  const soft = markSet(() => new CircleGeometry(TELEGRAPH_STYLE.blot, 10), FLIGHT_COLOURS.bolt);
  const hard = markSet(() => new CircleGeometry(TELEGRAPH_STYLE.point, 3), FLIGHT_COLOURS.spike);
  root.add(ring);
  return { root, ring, soft, hard };
}

/** The spot ink a wind-up warns in: the soft shots' pink, or the orange of what the blaster can't stop. */
export const warningInk = (hard: boolean) => glow(hard ? FLIGHT_COLOURS.spike : FLIGHT_COLOURS.bolt);

/** A wall's row, previewed (#279): a flat blot on the field where one of its shots will be. */
export function wallBlot() {
  const blot = noInk(new Mesh(new CircleGeometry(TELEGRAPH_STYLE.wallBlot, 12), warningInk(false)));
  blot.rotation.x = -Math.PI / 2;
  return blot;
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
        new Mesh(new SphereGeometry(0.38, 12, 6, 0, Math.PI * 2, 0, Math.PI / 2), glass(INK_TONES.solid, 0.3)),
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
  const ball = noInk(new Mesh(new SphereGeometry(radius, 16, 10), glass(INK_TONES.solid, BUBBLE_STYLE.glassOpacity)));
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

/**
 * The stars far below the field: a wide box of pen specks, scrolled toward
 * Danilo to fly, and among them a few bigger stars drawn as little pen
 * asterisks (`sparkles`, each `size` CSS pixels across, of `strokes` lines).
 */
export const STARS = {
  count: 900,
  width: 120,
  below: { near: 6, far: 50 },
  depth: 140,
  speck: 1.6,
  sparkles: { count: 60, size: 9, strokes: 3 }
} as const;

/** `count` points scattered through the star box, seeded so they fall the same way every time. */
function starPoints(seed: number, count: number) {
  const random = seededRandom(seed);
  const positions: number[] = [];
  for (let i = 0; i < count; i++) {
    positions.push(
      (random() - 0.5) * STARS.width,
      -(STARS.below.near + random() * (STARS.below.far - STARS.below.near)),
      -random() * STARS.depth + STARS.depth * 0.3
    );
  }
  const geometry = new BufferGeometry();
  geometry.setAttribute('position', new Float32BufferAttribute(positions, 3));
  return geometry;
}

/** A pen asterisk, drawn once on a small canvas, for the bigger stars. */
function asterisk() {
  const size = 32;
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = size;
  const pen = canvas.getContext('2d');
  if (pen) {
    pen.strokeStyle = `#${FLIGHT_COLOURS.star.toString(16).padStart(6, '0')}`;
    pen.lineWidth = 3;
    pen.lineCap = 'round';
    const { strokes } = STARS.sparkles;
    for (let i = 0; i < strokes; i++) {
      // A little off true, like a hand's.
      const angle = (i / strokes) * Math.PI + 0.2 + (i % 2) * 0.12;
      const [dx, dy] = [Math.cos(angle) * 13, Math.sin(angle) * 13];
      pen.beginPath();
      pen.moveTo(size / 2 - dx, size / 2 - dy);
      pen.lineTo(size / 2 + dx, size / 2 + dy);
      pen.stroke();
    }
  }
  return new CanvasTexture(canvas);
}

/** The star field: the specks, with the asterisks as their child (scroll both). */
export function flightStarField() {
  const points = (geometry: BufferGeometry, size: number, map?: CanvasTexture) =>
    noInk(
      new Points(
        geometry,
        new PointsMaterial({
          color: map ? 0xffffff : FLIGHT_COLOURS.star,
          size,
          map,
          transparent: !!map,
          sizeAttenuation: false,
          fog: false,
          depthWrite: false
        })
      )
    );
  const specks = points(starPoints(239, STARS.count), STARS.speck);
  specks.add(points(starPoints(274, STARS.sparkles.count), STARS.sparkles.size, asterisk()));
  return specks;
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
  for (const material of materials) {
    if (material instanceof PointsMaterial) material.map?.dispose();
    material.dispose();
  }
  for (const material of glowMaterials.values()) material.dispose();
  glowMaterials.clear();
}

/**
 * Each power-up's halo and chip colour (#242): all in the pen since #274
 * (colour is kept for danger); they read apart by shape and by name.
 */
export const POWER_UP_COLOURS = {
  coffee: FLIGHT_INK.ink,
  buddy: FLIGHT_INK.ink,
  wide: FLIGHT_INK.ink,
  patch: FLIGHT_INK.ink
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

/** A big ship's armour plates (#280): they come off hit by hit (`lostTo`), so how worn it is reads without a bar. */
const BIG_PLATES = 10;

/** A big ship's white hit flash, over its hull. */
function bigFlash(radius: number) {
  const flash = noInk(
    new Mesh(
      new SphereGeometry(radius, 16, 6),
      new MeshBasicMaterial({
        color: FLIGHT_COLOURS.flash,
        transparent: true,
        opacity: 0,
        depthWrite: false,
        fog: false
      })
    )
  );
  flash.scale.y = 0.3;
  flash.visible = false;
  return flash;
}

/**
 * The carrier (#280, stage 2's mid-boss): a long hatched hull across the
 * field, a dark hangar mouth facing Danilo (+z) where its drones come out,
 * a crewed bridge dome on top, rim lights, and armour plates down its back.
 * `radius`: its size, for being hit.
 */
export function carrierHull(toon: Toon, radius: number) {
  const root = new Group();
  const body = new Group();
  root.add(body);
  const shell = toon(FLIGHT_COLOURS.saucer);
  const dark = toon(FLIGHT_COLOURS.saucerDark);
  const hull = new Mesh(new CapsuleGeometry(radius * 0.5, radius * 1.4, 4, 12), shell);
  hull.rotation.z = Math.PI / 2;
  hull.scale.set(1, 1, 0.45);
  body.add(hull);
  body.add(place(new Mesh(new BoxGeometry(radius * 0.9, radius * 0.22, radius * 0.18), dark), 0, -0.05, radius * 0.4));
  body.add(
    place(new Mesh(new CylinderGeometry(radius * 0.22, radius * 0.3, radius * 0.16, 12), dark), 0, radius * 0.2)
  );
  body.add(
    noInk(
      place(
        new Mesh(new SphereGeometry(radius * 0.2, 12, 6, 0, Math.PI * 2, 0, Math.PI / 2), glass(INK_TONES.solid, 0.3)),
        0,
        radius * 0.28
      )
    )
  );
  const lights = Array.from({ length: 8 }, (_, i) => {
    const x = (i / 7 - 0.5) * radius * 1.5;
    const light = noInk(
      place(new Mesh(new SphereGeometry(0.1, 6, 4), glow(FLIGHT_COLOURS.saucerLight)), x, 0, radius * 0.24)
    );
    body.add(light);
    return light;
  });
  const plates = Array.from({ length: BIG_PLATES }, (_, i) => {
    const x = ((i % 5) / 4 - 0.5) * radius * 1.2;
    const plate = place(
      new Mesh(new BoxGeometry(radius * 0.22, 0.1, radius * 0.16), dark),
      x,
      radius * 0.17,
      i < 5 ? -0.3 : 0.3
    );
    body.add(plate);
    return plate;
  });
  const flash = bigFlash(radius * 1.05);
  body.add(flash);
  return { root, body, lights, plates, flash };
}

/**
 * The relay station's core (#280, stage 3's set-piece): a hatched sphere in
 * a ring, four spokes out to it, a red eye facing Danilo, lights round the
 * ring and armour plates on the sphere. `radius`: its size, for being hit.
 */
export function stationCore(toon: Toon, radius: number) {
  const root = new Group();
  const body = new Group();
  root.add(body);
  const shell = toon(FLIGHT_COLOURS.drone);
  const dark = toon(FLIGHT_COLOURS.droneDark);
  const ring = new Mesh(new TorusGeometry(radius * 0.85, radius * 0.08, 6, 24), dark);
  ring.rotation.x = Math.PI / 2;
  body.add(ring, new Mesh(new SphereGeometry(radius * 0.45, 14, 8), shell));
  for (const turn of [0, 0.25, 0.5, 0.75]) {
    const spoke = new Mesh(new BoxGeometry(radius * 0.8, 0.08, 0.14), dark);
    spoke.rotation.y = turn * Math.PI * 2;
    spoke.position.set(Math.cos(turn * Math.PI * 2) * radius * 0.6, 0, -Math.sin(turn * Math.PI * 2) * radius * 0.6);
    body.add(spoke);
  }
  body.add(noInk(place(new Mesh(new SphereGeometry(0.16, 8, 6), glow(FLIGHT_COLOURS.lens)), 0, 0, radius * 0.46)));
  const lights = Array.from({ length: 12 }, (_, i) => {
    const angle = ((i + 0.5) / 12) * Math.PI * 2;
    const light = noInk(
      place(
        new Mesh(new SphereGeometry(0.09, 6, 4), glow(FLIGHT_COLOURS.saucerLight)),
        Math.cos(angle) * radius * 0.85,
        radius * 0.08,
        Math.sin(angle) * radius * 0.85
      )
    );
    body.add(light);
    return light;
  });
  const plates = Array.from({ length: BIG_PLATES }, (_, i) => {
    const angle = ((i + 0.5) / BIG_PLATES) * Math.PI * 2;
    const plate = place(
      new Mesh(new BoxGeometry(radius * 0.22, 0.08, radius * 0.16), dark),
      Math.cos(angle) * radius * 0.38,
      radius * 0.26,
      Math.sin(angle) * radius * 0.38
    );
    plate.rotation.y = -angle;
    body.add(plate);
    return plate;
  });
  const flash = bigFlash(radius * 0.95);
  body.add(flash);
  return { root, body, lights, plates, flash };
}
