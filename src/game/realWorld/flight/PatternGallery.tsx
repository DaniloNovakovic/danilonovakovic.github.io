import {
  diverAt,
  FLIGHT_HOME,
  flyProjectiles,
  lanesThrough,
  paceOf,
  slotAt,
  volleyShots,
  type FlightPlan as Plan,
  type PatternName,
  type Projectile,
  type Shooter,
  type Vec,
  type Volley
} from '@/game/core/realWorld/flight';
import { TELEGRAPH_STYLE } from './flightMeshes';
import { HARD_CSS, ShotMark, SOFT_CSS, WindUpMarks } from './shotMarks';

/**
 * The enemies' bullet patterns side by side (#279), drawn flat from the
 * core's own numbers: each pattern fired once from where its shooter fires
 * it, at Danilo where he's parked. Each card shows the wind-up (the ring and
 * its marks, and a wall's row with its gap), every shot's path, where they
 * are `seconds` after the wind-up, and along Danilo's row the lanes the
 * gap-checker (`lanesThrough`) finds no shot crosses: always at least one.
 * Dev only: rendered by its Storybook story, never by the game.
 */

const INK = '#1a1a1a';
const PAPER = '#fbfbf9';
const LANE = '#3f9b54';
const SCALE = 15;
const DT = 1 / 30;

const PATTERN_NAMES = Object.keys(FLIGHT_HOME.fire.patterns) as PatternName[];

/** Who fires `pattern`, and from how far up the field (the first of the roster that does). */
function shooterOf(plan: Plan, pattern: PatternName): { shooter: Shooter; y: number } {
  const { sweep, formation, searchlight } = plan;
  if (sweep.attack.patterns.includes(pattern)) return { shooter: 'drone', y: sweep.rows[1] };
  if (formation.attack.patterns.includes(pattern)) return { shooter: 'saucer', y: slotAt(formation, 0, 60).y };
  if (searchlight.attack.patterns.includes(pattern)) return { shooter: 'searchlight', y: searchlight.y };
  const fires = formation.dive.fireAt + plan.fire.patterns[pattern].telegraph;
  return { shooter: 'diver', y: diverAt(formation, { saucer: 0, from: 0, x: 0 }, fires).y };
}

/** Every shot of `volley`, flown: where each was every `DT`, and where it is `seconds` after the wind-up. */
function flown(plan: Plan, volley: Volley, seconds: number) {
  const due = volleyShots(plan, volley);
  const now: Projectile[] = [];
  // Each shot flown on its own, from when it's fired until it's gone.
  const paths = due.map(({ at, shot }) => {
    const path: Vec[] = [];
    let flying: Projectile[] = [shot];
    for (let t = at; t < 12 && flying.length; t += DT) {
      if (Math.abs(t - seconds) < DT / 2) now.push(flying[0]);
      path.push({ x: flying[0].x, y: flying[0].y });
      flying = flyProjectiles(plan, flying, volley.ship, DT);
    }
    return path;
  });
  return { paths, now, due };
}

interface CardProps {
  plan: Plan;
  pattern: PatternName;
  shipX: number;
  seconds: number;
  speed: number;
  volleyKey: number;
}

