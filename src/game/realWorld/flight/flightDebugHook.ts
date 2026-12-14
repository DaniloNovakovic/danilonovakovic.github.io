import {
  beamsSeen,
  cycleAt,
  emitterAt,
  isDark,
  mothershipAt,
  beamSeenAt,
  bossSeenAt,
  chunksSeen,
  bubbleSeenAt,
  earthSizeAt,
  endingAt,
  firstWave,
  runOf,
  storyStopOf,
  startFlight,
  buddySeenAt,
  coneSeenAt,
  droneSeenAt,
  hurtLevel,
  launchAt,
  podSeenAt,
  POWER_UP_KINDS,
  powerUpSeenAt,
  saucerSeenAt,
  searchlightSeenAt,
  stagePlanOf,
  waveOf,
  windUpsSeen,
  type BeamPhase,
  type BossName,
  type EnemyShot,
  type Flight,
  type FlightPhase,
  type FlightPlan,
  type FlightStoryStop,
  type PatternName,
  type PowerUpKind,
  type WeaponName,
  type Shooter,
  type StageName,
  type StageStats,
  type WaveName
} from '@/game/core/realWorld/flight';
import { stepInFrames } from '../frameLoop';

/**
 * Dev-only window hook for agents and Playwright in the flight home (OB5,
 * #239, #240, #241, #242), like `__realWorldDebug` on the ship: read the field, and freeze or
 * step the game clock. Installed by bootFlightHome behind
 * `import.meta.env.DEV`; never shipped.
 *
 *   await page.evaluate(() => window.__flightDebug?.step(1))
 */
export const FLIGHT_DEBUG_GLOBAL = '__flightDebug';

/** What the hook reads from, and drives, in the booted flight. */
export interface FlightDebugTarget {
  plan: FlightPlan;
  flight(): Flight;
  /** Behind the pause card. */
  paused(): boolean;
  /** The view's roll from a fresh hit, in radians: always 0 under reduced motion. */
  roll(): number;
  /** How far round to side-on the camera is (#243): 0 tilted top-down, 1 side-on. */
  side(): number;
  /** Stop (or restart) the frame loop's game clock; the view keeps rendering. */
  setFrozen(frozen: boolean): void;
  /** Run one frame of the flight, `dt` seconds long, with whatever's held and dragged. */
  advance(dt: number): void;
  /** Put `flight` in place of the one flying, and draw it. */
  stage(flight: Flight): void;
}

