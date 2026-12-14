import type { FlightPlan, HazardPlan, SearchlightPlan, StagePlan, WavePlan } from './flightPlan';
import { startArsenal, type Arsenal } from './weapons';

/**
 * The run's stages (#280), as data: `plan.stages`, each its waves in order.
 * The flight counts its waves straight through the run (`Flight.wave`); this
 * says which stage a wave is in, where each stage starts, and what a wave's
 * own tuning makes of the plan. A new stage is new data in `plan.stages`,
 * not a new branch anywhere.
 */

/** A wave of the run: its kind and tuning, which stage it's in, and whether it's the stage's first or last (its set-piece). */
export interface RunWave extends WavePlan {
  stage: number;
  first: boolean;
  last: boolean;
}

const RUNS = new WeakMap<FlightPlan, readonly RunWave[]>();

/** Every wave of the run, in order, stage after stage. */
export function runOf(plan: FlightPlan): readonly RunWave[] {
  let run = RUNS.get(plan);
  if (!run) {
    run = plan.stages.flatMap(({ waves }, stage) =>
      waves.map((wave, i) => ({ ...wave, stage, first: i === 0, last: i === waves.length - 1 }))
    );
    RUNS.set(plan, run);
  }
  return run;
}

/** Wave `wave` of the run (the last, past the end). */
export function waveOf(plan: FlightPlan, wave: number): RunWave {
  const run = runOf(plan);
  return run[Math.max(0, Math.min(wave, run.length - 1))];
}

/** The stage wave `wave` is in, and its plan. */
export const stageOf = (plan: FlightPlan, wave: number) => waveOf(plan, wave).stage;
export const stagePlanOf = (plan: FlightPlan, wave: number): StagePlan => plan.stages[stageOf(plan, wave)];

/** Where stage `stage` starts in the run: its first wave (a checkpoint). */
export const stageStart = (plan: FlightPlan, stage: number) => runOf(plan).findIndex((wave) => wave.stage === stage);

/** The run's first wave of `kind`; -1 if it has none. */
export const firstWave = (plan: FlightPlan, kind: WavePlan['kind']) =>
  runOf(plan).findIndex((wave) => wave.kind === kind);

const TUNED = new WeakMap<FlightPlan, Map<number, FlightPlan>>();

/** The searchlights as a stage's nebula (#275) has them: their cones see only so far. */
function inTheNebula(searchlight: SearchlightPlan, hazard: HazardPlan | null): SearchlightPlan {
  if (hazard?.kind !== 'nebula') return searchlight;
  return { ...searchlight, cone: { ...searchlight.cone, range: searchlight.cone.range * hazard.searchlights } };
}

/**
 * The plan as wave `wave` flies it: its enemies with the wave's tuning over
 * them, and its stage's nebula (#275) shortening the searchlights' sight (the
 * same object each time, for the same plan and wave). Everything that steps
 * or draws a wave reads its enemies from this.
 */
export function waveIn(plan: FlightPlan, wave: number): FlightPlan {
  const { tune, stage } = waveOf(plan, wave);
  const { hazard } = plan.stages[stage].space;
  if (!tune && hazard?.kind !== 'nebula') return plan;
  let byWave = TUNED.get(plan);
  if (!byWave) TUNED.set(plan, (byWave = new Map()));
  let tuned = byWave.get(wave);
  if (!tuned) {
    tuned = {
      ...plan,
      sweep: { ...plan.sweep, ...tune?.sweep },
      formation: { ...plan.formation, ...tune?.formation },
      searchlight: inTheNebula({ ...plan.searchlight, ...tune?.searchlight }, hazard)
    };
    byWave.set(wave, tuned);
  }
  return tuned;
}

/** The most of each enemy any wave of the run flies at once: what the view keeps ready to draw. */
export function mostOf(plan: FlightPlan) {
  const tuned = runOf(plan).map((_, wave) => waveIn(plan, wave));
  const launches = Object.values(plan.bosses).map(({ launch }) => launch?.most ?? 0);
  return {
    drones: Math.max(...tuned.map(({ sweep }) => sweep.count)),
    saucers: Math.max(...tuned.map(({ formation }) => formation.columns * formation.rows)),
    searchlights: Math.max(...tuned.map(({ searchlight }) => searchlight.count)),
    launches: Math.max(0, ...launches)
  };
}

/**
 * The weapons Danilo would have at the start of stage `stage` (a dev start
 * there): the stun blaster, and each earlier stage's weapon on offer, at level 1.
 */
export function armsAt(plan: FlightPlan, stage: number): Arsenal {
  const arsenal = startArsenal();
  const levels = { ...arsenal.levels };
  for (const { weapon } of plan.stages.slice(0, stage)) if (weapon) levels[weapon] = Math.max(1, levels[weapon]);
  return { ...arsenal, levels };
}

/** A stage's results (#280), for the card between stages: stats only, no score. */
export interface StageStats {
  /** Ships knocked out (a launched drone popped counts). */
  knockOuts: number;
  /** Hits taken. */
  hits: number;
  /** Weapon drops picked up: a new weapon, or a level up. */
  weaponsFound: number;
}

export const NO_STATS: StageStats = { knockOuts: 0, hits: 0, weaponsFound: 0 };

/** What counts toward a stage's results, by the event that says so. */
const COUNTS: Partial<Record<string, keyof StageStats>> = {
  popped: 'knockOuts',
  knockedOut: 'knockOuts',
  searchlightOut: 'knockOuts',
  bossOut: 'knockOuts',
  launchPopped: 'knockOuts',
  emitterDark: 'knockOuts',
  hit: 'hits',
  armed: 'weaponsFound'
};

/** `stats` with a frame's `events` counted in. */
export function tally(stats: StageStats, events: readonly { type: string }[]): StageStats {
  let next = stats;
  for (const { type } of events) {
    const key = COUNTS[type];
    if (key) next = { ...next, [key]: next[key] + 1 };
  }
  return next;
}
