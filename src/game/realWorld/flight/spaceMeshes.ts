import {
  BoxGeometry,
  CanvasTexture,
  CylinderGeometry,
  DodecahedronGeometry,
  DoubleSide,
  Group,
  IcosahedronGeometry,
  Mesh,
  MeshBasicMaterial,
  PlaneGeometry,
  SphereGeometry,
  TorusGeometry,
  type Object3D
} from 'three';
import { seededRandom, type Toon } from '../toon';
import { FLIGHT_INK, INK_TONES } from './flightLook';
import { FLIGHT_COLOURS } from './flightMeshes';

/**
 * Space's pieces (#275), in the flight's pen (#274): Earth, the Moon, the
 * mothership's silhouette, the wreck field's scrap, the relay station, the
 * mothership's escorts, a wreck chunk on the field, and the nebula. Each is
 * drawn by its greys (`INK_TONES`): no colour, which stays kept for danger.
 * Every piece is about a metre across (a radius of 1), scaled where it's put.
 */

function place<T extends Object3D>(object: T, x = 0, y = 0, z = 0): T {
  object.position.set(x, y, z);
  return object;
}

const noInk = <T extends Object3D>(object: T): T => {
  object.userData.noInk = true;
  return object;
};

/** A point `r` out on a sphere, at `lat`, `lon` (radians). */
const onSphere = (r: number, lat: number, lon: number) =>
  [r * Math.cos(lat) * Math.cos(lon), r * Math.sin(lat), r * Math.cos(lat) * Math.sin(lon)] as const;

/** Earth's tilt toward the camera (radians about `x`): its continents face up the view, not its pole. */
const EARTH_TILT = -0.95;

/**
 * Earth: hatched oceans (single strokes), its continents cross-hatched
 * patches, a white cap at the pole. Small at first; the flight grows it
 * stage by stage. `globe` turns on its axis; `root` holds it tilted toward the view.
 */
export function earthGlobe(toon: Toon) {
  const root = new Group();
  const globe = new Group();
  root.rotation.x = EARTH_TILT;
  root.add(globe);
  const ocean = new Mesh(new IcosahedronGeometry(1, 3), toon(INK_TONES.strokes));
  globe.add(ocean);
  const land = toon(INK_TONES.cross);
  // Continents, roughly where they are: a hand-placed few, flattened onto the globe.
  const continents: [number, number, number][] = [
    [0.7, 0.2, 0.42],
    [0.25, 0.9, 0.38],
    [-0.25, 1.1, 0.3],
    [0.5, 2.3, 0.45],
    [-0.4, 2.6, 0.3],
    [0.15, -0.9, 0.34]
  ];
  // Each a few patches jostled together, so no coast is one straight edge.
  const random = seededRandom(3);
  for (const [lat, lon, size] of continents) {
    for (let k = 0; k < 3; k++) {
      const at = onSphere(0.95, lat + (random() - 0.5) * size, lon + (random() - 0.5) * size * 1.4);
      const patch = place(new Mesh(new DodecahedronGeometry(size * (0.45 + random() * 0.25), 0), land), ...at);
      patch.lookAt(0, 0, 0);
      patch.rotation.z = random() * Math.PI;
      patch.scale.set(1, 1.3, 0.25);
      globe.add(patch);
    }
  }
  const cap = place(new Mesh(new SphereGeometry(0.42, 10, 4), toon(INK_TONES.solid)), 0, 0.84, 0);
  cap.scale.y = 0.35;
  globe.add(cap);
  return { root, globe };
}

/** The Moon: single strokes, its craters darker dents (bare card). */
export function moonGlobe(toon: Toon) {
  const root = new Group();
  root.add(new Mesh(new IcosahedronGeometry(1, 2), toon(INK_TONES.strokes)));
  const random = seededRandom(275);
  const crater = toon(INK_TONES.bare);
  for (let i = 0; i < 9; i++) {
    const dent = place(
      new Mesh(new SphereGeometry(0.12 + random() * 0.16, 8, 4), crater),
      ...onSphere(0.95, (random() - 0.5) * 2.4, random() * Math.PI * 2)
    );
    dent.lookAt(0, 0, 0);
    dent.scale.z = 0.3;
    root.add(dent);
  }
  return root;
}

/**
 * The mothership from below and behind: a great dark saucer, its underside
 * bare card, rim lights in a ring, the hangar Danilo left by a slot of black.
 */
