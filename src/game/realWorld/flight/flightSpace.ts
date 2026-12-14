import { Group, type Object3D } from 'three';
import {
  chunksSeen,
  endingAt,
  sightOf,
  spaceOf,
  type Flight,
  type FlightPlan,
  type LandmarkName
} from '@/game/core/realWorld/flight';
import { seededRandom, type Toon } from '../toon';
import {
  earthGlobe,
  escortShip,
  moonGlobe,
  mothershipSilhouette,
  nebulaVeil,
  nebulaWisps,
  relayStation,
  wreckChunk,
  wreckScrap
} from './spaceMeshes';

/**
 * Where each piece of space sits and how it moves (#275), in world metres
 * (`x` across, `y` up, `z` toward Danilo's end: up the field is -z). The
 * field is at `y` 0; space is below it, the way the stars are, so the camera
 * looks down past the fight into it. Things further down pass slower
 * (parallax); under reduced motion all of it passes `reduced` times as fast.
 * Speeds are metres a second toward Danilo's end, on the stage's clock.
 */
const SPACE_STYLE = {
  reduced: 0.3,
  /** Earth: ahead, low and to the right, `size` metres of radius for each unit of the stage's `earth`. */
  earth: { at: [20, -56, -84] as const, size: 3.2, grow: 1.5, spin: 0.02 },
  /** The end (#244): Earth rises from below into view, under the field, as the camera pulls back. */
  reveal: { at: [0, -70, -60] as const, radius: 58 },
  /** Stage 1: the mothership, below and behind, shrinking away as Danilo leaves it. */
  mothership: { at: [-16, -24, -6] as const, radius: 10, recede: 0.15, shrink: 20 },
  /** Stage 2: scrap drifting past at three depths, round and round. */
  wrecks: {
    count: 18,
    depths: [-14, -24, -38] as const,
    speeds: [3.2, 2, 1.2],
    width: 70,
    from: -110,
    to: 6,
    spin: 0.25
  },
  /** Stage 3: the relay station, passing slowly below; the Moon off to the left, slower still. */
  relayStation: { at: [18, -30, -30] as const, size: 9, speed: 0.3 },
  moon: { at: [-30, -50, -90] as const, radius: 6, speed: 0.3 },
  /** Stage 4: the escorts, specks in a loose line against Earth, drifting side to side. */
  escorts: { count: 6, at: [10, -44, -72] as const, gap: 4.5, size: 1.5, sway: 2.5, every: 24 },
  /** Stage 4's nebula: the wisps below the field, and the veil's reach past the far end. */
  nebula: { haze: 0.13, wisps: 9, size: 22, depth: -12, speed: 1.6, beyond: 30, height: 1.4, width: 120 },
  /** A chunk on the field tumbles this fast (radians a second), at the ship's height. */
  chunk: { spin: 0.35, height: 0.3 }
} as const;

type Landmarks = Record<LandmarkName, Object3D>;

/** `t` seconds on, round and round from `from` to `to`, starting at `start`. */
const around = (start: number, t: number, from: number, to: number) =>
  from + ((((start - from + t) % (to - from)) + (to - from)) % (to - from));

/**
 * Space for the flight (#275): the backdrop under the field (Earth growing
 * stage by stage, each stage's landmarks), the wreck chunks on the field, the
 * nebula's veil and wisps. `show` draws it all from the flight: which stage
 * (its plan's `space`), how far into it (`stageT`), and whether it's over
 * (the story stop: Earth fills the view). Under reduced motion it passes
 * slower and the end cuts to Earth rather than growing into it. Nothing flashes.
 */
