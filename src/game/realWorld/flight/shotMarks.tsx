import type { ReactNode } from 'react';
import {
  windUpsSeen,
  type Flight,
  type EnemyShot,
  type FlightPlan,
  type Projectile,
  type ProjectileKind
} from '@/game/core/realWorld/flight';
import { TELEGRAPH_STYLE } from './flightMeshes';

/**
 * The enemies' shots and wind-ups drawn flat (#279), for the Storybook
 * plans (`FlightPlan`, `PatternGallery`): the game's shapes and spot inks,
 * in SVG. Dev only.
 */

const INK = '#1a1a1a';
/** The enemy shots' spot inks, as in the game: soft pink, and orange for anything the blaster can't stop. */
export const SOFT_CSS = '#ff2e88';
export const HARD_CSS = '#ff6a00';

/** A spiky shot's outline: an eight-pointed star. */
const star = (cx: number, cy: number, r: number) =>
  Array.from({ length: 16 }, (_, i) => {
    const reach = i % 2 ? r * 0.45 : r;
    const angle = (i / 16) * Math.PI * 2;
    return `${cx + Math.cos(angle) * reach},${cy + Math.sin(angle) * reach}`;
  }).join(' ');

/** Each kind's shape, about `r` across, at (`cx`, `cy`). Danilo's own shots aren't drawn here. */
const SHAPES: Record<EnemyShot, (cx: number, cy: number, r: number) => ReactNode> = {
  /** A pink blot in a pen ring: the blaster can shoot it down. */
  soft: (cx, cy, r) => (
    <>
      <circle cx={cx} cy={cy} r={r * 0.9} fill={SOFT_CSS} />
      <circle cx={cx} cy={cy} r={r * 1.35} fill="none" stroke={INK} strokeWidth={1.5} />
    </>
  ),
  /** A bare orange star. */
  spiky: (cx, cy, r) => <polygon points={star(cx, cy, r * 1.4)} fill={HARD_CSS} />,
  /** A hatched box strapped in orange. */
  crate: (cx, cy, r) => (
    <>
      <rect x={cx - r} y={cy - r} width={r * 2} height={r * 2} fill="#b4b4b4" stroke={INK} />
      <path d={`M ${cx - r} ${cy} h ${r * 2} M ${cx} ${cy - r} v ${r * 2}`} stroke={HARD_CSS} strokeWidth={3} />
    </>
  ),
  /** A bar with an orange tip. */
  spanner: (cx, cy, r) => (
    <>
      <line
        x1={cx - r}
        y1={cy + r * 0.6}
        x2={cx + r}
        y2={cy - r * 0.6}
        stroke={INK}
        strokeWidth={4}
        strokeLinecap="round"
      />
      <circle cx={cx + r} cy={cy - r * 0.6} r={r * 0.4} fill={HARD_CSS} />
    </>
  )
};

const isEnemyShot = (kind: ProjectileKind): kind is EnemyShot => kind in SHAPES;

interface Scale {
  sx(x: number): number;
  sy(y: number): number;
}

/** An enemy shot (#279), drawn the game's way, about `r` across, with a tail the way it's flying. */
export function ShotMark({ p, r, sx, sy }: { p: Projectile; r: number } & Scale) {
  const { x, y, vx, vy } = p;
  const colour = p.kind === 'soft' ? SOFT_CSS : HARD_CSS;
  const shape = isEnemyShot(p.kind) ? SHAPES[p.kind](sx(x), sy(y), r) : null;
  return (
    <g>
      <line x1={sx(x)} y1={sy(y)} x2={sx(x - vx * 0.3)} y2={sy(y - vy * 0.3)} stroke={colour} strokeOpacity={0.5} />
      {shape}
    </g>
  );
}

/** A wind-up's marks round (`cx`, `cy`), `reach` out: `filled` of them, pink dots for soft fire or orange points for hard. */
export function WindUpMarks({
  cx,
  cy,
  reach,
  filled,
  hard
}: {
  cx: number;
  cy: number;
  reach: number;
  filled: number;
  hard: boolean;
}) {
  return (
    <>
      {Array.from({ length: filled }, (_, k) => {
        const angle = -Math.PI / 2 + (k / TELEGRAPH_STYLE.marks) * Math.PI * 2;
        const mx = cx + Math.cos(angle) * reach;
        const my = cy + Math.sin(angle) * reach;
        return hard ? (
          <polygon key={k} points={star(mx, my, 5)} fill={HARD_CSS} />
        ) : (
          <circle key={k} cx={mx} cy={my} r={3} fill={SOFT_CSS} />
        );
      })}
    </>
  );
}

/**
 * Each shooter winding up (#279), as the game shows it: a ring closing in
 * round it, `progress` of its marks filled, and a wall's row where it will
 * fire, its gap open.
 */
export function WindUps({ plan, flight, sx, sy, scale }: { plan: FlightPlan; flight: Flight; scale: number } & Scale) {
  return (
    <>
      {windUpsSeen(plan, flight, flight.ship).map(({ at, progress, hard, wall }, i) => {
        const reach = TELEGRAPH_STYLE.reach * scale;
        return (
          <g key={i}>
            <circle
              cx={sx(at.x)}
              cy={sy(at.y)}
              r={reach * (2 - progress)}
              fill="none"
              stroke={INK}
              strokeDasharray="4 3"
            />
            <WindUpMarks
              cx={sx(at.x)}
              cy={sy(at.y)}
              reach={reach}
              filled={Math.ceil(progress * TELEGRAPH_STYLE.marks)}
              hard={hard}
            />
            {wall.map((spot, k) => (
              <circle
                key={`w${k}`}
                cx={sx(spot.x)}
                cy={sy(spot.y)}
                r={4}
                fill={hard ? HARD_CSS : SOFT_CSS}
                fillOpacity={0.5}
              />
            ))}
          </g>
        );
      })}
    </>
  );
}
