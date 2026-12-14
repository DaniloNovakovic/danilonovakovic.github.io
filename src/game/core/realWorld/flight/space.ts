import type { ChunksPlan, FlightPlan, HazardPlan, SpacePlan, Vec } from './flightPlan';
import { meets, type Projectile } from './projectiles';
import { stagePlanOf, waveOf } from './stages';

/**
 * Space as a place (#275): each stage's backdrop and hazard, from its plan
 * (`StagePlan.space`). The backdrop (landmarks, Earth's size) is only drawn;
 * the hazards are rules. Two of them, at most one a stage:
 *
 * - **Wreck chunks** (the wreck field): they drift slowly down the field on
 *   the stage's clock, round and round. They can't be destroyed; they block
 *   shots both ways (Danilo's and the enemies'), and touching one is a hit.
 * - **A light nebula** (the mothership's escorts): Danilo sees clearly only so
 *   far up the field, past that the view dims a little (never hidden: `sightOf`);
 *   the searchlights' cones see less far too (in `waveIn`, `stages.ts`).
 *
 * Wired into `stepFlight` by one call (`stepHazard`).
 */

/** Stage `stage`'s space: its landmarks, Earth's size, its hazard. */
export const spaceOf = (plan: FlightPlan, wave: number): SpacePlan => stagePlanOf(plan, wave).space;

/** Wave `wave`'s hazard (its stage's), if it has one: none in a fight of its own (#243, the mothership parts the nebula). */
export const hazardOf = (plan: FlightPlan, wave: number): HazardPlan | null =>
  waveOf(plan, wave).fight ? null : spaceOf(plan, wave).hazard;

/** The wreck chunks of wave `wave`'s stage; null if it has none. */
export function chunksOf(plan: FlightPlan, wave: number): ChunksPlan | null {
  const hazard = hazardOf(plan, wave);
  return hazard?.kind === 'chunks' ? hazard : null;
}

/** One time round, in metres: from `enter` past the far end to `enter` past Danilo's. */
const loopOf = ({ field }: Pick<FlightPlan, 'field'>, { enter }: ChunksPlan) => field.depth + 2 * enter;

/**
 * Where chunk `i` is, `stageT` seconds into the stage: null before it has
 * come on. It comes on past the far end and drifts down the field,
 * wandering side to side, and round again.
 */
export function chunkAt(plan: Pick<FlightPlan, 'field'>, chunks: ChunksPlan, i: number, stageT: number): Vec | null {
  const chunk = chunks.chunks[i];
  if (!chunk) return null;
  const along = (stageT - chunk.delay) * chunks.speed;
  if (along < 0) return null;
  const loop = loopOf(plan, chunks);
  const round = along % loop;
  return {
    x: chunk.x + chunk.wander * Math.sin((2 * Math.PI * round) / loop),
    y: plan.field.depth + chunks.enter - round
  };
}

/** A chunk as it's seen: which, where, how big. */
export interface ChunkSeen {
  i: number;
  at: Vec;
  radius: number;
}

/** What a stage's clock needs of the flight: which wave, and how far into its stage. */
export interface StageClock {
  wave: number;
  stageT: number;
}

/** The chunks on the field now (none outside the wreck field). */
export function chunksSeen(plan: FlightPlan, { wave, stageT }: StageClock): ChunkSeen[] {
  const chunks = chunksOf(plan, wave);
  if (!chunks) return [];
  return chunks.chunks.flatMap(({ radius }, i) => {
    const at = chunkAt(plan, chunks, i, stageT);
    return at ? [{ i, at, radius }] : [];
  });
}

/**
 * How far Danilo sees in a nebula (#275): clearly up to `clear` metres up
 * the field, then dimming to `dim` at the far end. Null outside one: he sees it all.
 */
export function sightOf(plan: FlightPlan, wave: number): { clear: number; dim: number } | null {
  const hazard = hazardOf(plan, wave);
  return hazard?.kind === 'nebula' ? { clear: hazard.clear, dim: hazard.dim } : null;
}

/** How dimmed `y` up the field is in a nebula: 0 where he sees clearly, up to its `dim` at the far end. */
export function dimAt(plan: FlightPlan, wave: number, y: number): number {
  const sight = sightOf(plan, wave);
  if (!sight) return 0;
  const past = (y - sight.clear) / (plan.field.depth - sight.clear);
  return sight.dim * Math.min(1, Math.max(0, past));
}

export type HazardEvent =
  /** A shot ran into a wreck chunk and is gone: Danilo's (`danilo`) or an enemy's. */
  | { type: 'blocked'; at: Vec; by: 'danilo' | 'enemy' }
  /** Danilo ran into a wreck chunk, `at` it, and it was a hit (none while he's in a hit's grace). */
  | { type: 'bumped'; at: Vec };

/** What a frame of the flight lends the hazard: the stage's clock, Danilo, both sides' shots, and where events go. */
export interface HazardFrame extends StageClock {
  dt: number;
  ship: Vec;
  shots: readonly Projectile[];
  incoming: readonly Projectile[];
  events: { push(event: HazardEvent): unknown };
}

/**
 * One frame of the stage's hazard: a shot that reaches a wreck chunk on its
 * way this frame is stopped there (either side's); where Danilo
 * touches one is `touched` (the flight makes it a hit, and says `bumped`). A nebula changes no rule here.
 */
export function stepHazard(
  plan: FlightPlan,
  { dt, ship, shots, incoming, events, ...clock }: HazardFrame
): { shots: Projectile[]; incoming: Projectile[]; touched: Vec | null } {
  const seen = chunksSeen(plan, clock);
  if (!seen.length) return { shots: [...shots], incoming: [...incoming], touched: null };
  const stopped = (by: 'danilo' | 'enemy') => (p: Projectile) => {
    const reach = plan.projectiles[p.kind].radius;
    const chunk = seen.find(({ at, radius }) => meets(p, at, radius + reach, dt));
    if (!chunk) return true;
    events.push({ type: 'blocked', at: { x: p.x, y: p.y }, by });
    return false;
  };
  const touching = seen.find(({ at, radius }) => Math.hypot(at.x - ship.x, at.y - ship.y) < radius + plan.ship.radius);
  return {
    shots: shots.filter(stopped('danilo')),
    incoming: incoming.filter(stopped('enemy')),
    touched: touching ? { ...touching.at } : null
  };
}
