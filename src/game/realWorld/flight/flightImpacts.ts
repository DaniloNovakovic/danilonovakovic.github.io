import {
  CircleGeometry,
  DodecahedronGeometry,
  DoubleSide,
  Group,
  IcosahedronGeometry,
  Mesh,
  MeshBasicMaterial,
  RingGeometry,
  TetrahedronGeometry,
  type BufferGeometry
} from 'three';
import type { Enemy, FlightEvent, Impact, Vec } from '@/game/core/realWorld/flight';
import { NIGHT_LAB, seededRandom, type Toon } from '../toon';
import { FLIGHT_COLOURS } from './flightMeshes';

/**
 * How a hit and a knock-out look (#277), as named numbers in the real
 * world's current low-poly toon style, so a new visual direction (#274) restyles them here.
 */
export const IMPACT_STYLE = {
  /** An enemy goes white for this long on each hit, fading (never under reduced motion). */
  flash: { seconds: 0.1, opacity: 0.85 },
  /**
   * Pieces off what a shot landed on: a few small chips off one it only
   * struck, a knock-out's burst of chunky ones. Inked like everything solid.
   * Sizes in metres, speeds in metres a second (`lift`, upward); gone after `seconds`.
   */
  debris: {
    chip: { count: 3, size: [0.05, 0.09], speed: [1.5, 3], lift: [1, 2.2], seconds: 0.45 },
    burst: { count: 10, size: [0.11, 0.24], speed: [2.5, 5.5], lift: [1.5, 3.5], seconds: 1.1 }
  } satisfies Record<Impact, DebrisStyle>,
  gravity: 9,
  /** Tumbling, radians a second at most. */
  spin: 12,
  /** Pieces shrink away over the last this share of their time. */
  fade: 0.3,
  /** A knock-out's shock ring: a flat paper band with an ink edge, spreading from where it went and fading. */
  ring: {
    seconds: 0.35,
    from: 0.25,
    reach: { drone: 1.5, saucer: 2.1, searchlight: 2.6, carrier: 6, core: 6, mothership: 3 } satisfies Record<
      Enemy,
      number
    >,
    band: 0.16,
    edge: 0.05,
    opacity: 0.9
  },
  /** A white spark where it went, the knock-out's flash (never under reduced motion). */
  spark: { seconds: 0.09, radius: 0.55 },
  /** The view shakes a little on a knock-out (never under reduced motion), in metres, about `rate` times a second. */
  shake: { seconds: 0.2, metres: 0.1, rate: 47 },
  /** Under reduced motion a hit-stop is held this long at most. */
  reducedHitStop: 0.03,
  /** Each enemy's pieces, in its own colours. */
  colours: {
    drone: [FLIGHT_COLOURS.drone, FLIGHT_COLOURS.droneDark, FLIGHT_COLOURS.drone, FLIGHT_COLOURS.lens],
    saucer: [FLIGHT_COLOURS.saucer, FLIGHT_COLOURS.saucerDark, FLIGHT_COLOURS.saucer, FLIGHT_COLOURS.saucerLight],
    searchlight: [FLIGHT_COLOURS.saucer, FLIGHT_COLOURS.saucerDark, FLIGHT_COLOURS.saucer, NIGHT_LAB.brain],
    carrier: [FLIGHT_COLOURS.saucer, FLIGHT_COLOURS.saucerDark, FLIGHT_COLOURS.drone, FLIGHT_COLOURS.saucerLight],
    core: [FLIGHT_COLOURS.drone, FLIGHT_COLOURS.droneDark, FLIGHT_COLOURS.saucerDark, FLIGHT_COLOURS.lens],
    // An emitter shot out (#243): hull shards and its tractor pink.
    mothership: [FLIGHT_COLOURS.saucer, FLIGHT_COLOURS.saucerDark, NIGHT_LAB.brain, FLIGHT_COLOURS.saucerLight]
  } satisfies Record<Enemy, readonly number[]>
};

interface DebrisStyle {
  count: number;
  size: readonly [number, number];
  speed: readonly [number, number];
  lift: readonly [number, number];
  seconds: number;
}

/** Where piece `k` of an impact is, `since` seconds on, from where it was hit: across, up, along, its turn and size. */
export interface Piece {
  x: number;
  up: number;
  y: number;
  turn: number;
  size: number;
}

