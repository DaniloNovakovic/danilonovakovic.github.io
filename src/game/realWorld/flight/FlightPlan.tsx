import { useMemo } from 'react';
import {
  droneAt,
  FLIGHT_HOME,
  hurtLevel,
  startFlight,
  stepFlight,
  sweepPath,
  type Flight,
  type FlightPlan as Plan
} from '@/game/core/realWorld/flight';

/**
 * Flight Home's field drawn flat (#239), like `RoomPlan`: the core's own
 * flight run to `seconds` with the ship parked at `shipX`, so a wave can be
 * judged without WebGL. Dev only: rendered by its Storybook story, never by
 * the game.
 */

const INK = '#1a1a1a';
const PAPER = '#fbfbf9';
const SCALE = 26;
const STEP = 1 / 60;

/** The core's flight, `seconds` in, the ship parked at `shipX` (the blaster still fires by itself). */
function flightAt(plan: Plan, seconds: number, shipX: number): Flight {
  let flight: Flight = { ...startFlight(undefined, plan), ship: { ...plan.ship.start, x: shipX } };
  const still = { keys: { x: 0, y: 0 }, drag: { x: 0, y: 0 } };
  for (let t = 0; t < seconds - 1e-9 && flight.phase === 'flying'; t += STEP)
    flight = stepFlight(plan, flight, still, STEP).flight;
  return flight;
}

export interface FlightPlanProps {
  /** How far into the wave. */
  seconds: number;
  /** Where the ship sits, across the field (metres from the middle). */
  shipX: number;
  /** The drones hold their fire: just the sweep's pattern. */
  quiet?: boolean;
}

export function FlightPlan({ seconds, shipX, quiet = false }: FlightPlanProps) {
  const plan = useMemo<Plan>(
    () => (quiet ? { ...FLIGHT_HOME, sweep: { ...FLIGHT_HOME.sweep, fireEvery: Infinity } } : FLIGHT_HOME),
    [quiet]
  );
  const flight = useMemo(() => flightAt(plan, seconds, shipX), [plan, seconds, shipX]);
  const { field, ship, sweep } = plan;
  const margin = sweep.reach - field.width / 2 + 1;
  const left = -field.width / 2 - margin;
  const width = field.width + margin * 2;
  // Up the field is up the page.
  const sx = (x: number) => (x - left) * SCALE;
  const sy = (y: number) => (field.depth + 1 - y) * SCALE;
  const path = sweepPath(sweep);
  const line = [...path, path[0]].map(({ x, y }) => `${sx(x)},${sy(y)}`).join(' ');
  const hurt = hurtLevel(flight.hurt);

  return (
    <figure style={{ margin: 16, fontFamily: 'ui-monospace, monospace', color: INK }}>
      <svg
        width={width * SCALE}
        height={(field.depth + 2) * SCALE}
        role="img"
        aria-label={`The drone sweep, ${seconds} s in`}
        style={{ background: PAPER, border: `2px solid ${INK}` }}
      >
        <rect
          x={sx(-field.width / 2)}
          y={sy(field.depth)}
          width={field.width * SCALE}
          height={field.depth * SCALE}
          fill="#eef1f8"
          stroke={INK}
        />
        <rect
          x={sx(ship.band.x0)}
          y={sy(ship.band.y1)}
          width={(ship.band.x1 - ship.band.x0) * SCALE}
          height={(ship.band.y1 - ship.band.y0) * SCALE}
          fill="#dfe9d8"
          stroke="#6b8f5a"
          strokeDasharray="4 3"
        />
        <polyline points={line} fill="none" stroke="#9a9a9a" strokeDasharray="6 4" />
        {flight.drones.map((popped, i) => {
          const at = droneAt(sweep, i, popped ?? flight.t);
          if (!at) return null;
          const r = sweep.radius * SCALE;
          return popped === null ? (
            <g key={i}>
              <circle cx={sx(at.x)} cy={sy(at.y)} r={r} fill="#6f7d9e" stroke={INK} />
              <text x={sx(at.x)} y={sy(at.y) + 4} textAnchor="middle" fontSize={10} fill={PAPER}>
                {i}
              </text>
            </g>
          ) : (
            <text key={i} x={sx(at.x)} y={sy(at.y) + 5} textAnchor="middle" fontSize={16} fill="#c0392b">
              ×
            </text>
          );
        })}
        {flight.shots.map(({ x, y }, i) => (
          <line key={i} x1={sx(x)} x2={sx(x)} y1={sy(y)} y2={sy(y) + 10} stroke="#d9a63a" strokeWidth={3} />
        ))}
        {flight.bolts.map(({ x, y, vx, vy }, i) => (
          <g key={i}>
            <circle cx={sx(x)} cy={sy(y)} r={sweep.boltRadius * SCALE} fill="#ff9fbf" stroke={INK} />
            <line x1={sx(x)} y1={sy(y)} x2={sx(x + vx * 0.3)} y2={sy(y + vy * 0.3)} stroke="#ff9fbf" />
          </g>
        ))}
        <polygon
          points={[
            [flight.ship.x, flight.ship.y + 0.9],
            [flight.ship.x - 0.8, flight.ship.y - 0.5],
            [flight.ship.x + 0.8, flight.ship.y - 0.5]
          ]
            .map(([x, y]) => `${sx(x)},${sy(y)}`)
            .join(' ')}
          fill="#5468a8"
          stroke={INK}
        />
      </svg>
      <figcaption style={{ marginTop: 8, fontSize: 12 }}>
        {flight.t.toFixed(1)} s · {flight.phase} · drones left {flight.drones.filter((p) => p === null).length}/
        {sweep.count} · hit meter {Math.round(hurt * 100)}% · shots {flight.shots.length} · bolts {flight.bolts.length}
      </figcaption>
    </figure>
  );
}