export function createFlightSpace(plan: FlightPlan, toon: Toon, reducedMotion: boolean) {
  const S = SPACE_STYLE;
  const pace = reducedMotion ? S.reduced : 1;
  const backdrop = new Group();
  const field = new Group();

  const { root: earth, globe } = earthGlobe(toon);
  backdrop.add(earth);

  const mothership = mothershipSilhouette(toon);
  const random = seededRandom(275);
  const scrap = Array.from({ length: S.wrecks.count }, (_, i) => {
    const piece = wreckScrap(toon, i);
    const layer = i % S.wrecks.depths.length;
    piece.scale.setScalar(1.2 + random() * 1.6 + (2 - layer) * 0.4);
    piece.rotation.set(random() * 3, random() * 3, random() * 3);
    return {
      piece,
      layer,
      x: (random() - 0.5) * S.wrecks.width,
      z: S.wrecks.from + random() * (S.wrecks.to - S.wrecks.from)
    };
  });
  const wrecks = new Group();
  wrecks.add(...scrap.map(({ piece }) => piece));
  const station = relayStation(toon);
  station.scale.setScalar(S.relayStation.size);
  const moon = moonGlobe(toon);
  moon.scale.setScalar(S.moon.radius);
  const escorts = new Group();
  const escortShips = Array.from({ length: S.escorts.count }, () => {
    const ship = escortShip(toon);
    ship.scale.setScalar(S.escorts.size);
    escorts.add(ship);
    return ship;
  });
  const landmarks: Landmarks = { mothership, wrecks, relayStation: station, moon, escorts };
  backdrop.add(...Object.values(landmarks));

  // The nebula: wisps below, the veil over the far end of the field.
  const wisps = nebulaWisps(S.nebula.wisps);
  wisps.forEach((wisp) => wisp.scale.multiplyScalar(S.nebula.size));
  const wispLayer = new Group();
  wispLayer.add(...wisps);
  backdrop.add(wispLayer);
  const nebula = plan.stages.map(({ space }) => space.hazard).find((hazard) => hazard?.kind === 'nebula');
  const veil =
    nebula?.kind === 'nebula'
      ? nebulaVeil(
          S.nebula.width,
          { from: nebula.clear, to: plan.field.depth, beyond: S.nebula.beyond },
          { dim: nebula.dim, haze: S.nebula.haze }
        )
      : null;
  if (veil) {
    veil.position.y = S.nebula.height;
    field.add(veil);
  }

  // The chunks on the field: as many as any stage has.
  const most = Math.max(
    0,
    ...plan.stages.map(({ space: { hazard } }) => (hazard?.kind === 'chunks' ? hazard.chunks.length : 0))
  );
  const chunks = Array.from({ length: most }, (_, i) => wreckChunk(toon, 7 + i));
  field.add(...chunks.map(({ root }) => root));

  /** Earth's radius as drawn, eased toward the stage's. */
  let earthNow = -1;

  /** Earth at the stage's size, `ease` (0..1, eased already) of the way risen into the end's place. */
  const showEarth = (target: number, ease: number, dt: number, t: number) => {
    earthNow = earthNow < 0 ? target : earthNow + (target - earthNow) * Math.min(1, dt * S.earth.grow);
    const [x0, y0, z0] = S.earth.at;
    const [x1, y1, z1] = S.reveal.at;
    earth.position.set(x0 + (x1 - x0) * ease, y0 + (y1 - y0) * ease, z0 + (z1 - z0) * ease);
    earth.scale.setScalar(earthNow + (S.reveal.radius - earthNow) * ease);
    // It turns slowly, and comes round to its continents for the reveal.
    globe.rotation.y = t * S.earth.spin * (1 - ease);
  };

  /** Each landmark where it is `t` (paced) seconds into its stage. */
  const place: Record<LandmarkName, (t: number) => void> = {
    mothership(t) {
      const [x, y, z] = S.mothership.at;
      mothership.position.set(x, y, z + t * S.mothership.recede);
      mothership.scale.setScalar(S.mothership.radius / (1 + t / S.mothership.shrink));
    },
    wrecks(t) {
      for (const { piece, layer, x, z } of scrap) {
        piece.position.set(
          x,
          S.wrecks.depths[layer],
          around(z, t * S.wrecks.speeds[layer], S.wrecks.from, S.wrecks.to)
        );
        piece.rotation.y = t * S.wrecks.spin * (layer + 1) * 0.3 + x;
      }
    },
    relayStation(t) {
      const [x, y, z] = S.relayStation.at;
      station.position.set(x, y, z + t * S.relayStation.speed);
    },
    moon(t) {
      const [x, y, z] = S.moon.at;
      moon.position.set(x, y, z + t * S.moon.speed);
    },
    escorts(t) {
      const [x, y, z] = S.escorts.at;
      escortShips.forEach((ship, i) => {
        const sway = S.escorts.sway * Math.sin((2 * Math.PI * t) / S.escorts.every + i);
        ship.position.set(x + (i - (S.escorts.count - 1) / 2) * S.escorts.gap + sway, y + (i % 2) * 2, z - (i % 3) * 4);
      });
    }
  };

  return {
    /** Below the field: add to the scene. */
    backdrop,
    /** On the field: the chunks and the veil (add to the playfield). */
    field,
    /** Draw space as `flight` has it, `dt` seconds on (0: as it is, snapping Earth to its size). */
    show(flight: Flight, dt: number) {
      const space = spaceOf(plan, flight.wave);
      const t = flight.stageT * pace;
      // The end (#244): Earth alone, rising as the ending's clock runs (cut to, under reduced motion).
      const cleared = flight.phase === 'cleared';
      const rise = cleared ? (reducedMotion ? 1 : endingAt(plan, flight.homeT).rise) : 0;
      showEarth(space.earth * S.earth.size, rise, dt, t);
      for (const name of Object.keys(landmarks) as LandmarkName[]) {
        const on = !cleared && space.landmarks.includes(name);
        landmarks[name].visible = on;
        if (on) place[name](t);
      }
      // The nebula clears for the end: nothing between Danilo and home.
      const inNebula = sightOf(plan, flight.wave) !== null && !cleared;
      wispLayer.visible = inNebula;
      if (veil) veil.visible = inNebula;
      if (inNebula)
        wisps.forEach((wisp, i) => {
          const r = seededRandom(i + 40);
          wisp.position.set(
            (r() - 0.5) * 70,
            S.nebula.depth - r() * 14,
            around(-100 + r() * 100, t * S.nebula.speed, -110, 10)
          );
        });
      const seen = chunksSeen(plan, flight);
      chunks.forEach(({ root, body }, i) => {
        const chunk = seen.find((each) => each.i === i);
        root.visible = !!chunk;
        if (!chunk) return;
        root.position.set(chunk.at.x, S.chunk.height, -chunk.at.y);
        root.scale.setScalar(chunk.radius);
        body.rotation.set(t * S.chunk.spin * 0.6 + i, t * S.chunk.spin + i * 2, 0);
      });
    }
  };
}