export function mothershipSilhouette(toon: Toon) {
  const root = new Group();
  const hull = new Mesh(new CylinderGeometry(1, 0.7, 0.22, 24), toon(INK_TONES.bare));
  const dome = place(
    new Mesh(new SphereGeometry(0.45, 16, 6, 0, Math.PI * 2, 0, Math.PI / 2), toon(INK_TONES.strokes)),
    0,
    0.1
  );
  dome.scale.y = 0.6;
  const belly = place(new Mesh(new CylinderGeometry(0.6, 0.35, 0.12, 20), toon(INK_TONES.bare)), 0, -0.16);
  const hangar = place(new Mesh(new BoxGeometry(0.3, 0.06, 0.2), toon(INK_TONES.bare)), 0, -0.02, -0.92);
  root.add(hull, dome, belly, hangar);
  const lit = toon(INK_TONES.solid);
  for (let i = 0; i < 16; i++) {
    const angle = (i / 16) * Math.PI * 2;
    root.add(place(new Mesh(new SphereGeometry(0.035, 6, 4), lit), Math.cos(angle) * 0.99, 0, Math.sin(angle) * 0.99));
  }
  return root;
}

/**
 * A piece of the wreck field's scrap (`kind` 0..2), far below: a bent hull
 * plate, a girder, a broken ring. Darker than a chunk on the field, so the
 * scrap reads as backdrop and the chunks as what's in the way.
 */
export function wreckScrap(toon: Toon, kind: number) {
  const root = new Group();
  if (kind % 3 === 0) {
    const plate = new Mesh(new BoxGeometry(1.6, 0.08, 1), toon(INK_TONES.strokes));
    const bent = place(new Mesh(new BoxGeometry(0.7, 0.08, 1), toon(INK_TONES.bare)), 1.05, 0.25);
    bent.rotation.z = 0.6;
    root.add(plate, bent);
  } else if (kind % 3 === 1) {
    const girder = new Mesh(new BoxGeometry(2.2, 0.16, 0.16), toon(INK_TONES.strokes));
    for (const x of [-0.8, -0.2, 0.4]) {
      const strut = place(new Mesh(new BoxGeometry(0.08, 0.5, 0.08), toon(INK_TONES.bare)), x, 0.2);
      strut.rotation.z = 0.5;
      root.add(strut);
    }
    root.add(girder);
  } else {
    root.add(new Mesh(new TorusGeometry(0.8, 0.12, 5, 16, Math.PI * 1.3), toon(INK_TONES.strokes)));
  }
  return root;
}

/**
 * The alien relay station: a hub on a long truss, a dish aimed up the field
 * (toward Earth, listening), panels either side, docking arms. The gun line
 * and the core are docked on it, above.
 */
export function relayStation(toon: Toon) {
  const root = new Group();
  const shell = toon(INK_TONES.strokes);
  const dark = toon(INK_TONES.bare);
  root.add(new Mesh(new BoxGeometry(0.16, 0.16, 2.4), dark));
  const hub = new Mesh(new CylinderGeometry(0.3, 0.3, 0.5, 12), shell);
  hub.rotation.x = Math.PI / 2;
  root.add(hub);
  const dish = place(new Mesh(new SphereGeometry(0.45, 14, 6, 0, Math.PI * 2, 0, Math.PI / 3), shell), 0, 0, -1.25);
  dish.rotation.x = -Math.PI / 2;
  root.add(dish);
  for (const side of [-1, 1]) {
    for (const z of [-0.5, 0.5]) {
      const panel = place(new Mesh(new BoxGeometry(0.9, 0.03, 0.36), dark), side * 0.75, 0, z);
      root.add(panel, place(new Mesh(new BoxGeometry(0.4, 0.05, 0.05), shell), side * 0.3, 0, z));
    }
  }
  const ring = place(new Mesh(new TorusGeometry(0.55, 0.05, 4, 20), shell), 0, 0, 0.9);
  root.add(ring);
  return root;
}

/** One of the mothership's escorts, far off: a wedge with a dark keel, a speck of a ship. */
export function escortShip(toon: Toon) {
  const root = new Group();
  const hull = new Mesh(new CylinderGeometry(0, 0.5, 1.4, 3), toon(INK_TONES.cross));
  hull.rotation.x = -Math.PI / 2;
  hull.scale.set(1, 1, 0.35);
  root.add(hull, place(new Mesh(new BoxGeometry(0.12, 0.1, 1.1), toon(INK_TONES.strokes)), 0, -0.06, 0.1));
  return root;
}

/**
 * A wreck chunk on the field (#275): jagged and solid, cross-hatched so it
 * never reads as Danilo's white ship, a torn plate across it and a strap of
 * orange hazard paint round it (colour is kept for what can hurt, like a
 * thrown crate's strap). `body` turns; the strap stays flat. Its radius is about 1 (scale it to the chunk's).
 */