export interface FlightDebugState {
  /** `flying`, `downed` (behind the Try again card), `results` (a stage's card, #280) or `cleared` (past the last wave: the ending, then the story stop). */
  phase: FlightPhase;
  /**
   * The dive home (#317), past the last wave: seconds into it, how far Earth
   * has come on to fill the view, the dive has gone and the warm white has
   * faded in (each 0..1, on the ending's clock), and the story stop once reached (null before).
   */
  ending: { t: number; approach: number; dive: number; white: number; storyStop: FlightStoryStop | null };
  /** Earth on the way (#317): how far home (in waves, never back) and its size, 0 (not in view yet) to 1. */
  earth: { homeward: number; size: number };
  /** Which kind of wave is being flown: `droneSweep`, `formation`, `searchlight`, `carrier`, `core` or `mothership`. */
  wave: WaveName;
  /** Which stage (#280), 0 the first, and its name. */
  stage: number;
  stageName: StageName;
  /** The stage so far, for its results card: knock-outs, hits taken, weapons found. */
  stats: StageStats;
  /** The wave's big ship (#280): which, where, hits of its toughness, when it was knocked out, and its launched drones. Null outside its wave. */
  boss: {
    name: BossName;
    x: number;
    y: number;
    hits: number;
    toughness: number;
    out: number | null;
    launched: Array<{ x: number; y: number }>;
  } | null;
  /**
   * The mothership (#243): where it is; each emitter (where, hits of its
   * toughness, dark or lit) and how many are lit; where its beams are in their
   * cycle (`coming`, `warn`, `beams`, `rest`) and each beam (whose, and on or only
   * showing); its small wave's ships; how many pods it has scooped in; when
   * every emitter went dark and it turned away (null until then). Null outside its fight.
   */
  mothership: {
    x: number;
    y: number;
    emitters: Array<{ x: number; y: number; hits: number; toughness: number; dark: boolean }>;
    lit: number;
    phase: BeamPhase;
    beams: Array<{ emitter: number; from: { x: number; y: number }; to: { x: number; y: number }; on: boolean }>;
    launched: Array<{ x: number; y: number }>;
    podsScooped: number;
    out: number | null;
  } | null;
  /** The camera (#243): how far round to side-on it is, 0 tilted top-down to 1 side-on (it cuts under reduced motion). */
  side: number;
  /** Seconds into the wave. */
  t: number;
  /** Danilo's ship, in field metres: `x` across (0 the middle), `y` up the field from his end. */
  ship: { x: number; y: number };
  /** His hit meter: hits taken (fractional while refilling), `level` 0..1 as the haze shows it, seconds since the last (null: never hit). */
  hurt: { hits: number; level: number; sinceHit: number | null };
  /** Each drone of the sweep, in order: where it is (null before it's come on), and when it was popped (null while it flies). Empty outside the sweep. */
  drones: Array<{ x: number; y: number; popped: number | null } | null>;
  /** Drones still flying. */
  dronesLeft: number;
  /**
   * Each saucer of the formation, in order (front row first, left to right):
   * where it is, hits taken, whether it's the one diving, and when it was
   * knocked out (null while it flies). Empty outside the formation.
   */
  saucers: Array<{ x: number; y: number; hits: number; diving: boolean; out: number | null }>;
  /** Saucers still flying. */
  saucersLeft: number;
  /**
   * Each searchlight saucer, in order (left to right): where it is, hits
   * taken, when it was knocked out (null while it flies), its "?" meter
   * (0..1), which way its cone looks (radians off straight down the field,
   * toward +x; null once out), and whether its tractor beam is on.
   * Empty outside the searchlight wave.
   */
  searchlights: Array<{
    x: number;
    y: number;
    hits: number;
    out: number | null;
    alert: number;
    look: number | null;
    beaming: boolean;
  }>;
  /** Searchlight saucers still flying. */
  searchlightsLeft: number;
  /** Knocked-out pilots drifting off in their bubbles. */
  bubbles: Array<{ x: number; y: number }>;
  /** The wreck chunks on the field (#275, stage 2): where each is, and how big. Empty elsewhere. */
  chunks: Array<{ x: number; y: number; radius: number }>;
  /** Seconds into the stage (#275): its landmarks and chunks move on this clock. */
  stageT: number;
  /** The fled crew's pods, in order: where each is drifting by (null when it isn't on the field: always, unless the crew fled). */
  pods: Array<{ x: number; y: number } | null>;
  /** The blaster's heat, 0..1, and seconds left of an overheat's lockout (0: it fires) (#276). */
  heat: { level: number; locked: number };
  /** Points for what's been knocked out (#277). */
  score: number;
  /**
   * Danilo's weapons (#278): the one in his hands, each one's level (0: not
   * his yet), and the weapon drops drifting down (which, and where).
   */
  weapons: {
    held: WeaponName;
    levels: Record<WeaponName, number>;
    drops: Array<{ weapon: WeaponName; x: number; y: number }>;
  };
  /**
   * Danilo's shots in the air; the soft shots, which they stun out of the
   * air; the spiky ones, which they can't; and things thrown (crates and
   * spanners), which they can't either (#279).
   */
  shots: number;
  bolts: Array<{ x: number; y: number }>;
  spikes: Array<{ x: number; y: number }>;
  thrown: Array<{ kind: EnemyShot; x: number; y: number }>;
  /**
   * Each shooter winding up a pattern (#279): who (`drone`, `saucer`,
   * `diver`, `searchlight`) and which, the pattern, how far (0..1), whether
   * it's hard (anything the blaster can't stop), and a wall's row, if it's one.
   */
  windUps: Array<{
    shooter: Shooter;
    index: number;
    pattern: PatternName;
    progress: number;
    hard: boolean;
    wall: number;
  }>;
  /** The gentler fire is on (#279). */
  gentle: boolean;
  /**
   * Power-ups (#242): the drops drifting down (what each is, and where), the
   * seconds left of each one Danilo has on (0: off), and where the drone
   * buddy is (null while it isn't with him).
   */
  powerUps: {
    drops: Array<{ kind: PowerUpKind; x: number; y: number }>;
    on: Record<PowerUpKind, number>;
    buddy: { x: number; y: number } | null;
  };
  /** What the ship handed over at the pilot seat. */
  outcome: { stuns: number; crewFled: boolean };
  /** The view's roll from a fresh hit, in radians: always 0 under reduced motion (no shake). */
  roll: number;
  /** Behind the pause card. */
  paused: boolean;
}

