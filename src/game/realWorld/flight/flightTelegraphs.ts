import { Group } from 'three';
import { mostOf, windUpsSeen, type Flight, type FlightPlan, type Shooter } from '@/game/core/realWorld/flight';
import { telegraphMeshes, TELEGRAPH_STYLE, wallBlot, warningInk } from './flightMeshes';

export interface FlightTelegraphs {
  /** Every wind-up's pieces: add it to the playfield. */
  root: Group;
  /** Draw each shooter winding up, as the core's timetable has it at `flight`'s moment. */
  show(flight: Flight): void;
}

/** Most walls winding up at once that show their row. */
const WALLS = 4;

/**
 * The telegraphs (#279): before any volley, its shooter winds up. A pen ring
 * closes in round it and marks fill in, clock-wise, one by one: pink blots
 * for soft fire, orange points for anything the blaster can't stop (shape
 * and colour both say which). A wall also shows its row on the field where
 * it will fire, the gap open. They come from `windUpsSeen`, the same
 * timetable the shots do. Under reduced motion the ring holds still; the
 * marks still fill. Nothing blinks.
 */
export function createFlightTelegraphs(
  plan: FlightPlan,
  heights: Record<Shooter, number>,
  tilt: number,
  reducedMotion: boolean
): FlightTelegraphs {
  const root = new Group();
  // The most that could wind up at once, in any wave (#280): every enemy of the busiest, and a big ship.
  const most = mostOf(plan);
  const shooters = Math.max(most.drones, most.saucers, most.searchlights) + 1;
  const winding = Array.from({ length: shooters }, () => {
    const pieces = telegraphMeshes();
    // Faces the camera, tilted down.
    pieces.root.rotation.x = -tilt;
    root.add(pieces.root);
    return pieces;
  });
  const widest = Math.max(
    ...Object.values(plan.fire.patterns).flatMap(({ emitters }) =>
      emitters.map((each) => (each.form === 'line' ? (each.count ?? 1) : 0))
    )
  );
  const blots = Array.from({ length: WALLS * widest }, () => {
    const blot = wallBlot();
    root.add(blot);
    return blot;
  });

  return {
    root,
    show(flight) {
      const seen = windUpsSeen(plan, flight, flight.ship);
      let blot = 0;
      winding.forEach(({ root: group, ring, soft, hard }, i) => {
        const windUp = seen[i];
        group.visible = !!windUp;
        if (!windUp) return;
        const height = heights[windUp.shooter];
        group.position.set(windUp.at.x, height, -windUp.at.y);
        const scale = reducedMotion
          ? TELEGRAPH_STYLE.reducedRing
          : TELEGRAPH_STYLE.ring.from + (1 - TELEGRAPH_STYLE.ring.from) * windUp.progress;
        ring.scale.setScalar(TELEGRAPH_STYLE.reach * scale);
        const filled = Math.ceil(windUp.progress * TELEGRAPH_STYLE.marks);
        soft.forEach((mark, k) => (mark.visible = !windUp.hard && k < filled));
        hard.forEach((mark, k) => (mark.visible = windUp.hard && k < filled));
        for (const at of windUp.wall) {
          const piece = blots[blot++];
          if (!piece) break;
          piece.visible = true;
          piece.material = warningInk(windUp.hard);
          piece.position.set(at.x, height, -at.y);
        }
      });
      for (; blot < blots.length; blot++) blots[blot].visible = false;
    }
  };
}
