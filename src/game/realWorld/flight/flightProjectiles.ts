import { Group, type Object3D } from 'three';
import type { DanilosShot, Flight, FlightPlan, Projectile, ProjectileKind } from '@/game/core/realWorld/flight';
import type { Toon } from '../toon';
import {
  boltMesh,
  coffeeDrip,
  lanceBeam,
  mopSwipe,
  shotMesh,
  spikeMesh,
  thrownCrate,
  thrownSpanner
} from './flightMeshes';

/** Shots fly a little above the ship's plane; enemy shots a little higher. */
const HEIGHT: Record<ProjectileKind, number> = {
  stroke: 0.3,
  swipe: 0.3,
  drip: 0.3,
  beam: 0.3,
  soft: 0.4,
  spiky: 0.4,
  crate: 0.5,
  spanner: 0.5
};
/** Danilo's shots, which turn the way they fly (a fan, a spray, a swipe). */
const DANILOS: ReadonlySet<ProjectileKind> = new Set<DanilosShot>(['stroke', 'swipe', 'drip', 'beam']);
/** Spiky shots spin; thrown things tumble, each at its own pace (neither under reduced motion). */
const SPIKE_SPIN = 6;
const TUMBLE = { speed: 3.2, own: 1.7 };

export interface FlightProjectiles {
  /** Every projectile's mesh: add it to the playfield. */
  root: Group;
  /** Draw everything that flies, as `flight` has it: Danilo's shots and the enemies'. */
  show(flight: Flight, clock: number): void;
}

/** `mesh` on a pivot, so it can be turned the way it flies. */
const pivoted = (mesh: () => Object3D) => () => new Group().add(mesh());

/**
 * Everything that flies (#279), drawn from the core's two lists: a pool of
 * meshes for each kind (as many as `plan.projectiles` lets fly), each piece
 * of a kind shown at its projectile. A new kind (#278's weapons) is a new
 * mesh in `MESHES`, nothing else.
 */
export function createFlightProjectiles(
  plan: FlightPlan,
  toon: Toon,
  tilt: number,
  reducedMotion: boolean
): FlightProjectiles {
  const MESHES: Record<ProjectileKind, () => Object3D> = {
    stroke: pivoted(shotMesh),
    swipe: pivoted(mopSwipe),
    drip: pivoted(coffeeDrip),
    beam: pivoted(lanceBeam),
    soft: () => boltMesh(tilt),
    spiky: spikeMesh,
    crate: () => thrownCrate(toon, plan.projectiles.crate.radius),
    spanner: () => thrownSpanner(toon, plan.projectiles.spanner.radius)
  };
  const kinds = Object.keys(MESHES) as ProjectileKind[];
  const root = new Group();
  const pools = Object.fromEntries(
    kinds.map((kind) => [kind, Array.from({ length: plan.projectiles[kind].most }, MESHES[kind])])
  ) as Record<ProjectileKind, Object3D[]>;
  for (const kind of kinds) root.add(...pools[kind]);
  const used = Object.fromEntries(kinds.map((kind) => [kind, 0])) as Record<ProjectileKind, number>;

  /** The lance's damage at its first level: a beam that lands harder draws wider, up to three times. */
  const beamBase = plan.weapons.lance.levels[0].damage;
  /** Turn `mesh` as `p` flies: Danilo's the way they go (a held beam wider, the harder it lands), a star spins, a thrown thing tumbles. */
  const turn = (mesh: Object3D, p: Projectile, k: number, clock: number) => {
    if (DANILOS.has(p.kind)) {
      mesh.rotation.y = Math.atan2(-p.vx, p.vy);
      mesh.scale.x = p.kind === 'beam' ? Math.min(3, (p.damage ?? beamBase) / beamBase) : 1;
      return;
    }
    if (reducedMotion) return;
    if (p.kind === 'spiky') mesh.rotation.set(clock * SPIKE_SPIN, clock * SPIKE_SPIN * 0.7, 0);
    else if (p.kind === 'crate' || p.kind === 'spanner') {
      const spin = p.age * TUMBLE.speed * (1 + (k % 3) * 0.2);
      mesh.rotation.set(spin, spin * TUMBLE.own * 0.5, k);
    }
  };
  const place = (list: readonly Projectile[], clock: number) => {
    for (const p of list) {
      const k = used[p.kind]++;
      const mesh = pools[p.kind][k];
      if (!mesh) continue;
      mesh.visible = true;
      mesh.position.set(p.x, HEIGHT[p.kind], -p.y);
      turn(mesh, p, k, clock);
    }
  };
  return {
    root,
    show(flight, clock) {
      for (const kind of kinds) used[kind] = 0;
      place(flight.shots, clock);
      place(flight.incoming, clock);
      for (const kind of kinds) pools[kind].forEach((mesh, i) => (mesh.visible = i < used[kind]));
    }
  };
}