export interface FlightDebugHook {
  state(): FlightDebugState;
  /** Freeze the game clock: nothing moves until `step()`. No pause card. */
  pause(): void;
  resume(): void;
  /** Run the flight `seconds` on right now, in 1/60 s frames, paused or not; returns `state()`. */
  step(seconds: number): FlightDebugState;
  /**
   * Let go one of each of `kinds` (all four, unless told) across the far end,
   * `gap` metres apart, in place of any drifting down, to see them side by
   * side; `[]` clears them away. Returns `state()`.
   */
  letGo(gap?: number, kinds?: readonly PowerUpKind[]): FlightDebugState;
  /**
   * Skip to the run's first wave of `kind` (the mothership's fight, say,
   * #243), from its start, with the score and weapons he has now. Returns `state()`.
   */
  skipTo(kind: WaveName): FlightDebugState;
  /**
   * Skip to the run's end (#244): the mothership's fight with every emitter
   * dark and it turned away, so the next frame begins the ending. Returns `state()`.
   */
  skipToEnd(): FlightDebugState;
}

/** The mothership as the hook reads it (#243); null outside its fight. */
function mothershipState(plan: FlightPlan, flight: Flight): FlightDebugState['mothership'] {
  const { mothership, t } = flight;
  if (!mothership) return null;
  const point = ({ x, y }: { x: number; y: number }) => ({ x, y });
  const { toughness } = plan.mothership.emitter;
  const emitters = mothership.emitters.map((hits, i) => ({
    ...point(emitterAt(plan, i, mothership.out?.t ?? t)),
    hits,
    toughness,
    dark: isDark(plan, mothership, i)
  }));
  return {
    ...point(mothership.out?.at ?? mothershipAt(plan, t)),
    emitters,
    lit: emitters.filter(({ dark }) => !dark).length,
    phase: cycleAt(plan, t).phase,
    beams: beamsSeen(plan, flight).map(({ emitter, from, to, on }) => ({
      emitter,
      from: point(from),
      to: point(to),
      on
    })),
    launched: mothership.launched.map((launch) => point(launchAt(plan, plan.mothership, launch, t) ?? launch.from)),
    podsScooped: mothership.pods.length,
    out: mothership.out?.t ?? null
  };
}