/** One pattern's card: the field, the shooter winding up, every path, the shots `seconds` in, and the lanes left open. */
function PatternCard({ plan, pattern, shipX, seconds, speed, volleyKey }: CardProps) {
  const { field, ship: rules } = plan;
  const { shooter, y } = shooterOf(plan, pattern);
  const from = { x: 0, y };
  const ship = { x: shipX, y: rules.start.y };
  const volley: Volley = { pattern, from, ship, key: volleyKey, speed };
  const { paths, now, due } = flown(plan, volley, seconds);
  const lanes = lanesThrough(plan, volley);
  const widest = Math.max(0, ...lanes.map(({ x0, x1 }) => x1 - x0));
  const sx = (x: number) => (x + field.width / 2) * SCALE;
  const sy = (yy: number) => (field.depth - yy) * SCALE;
  const definition = plan.fire.patterns[pattern];
  const hard = due.some(({ shot }) => !plan.projectiles[shot.kind].stuns);
  const colour = hard ? HARD_CSS : SOFT_CSS;
  const wall = due.filter(({ line, at }) => line && at === Math.min(...due.filter((d) => d.line).map((d) => d.at)));
  return (
    <figure style={{ margin: 0 }}>
      <svg
        width={field.width * SCALE}
        height={field.depth * SCALE}
        role="img"
        aria-label={`${pattern}, fired by a ${shooter}`}
        style={{ background: PAPER, border: `2px solid ${INK}`, display: 'block' }}
      >
        <rect
          x={sx(rules.band.x0)}
          y={sy(rules.band.y1)}
          width={(rules.band.x1 - rules.band.x0) * SCALE}
          height={(rules.band.y1 - rules.band.y0) * SCALE}
          fill="#eef1f8"
        />
        {lanes.map(({ x0, x1 }, i) => (
          <rect
            key={i}
            x={sx(x0)}
            y={sy(ship.y) - 3}
            width={(x1 - x0) * SCALE}
            height={6}
            fill={LANE}
            fillOpacity={x1 - x0 >= plan.fire.lane ? 0.9 : 0.3}
          />
        ))}
        {paths.map((path, i) => (
          <polyline
            key={i}
            points={path.map((p) => `${sx(p.x)},${sy(p.y)}`).join(' ')}
            fill="none"
            stroke={colour}
            strokeOpacity={0.35}
          />
        ))}
        <circle
          cx={sx(from.x)}
          cy={sy(from.y)}
          r={TELEGRAPH_STYLE.reach * SCALE}
          fill="none"
          stroke={INK}
          strokeDasharray="4 3"
        />
        <WindUpMarks
          cx={sx(from.x)}
          cy={sy(from.y)}
          reach={TELEGRAPH_STYLE.reach * SCALE}
          filled={TELEGRAPH_STYLE.marks}
          hard={hard}
        />
        <circle cx={sx(from.x)} cy={sy(from.y)} r={0.7 * SCALE} fill="#8a93b8" stroke={INK} />
        {wall.map(({ shot }, i) => (
          <circle key={i} cx={sx(shot.x)} cy={sy(shot.y)} r={3} fill={colour} fillOpacity={0.5} />
        ))}
        {now.map((p, i) => (
          <ShotMark key={i} p={p} r={plan.projectiles[p.kind].radius * SCALE} sx={sx} sy={sy} />
        ))}
        <polygon
          points={[
            [ship.x, ship.y + 0.9],
            [ship.x - 0.8, ship.y - 0.5],
            [ship.x + 0.8, ship.y - 0.5]
          ]
            .map(([x, yy]) => `${sx(x)},${sy(yy)}`)
            .join(' ')}
          fill="#5468a8"
          stroke={INK}
        />
      </svg>
      <figcaption style={{ marginTop: 4, fontSize: 11, maxWidth: field.width * SCALE }}>
        <strong>{pattern}</strong> · {shooter} · wind-up {definition.telegraph} s · {due.length} shots (
        {[...new Set(due.map(({ shot }) => shot.kind))].join(', ')}) · widest lane {widest.toFixed(1)} m
      </figcaption>
    </figure>
  );
}

export interface PatternGalleryProps {
  /** Which wave's pace (0, 1 or 2): how fast the shots fly. */
  wave?: number;
  /** The gentler fire. */
  gentle?: boolean;
  /** Where Danilo's parked, across the field. */
  shipX: number;
  /** How far after the wind-up the shots are drawn. */
  seconds: number;
  /** Which volley (its seeded key): a wall's gap and a thrown thing's kind change with it. */
  volleyKey?: number;
  /** Only these patterns; all of them when left out. */
  only?: readonly PatternName[];
}

export function PatternGallery({ wave = 0, gentle = false, shipX, seconds, volleyKey = 1, only }: PatternGalleryProps) {
  const plan = FLIGHT_HOME;
  const { speed, density } = paceOf(plan, wave, gentle);
  const names = only?.length ? only : PATTERN_NAMES;
  return (
    <div style={{ margin: 16, fontFamily: 'ui-monospace, monospace', color: INK }}>
      <p style={{ fontSize: 12, margin: '0 0 8px' }}>
        Wave {wave + 1}
        {gentle ? ', gentle' : ''}: shots ×{speed.toFixed(2)} as fast, volleys ×{density.toFixed(2)} as often · green:
        lanes no shot of the volley crosses (solid: wide enough to count, {plan.fire.lane} m)
      </p>
      <div style={{ display: 'flex', flexWrap: 'wrap', gap: 16 }}>
        {names.map((pattern) => (
          <PatternCard
            key={pattern}
            plan={plan}
            pattern={pattern}
            shipX={shipX}
            seconds={seconds}
            speed={speed}
            volleyKey={volleyKey}
          />
        ))}
      </div>
    </div>
  );
}