const between = (random: () => number, [low, high]: readonly [number, number]) => low + random() * (high - low);

/**
 * Piece `k` of an `impact` (seeded by `seed`, so it flies the same way every
 * time), `since` seconds after it was hit: flung out across the field and up,
 * falling and tumbling, shrinking away at the end. Null once it's gone.
 * Field metres: `x` across, `y` up the field, `up` above where it was hit.
 */
export function pieceAt(impact: Impact, seed: number, k: number, since: number): Piece | null {
  const style: DebrisStyle = IMPACT_STYLE.debris[impact];
  if (since < 0 || since >= style.seconds) return null;
  const random = seededRandom(seed * 131 + k * 7919);
  const angle = random() * Math.PI * 2;
  const speed = between(random, style.speed);
  const lift = between(random, style.lift);
  const size = between(random, style.size);
  const spin = (random() - 0.5) * 2 * IMPACT_STYLE.spin;
  const left = 1 - since / style.seconds;
  return {
    x: Math.cos(angle) * speed * since,
    y: Math.sin(angle) * speed * since,
    up: lift * since - (IMPACT_STYLE.gravity / 2) * since * since,
    turn: spin * since,
    size: size * Math.min(1, left / IMPACT_STYLE.fade)
  };
}

/** A knock-out's shock ring off `enemy`, `since` seconds after: how far it has spread and how strong it still is; null once gone. */
export function ringAt(enemy: Enemy, since: number): { radius: number; opacity: number } | null {
  const { seconds, from, reach, opacity } = IMPACT_STYLE.ring;
  if (since < 0 || since >= seconds) return null;
  const f = since / seconds;
  // Fast out, easing off: it reads as a shove of air, not a ripple.
  const eased = 1 - (1 - f) ** 3;
  return { radius: from + (reach[enemy] - from) * eased, opacity: opacity * (1 - f) };
}

/** How strong a flash is, `since` seconds after the hit: 1, fading to 0. */
export const flashAt = (since: number, seconds: number = IMPACT_STYLE.flash.seconds) =>
  since < 0 || since >= seconds ? 0 : 1 - since / seconds;

/** The view's shake, `since` seconds after a knock-out: an offset in metres, settling to nothing. */
function shakeAt(since: number): { x: number; y: number } {
  const { seconds, metres, rate } = IMPACT_STYLE.shake;
  if (since < 0 || since >= seconds) return { x: 0, y: 0 };
  const left = (1 - since / seconds) * metres;
  return { x: Math.sin(since * rate * 2 * Math.PI) * left, y: Math.cos(since * rate * 1.3 * 2 * Math.PI) * left * 0.6 };
}

/** The most pieces and rings in the air at once: the oldest go first. */
const PIECES = 64;
const RINGS = 6;

export interface FlightImpacts {
  /** Everything in the field: add it to the playfield. */
  root: Group;
  /** A `debris` event: pieces fly off where it landed; a knock-out's burst also sends a ring out and shakes the view. */
  spawn(event: Extract<FlightEvent, { type: 'debris' }>): void;
  /** Enemy `key` (its kind and number) was struck: it flashes. */
  flash(key: string): void;
  /** How strong `key`'s flash is right now, 0..1: always 0 under reduced motion. */
  flashOf(key: string): number;
  /** The view's shake right now, in metres: always none under reduced motion. */
  shake(): { x: number; y: number };
  /** Move everything on `dt` seconds (0 while a hit-stop holds) and draw it. */
  show(dt: number): void;
  /** A Try again: nothing left in the air. */
  clear(): void;
}

/**
 * Knock-outs and hits, drawn (#277): what the core's `debris` events say
 * flew off, as inked low-poly pieces; a knock-out's shock ring and white
 * spark; each struck enemy's flash; and the view's shake. Under reduced
 * motion there's no spark, flash or shake: the pieces and the ring still show.
 * Its own clock, so a hit-stop holds it still too.
 */