export function wreckChunk(toon: Toon, seed: number) {
  const root = new Group();
  const body = new Group();
  root.add(body);
  const random = seededRandom(seed);
  const rock = new Mesh(new DodecahedronGeometry(0.8, 0), toon(INK_TONES.cross));
  rock.scale.set(1 + random() * 0.25, 0.55 + random() * 0.2, 0.9 + random() * 0.25);
  const plate = place(new Mesh(new BoxGeometry(1.5, 0.08, 0.5), toon(INK_TONES.strokes)), 0.1, 0.4);
  plate.rotation.set(0.2, random() * Math.PI, 0.3);
  const rib = place(new Mesh(new BoxGeometry(0.12, 0.12, 1.4), toon(INK_TONES.solid)), -0.35, 0.3);
  rib.rotation.y = 0.7;
  body.add(rock, plate, rib);
  // The strap goes round it flat, so it shows from above however the chunk turns.
  const strap = new Mesh(new TorusGeometry(0.88, 0.07, 4, 18), toon(FLIGHT_COLOURS.spike));
  strap.rotation.x = Math.PI / 2;
  root.add(strap);
  return { root, body };
}

/** The pen's cream, as CSS `r,g,b`. */
const CREAM = [16, 8, 0].map((shift) => (FLIGHT_INK.ink >> shift) & 0xff).join(',');

/** A cloud on a canvas, for the nebula's wisps: a few soft cream blots overlapping, thinning to nothing at the edges. */
function wispTexture() {
  const size = 128;
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = size;
  const pen = canvas.getContext('2d');
  const random = seededRandom(9);
  if (pen) {
    for (let i = 0; i < 6; i++) {
      const x = size * (0.3 + random() * 0.4);
      const y = size * (0.35 + random() * 0.3);
      const r = size * (0.16 + random() * 0.16);
      const blot = pen.createRadialGradient(x, y, 0, x, y, r);
      blot.addColorStop(0, `rgba(${CREAM},0.6)`);
      blot.addColorStop(1, `rgba(${CREAM},0)`);
      pen.fillStyle = blot;
      pen.fillRect(0, 0, size, size);
    }
  }
  return new CanvasTexture(canvas);
}

/**
 * The nebula's wisps: faint cream clouds below the field, which the pen
 * turns into loose single strokes on the black. `count` of them; flat,
 * facing up. Never over the field: nothing of the fight is hidden by them.
 */
export function nebulaWisps(count: number) {
  const map = wispTexture();
  const material = new MeshBasicMaterial({
    map,
    transparent: true,
    opacity: 0.07,
    depthWrite: false,
    side: DoubleSide,
    fog: false
  });
  const random = seededRandom(4);
  return Array.from({ length: count }, () => {
    const wisp = noInk(new Mesh(new PlaneGeometry(1, 1), material));
    wisp.rotation.x = -Math.PI / 2;
    wisp.scale.set(1 + random() * 0.8, 0.5 + random() * 0.4, 1);
    return wisp;
  });
}

/**
 * A plane, `width` by `length`, of `rgb`: clear at its near end, `alpha`
 * from `full` (0..1) of the way along, and on. Its near edge wanders, so
 * the pen draws a cloud bank, not a ruled line.
 */
function gradientPlane(width: number, length: number, rgb: string, alpha: number, full: number) {
  const size = 128;
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = size;
  const pen = canvas.getContext('2d');
  if (pen) {
    // The canvas's top is the plane's far end; column by column, the edge wanders.
    for (let column = 0; column < size; column++) {
      const u = column / size;
      const wander = 0.05 * Math.sin(u * 17) + 0.035 * Math.sin(u * 41 + 1.3);
      const gradient = pen.createLinearGradient(0, size, 0, 0);
      gradient.addColorStop(0, `rgba(${rgb},0)`);
      gradient.addColorStop(Math.min(1, Math.max(0.05, full + wander)), `rgba(${rgb},${alpha})`);
      gradient.addColorStop(1, `rgba(${rgb},${alpha})`);
      pen.fillStyle = gradient;
      pen.fillRect(column, 0, 1, size);
    }
  }
  const material = new MeshBasicMaterial({
    map: new CanvasTexture(canvas),
    transparent: true,
    depthWrite: false,
    depthTest: false,
    fog: false
  });
  const plane = noInk(new Mesh(new PlaneGeometry(width, length), material));
  plane.rotation.x = -Math.PI / 2;
  return plane;
}

/**
 * The nebula's veil over the far end of the field (#275): clear up to where
 * Danilo sees clearly (`from`, up the field), thickening to the field's far
 * end (`to`) and on `beyond` it. Two layers: black, dimming what's there
 * to at most `dim` (it never hides anything), and over it a thin cream haze
 * (`haze`, its most), which the pen draws as loose strokes: where he can't
 * see so well. `width`, across.
 */
export function nebulaVeil(
  width: number,
  { from, to, beyond }: { from: number; to: number; beyond: number },
  { dim, haze }: { dim: number; haze: number }
) {
  const length = to + beyond - from;
  const full = (to - from) / length;
  const veil = new Group();
  const dark = gradientPlane(width, length, '0,0,0', dim, full);
  const mist = gradientPlane(width, length, CREAM, haze, full);
  dark.renderOrder = 10;
  mist.renderOrder = 11;
  veil.add(dark, mist);
  veil.position.z = -(from + length / 2);
  return veil;
}