export function createFlightDebugHook(target: FlightDebugTarget): FlightDebugHook {
  const hook: FlightDebugHook = {
    pause: () => target.setFrozen(true),
    resume: () => target.setFrozen(false),
    step(seconds) {
      stepInFrames(seconds, target.advance);
      return hook.state();
    },
    letGo(gap = 3.5, kinds = POWER_UP_KINDS) {
      const flight = target.flight();
      const y = target.plan.field.depth - 4;
      const middle = (kinds.length - 1) / 2;
      const drops = kinds.map((kind, i) => ({ kind, from: { x: (i - middle) * gap, y }, age: 0 }));
      target.stage({ ...flight, powerUps: { ...flight.powerUps, drops } });
      return hook.state();
    },
    skipTo(kind) {
      const { plan } = target;
      const { outcome, score, gentle, arsenal, homeward } = target.flight();
      const wave = Math.max(0, firstWave(plan, kind));
      // Earth as near as he'd be there (#317), or nearer.
      target.stage({ ...startFlight(outcome, plan, wave, score, gentle, arsenal), homeward: Math.max(homeward, wave) });
      return hook.state();
    },
    skipToEnd() {
      const { plan } = target;
      const { outcome, score, gentle, arsenal } = target.flight();
      const fight = startFlight(outcome, plan, runOf(plan).length - 1, score, gentle, arsenal);
      const lit = fight.mothership!;
      const gone = { t: -plan.mothership.leaves, at: mothershipAt(plan, 0) };
      target.stage({
        ...fight,
        // The whole way home flown (#317): Earth at its full size.
        homeward: runOf(plan).length,
        mothership: { ...lit, emitters: lit.emitters.map(() => plan.mothership.emitter.toughness), out: gone }
      });
      return hook.state();
    },
    state() {
      const flight = target.flight();
      const { plan } = target;
      const { hurt, outcome } = flight;
      const point = ({ x, y }: { x: number; y: number }) => ({ x, y });
      return {
        phase: flight.phase,
        ending: {
          t: flight.homeT,
          ...(flight.phase === 'cleared' ? endingAt(plan, flight.homeT) : { approach: 0, dive: 0, white: 0 }),
          storyStop: storyStopOf(plan, flight)
        },
        earth: { homeward: flight.homeward, size: earthSizeAt(plan, flight.homeward) },
        wave: waveOf(plan, flight.wave).kind,
        stage: waveOf(plan, flight.wave).stage,
        stageName: stagePlanOf(plan, flight.wave).name,
        stats: { ...flight.stats },
        boss: flight.boss && {
          name: flight.boss.name,
          ...point(bossSeenAt(plan, flight)!),
          hits: flight.boss.hits,
          toughness: plan.bosses[flight.boss.name].toughness,
          out: flight.boss.out?.t ?? null,
          launched: flight.boss.launched.map((launch) =>
            point(launchAt(plan, plan.bosses[flight.boss!.name], launch, flight.t) ?? launch.from)
          )
        },
        mothership: mothershipState(plan, flight),
        side: target.side(),
        t: flight.t,
        ship: { ...flight.ship },
        hurt: {
          hits: hurt.hits,
          level: hurtLevel(hurt),
          sinceHit: Number.isFinite(hurt.sinceHit) ? hurt.sinceHit : null
        },
        drones: flight.drones.map((popped, i) => {
          const at = droneSeenAt(plan, flight, i);
          return at && { ...point(at), popped };
        }),
        dronesLeft: flight.drones.filter((popped) => popped === null).length,
        saucers: flight.saucers.map(({ hits, out }, s) => ({
          ...point(saucerSeenAt(plan, flight, s)),
          hits,
          diving: flight.dive?.saucer === s,
          out: out?.t ?? null
        })),
        saucersLeft: flight.saucers.filter(({ out }) => out === null).length,
        searchlights: flight.searchlights.map(({ hits, out, alert }, i) => ({
          ...point(searchlightSeenAt(plan, flight, i)),
          hits,
          out: out?.t ?? null,
          alert,
          look: coneSeenAt(plan, flight, i)?.look ?? null,
          beaming: beamSeenAt(plan, flight, i) !== null
        })),
        searchlightsLeft: flight.searchlights.filter(({ out }) => out === null).length,
        bubbles: flight.bubbles.map((bubble) => point(bubbleSeenAt(plan, flight, bubble))),
        chunks: chunksSeen(plan, flight).map(({ at, radius }) => ({ ...point(at), radius })),
        stageT: flight.stageT,
        pods: Array.from({ length: plan.pods.count }, (_, i) => {
          const at = podSeenAt(plan, flight, i);
          return at && point(at);
        }),
        heat: { level: flight.heat, locked: flight.locked },
        score: flight.score,
        weapons: {
          held: flight.arsenal.held,
          levels: { ...flight.arsenal.levels },
          drops: flight.arsenal.drops.map((drop) => ({ weapon: drop.weapon, ...point(powerUpSeenAt(plan, drop)) }))
        },
        shots: flight.shots.length,
        bolts: flight.incoming.filter(({ kind }) => kind === 'soft').map(point),
        spikes: flight.incoming.filter(({ kind }) => kind === 'spiky').map(point),
        thrown: flight.incoming.flatMap(({ kind, x, y }) =>
          kind === 'crate' || kind === 'spanner' ? [{ kind, x, y }] : []
        ),
        windUps: windUpsSeen(plan, flight, flight.ship).map(({ shooter, index, pattern, progress, hard, wall }) => ({
          shooter,
          index,
          pattern,
          progress,
          hard,
          wall: wall.length
        })),
        gentle: flight.gentle,
        powerUps: {
          drops: flight.powerUps.drops.map((drop) => ({ kind: drop.kind, ...point(powerUpSeenAt(plan, drop)) })),
          on: { ...flight.powerUps.left },
          buddy: buddySeenAt(plan, flight)
        },
        outcome: { stuns: outcome.stuns, crewFled: outcome.crewFled },
        roll: target.roll(),
        paused: target.paused()
      };
    }
  };
  return hook;
}

/** Installs the hook on `target` and returns the uninstall function, which also lets the clock run again. */
export function installFlightDebugHook(target: Record<string, unknown>, flight: FlightDebugTarget): () => void {
  const hook = createFlightDebugHook(flight);
  target[FLIGHT_DEBUG_GLOBAL] = hook;
  return () => {
    hook.resume();
    if (target[FLIGHT_DEBUG_GLOBAL] === hook) delete target[FLIGHT_DEBUG_GLOBAL];
  };
}