export function createFlightImpacts(
  toon: Toon,
  heightOf: Record<Enemy, number>,
  reducedMotion: boolean
): FlightImpacts {
  const root = new Group();
  const shapes: BufferGeometry[] = [
    new DodecahedronGeometry(1, 0),
    new TetrahedronGeometry(1.3),
    new IcosahedronGeometry(1, 0)
  ];
  const pieces = Array.from({ length: PIECES }, (_, i) => {
    const mesh = new Mesh(shapes[i % shapes.length], toon(FLIGHT_COLOURS.saucer));
    mesh.visible = false;
    root.add(mesh);
    return { mesh, impact: 'chip' as Impact, seed: 0, k: 0, at: { x: 0, y: 0 } as Vec, height: 0, born: -Infinity };
  });
  const flat = (colour: number) =>
    new MeshBasicMaterial({ color: colour, transparent: true, depthWrite: false, side: DoubleSide, fog: false });
  const rings = Array.from({ length: RINGS }, () => {
    const group = new Group();
    group.rotation.x = -Math.PI / 2;
    const band = new Mesh(new RingGeometry(1 - IMPACT_STYLE.ring.band, 1, 32), flat(NIGHT_LAB.paper));
    const edge = new Mesh(new RingGeometry(1, 1 + IMPACT_STYLE.ring.edge, 32), flat(NIGHT_LAB.ink));
    const spark = new Mesh(new CircleGeometry(IMPACT_STYLE.spark.radius, 12), flat(FLIGHT_COLOURS.flash));
    for (const mesh of [band, edge, spark]) {
      mesh.userData.noInk = true;
      group.add(mesh);
    }
    group.visible = false;
    root.add(group);
    return { group, band, edge, spark, enemy: 'saucer' as Enemy, born: -Infinity };
  });
  const flashes = new Map<string, number>();
  let clock = 0;
  let spawned = 0;
  let nextPiece = 0;
  let nextRing = 0;
  let shookAt = -Infinity;

  const showPiece = (piece: (typeof pieces)[number]) => {
    const at = pieceAt(piece.impact, piece.seed, piece.k, clock - piece.born);
    piece.mesh.visible = !!at;
    if (!at) return;
    piece.mesh.position.set(piece.at.x + at.x, Math.max(0, piece.height + at.up), -(piece.at.y + at.y));
    piece.mesh.rotation.set(at.turn, at.turn * 0.7, 0);
    piece.mesh.scale.setScalar(at.size);
  };
  const showRing = (ring: (typeof rings)[number]) => {
    const since = clock - ring.born;
    const at = ringAt(ring.enemy, since);
    ring.group.visible = !!at;
    if (!at) return;
    ring.band.scale.setScalar(at.radius);
    ring.edge.scale.setScalar(at.radius);
    (ring.band.material as MeshBasicMaterial).opacity = at.opacity;
    (ring.edge.material as MeshBasicMaterial).opacity = at.opacity;
    const spark = reducedMotion ? 0 : flashAt(since, IMPACT_STYLE.spark.seconds);
    ring.spark.visible = spark > 0;
    ring.spark.scale.setScalar(0.6 + 0.4 * spark);
    (ring.spark.material as MeshBasicMaterial).opacity = spark;
  };

  return {
    root,
    spawn({ enemy, at, impact }) {
      const seed = ++spawned;
      const colours = IMPACT_STYLE.colours[enemy];
      const height = heightOf[enemy];
      for (let k = 0; k < IMPACT_STYLE.debris[impact].count; k++) {
        const piece = pieces[nextPiece];
        nextPiece = (nextPiece + 1) % PIECES;
        Object.assign(piece, { impact, seed, k, at: { ...at }, height, born: clock });
        piece.mesh.material = toon(colours[k % colours.length]);
      }
      if (impact !== 'burst') return;
      const ring = rings[nextRing];
      nextRing = (nextRing + 1) % RINGS;
      ring.enemy = enemy;
      ring.born = clock;
      ring.group.position.set(at.x, height, -at.y);
      shookAt = clock;
    },
    flash(key) {
      flashes.set(key, clock);
    },
    flashOf(key) {
      const born = flashes.get(key);
      return reducedMotion || born === undefined ? 0 : flashAt(clock - born);
    },
    shake() {
      return reducedMotion ? { x: 0, y: 0 } : shakeAt(clock - shookAt);
    },
    show(dt) {
      clock += dt;
      pieces.forEach(showPiece);
      rings.forEach(showRing);
    },
    clear() {
      for (const piece of pieces) piece.born = -Infinity;
      for (const ring of rings) ring.born = -Infinity;
      flashes.clear();
      shookAt = -Infinity;
      pieces.forEach(showPiece);
      rings.forEach(showRing);
    }
  };
}
