import { useMemo } from 'react';
import {
  beamSeenAt,
  bubbleSeenAt,
  coneSeenAt,
  droneSeenAt,
  FLIGHT_HOME,
  hurtLevel,
  podSeenAt,
  saucerSeenAt,
  searchlightSeenAt,
  SHIP_SKIPPED,
  slotAt,
  startFlight,
  stepFlight,
  sweepPath,
  type Flight,
  type FlightPlan as Plan,
  type Vec,
  type WaveName
} from '@/game/core/realWorld/flight';

/**
 * Flight Home's field drawn flat (#239, #240, #241), like `RoomPlan`: the core's own
 * flight run to `seconds` into a wave with the ship parked at `shipX`, so a
 * wave can be judged without WebGL. Soft shots are round, spiky ones stars,
 * as in the game: they read apart by shape. Dev only: rendered by its
 * Storybook story, never by the game.
 */

const INK = '#1a1a1a';
const PAPER = '#fbfbf9';
const SCALE = 26;
const STEP = 1 / 60;

/** The core's flight, `seconds` into `wave`, the ship parked at `shipX` (the blaster still fires by itself). */
function flightAt(plan: Plan, wave: number, seconds: number, shipX: number, crewFled: boolean): Flight {
  const outcome = { ...SHIP_SKIPPED, crewFled };
  let flight: Flight = { ...startFlight(outcome, plan, wave), ship: { ...plan.ship.start, x: shipX } };
  const still = { keys: { x: 0, y: 0 }, drag: { x: 0, y: 0 } };
  for (let t = 0; t < seconds - 1e-9 && flight.phase === 'flying' && flight.wave === wave; t += STEP)
    flight = stepFlight(plan, flight, still, STEP).flight;
  return flight;
}

/** A spiky shot's outline: an eight-pointed star. */
const star = (cx: number, cy: number, r: number) =>
  Array.from({ length: 16 }, (_, i) => {
    const reach = i % 2 ? r * 0.45 : r;
    const angle = (i / 16) * Math.PI * 2;
    return `${cx + Math.cos(angle) * reach},${cy + Math.sin(angle) * reach}`;
  }).join(' ');

/** Nothing shoots back: the drones and saucers hold their fire, and divers fire no spikes. */
const quietPlan = (plan: Plan): Plan => ({
  ...plan,
  sweep: { ...plan.sweep, fireEvery: Infinity },
  formation: { ...plan.formation, fireEvery: Infinity, dive: { ...plan.formation.dive, spikes: 0 } }
});

/** What's left of the wave, for the caption. */
function whatsLeft({ waves, sweep }: Plan, flight: Flight) {
  if (waves[flight.wave] === 'droneSweep')
    return `drones left ${flight.drones.filter((p) => p === null).length}/${sweep.count}`;
  if (waves[flight.wave] === 'searchlight') {
    const flying = flight.searchlights.filter(({ out }) => out === null).length;
    const meters = flight.searchlights.map(({ alert }) => `${Math.round(alert * 100)}%`).join(' ');
    return `searchlights left ${flying}/${flight.searchlights.length} · "?" ${meters}`;
  }
  const flying = flight.saucers.filter(({ out }) => out === null).length;
  return `saucers left ${flying}/${flight.saucers.length} · bubbles ${flight.bubbles.length}`;
}

/** Where something was knocked out. */
const Cross = ({ x, y }: { x: number; y: number }) => (
  <text x={x} y={y + 5} textAnchor="middle" fontSize={16} fill="#c0392b">
    ✕
  </text>
);

interface LayerProps {
  plan: Plan;
  flight: Flight;
  sx(x: number): number;
  sy(y: number): number;
}

/** The diver's way down and back, as far as it's gone. */
function DiveTrail({ plan, flight, sx, sy }: LayerProps) {
  const { dive } = flight;
  if (!dive) return null;
  const points = Array.from({ length: 24 }, (_, k) => {
    const t = dive.from + ((flight.t - dive.from) * k) / 23;
    const at: Vec = saucerSeenAt(plan, { ...flight, t }, dive.saucer);
    return `${sx(at.x)},${sy(at.y)}`;
  }).join(' ');
  return <polyline points={points} fill="none" stroke="#3d4570" strokeDasharray="3 3" />;
}

/** Saucer `s`: a disc with a dot for each hit it can still take (dark while diving); knocked out, a cross while it sputters. */
function SaucerMark({ plan, flight, sx, sy, s }: LayerProps & { s: number }) {
  const { hits, out } = flight.saucers[s];
  const { formation } = plan;
  const at = saucerSeenAt(plan, flight, s);
  if (out) return flight.t - out.t < formation.sputter ? <Cross x={sx(at.x)} y={sy(at.y)} /> : null;
  const r = formation.radius * SCALE;
  return (
    <g>
      <ellipse
        cx={sx(at.x)}
        cy={sy(at.y)}
        rx={r}
        ry={r * 0.7}
        fill={flight.dive?.saucer === s ? '#3d4570' : '#8a93b8'}
        stroke={INK}
      />
      <text x={sx(at.x)} y={sy(at.y) + 4} textAnchor="middle" fontSize={10} fill={PAPER}>
        {'●'.repeat(formation.toughness - hits)}
      </text>
    </g>
  );
}

/** The formation (#240): each saucer's place in the grid (faint), the diver's trail, the saucers, the bubbles, the fled crew's pods. */
function Formation(props: LayerProps) {
  const { plan, flight, sx, sy } = props;
  const { formation } = plan;
  return (
    <>
      {flight.saucers.map((_, s) => {
        // Each saucer's place in the grid, faint.
        const slot = slotAt(formation, s, flight.t);
        return <circle key={s} cx={sx(slot.x)} cy={sy(slot.y)} r={3} fill="#c8c8d8" />;
      })}
      <DiveTrail {...props} />
      {flight.saucers.map((_, s) => (
        <SaucerMark key={s} {...props} s={s} />
      ))}
      {flight.bubbles.map((bubble, i) => {
        const at = bubbleSeenAt(plan, flight, bubble);
        return (
          <g key={i}>
            <circle cx={sx(at.x)} cy={sy(at.y)} r={plan.bubble.radius * SCALE} fill="#dbe4ff" stroke="#6b7bbf" />
            <circle cx={sx(at.x)} cy={sy(at.y)} r={4} fill="#3b2440" />
          </g>
        );
      })}
      {Array.from({ length: plan.pods.count }, (_, i) => {
        const at = podSeenAt(plan, flight, i);
        if (!at) return null;
        return (
          <rect
            key={i}
            x={sx(at.x) - 0.75 * SCALE}
            y={sy(at.y) - 0.45 * SCALE}
            width={1.5 * SCALE}
            height={0.9 * SCALE}
            rx={0.45 * SCALE}
            fill="#8b8fa8"
            stroke={INK}
          />
        );
      })}
    </>
  );
}

/** The deck cameras' pink, for a calm cone; yellow and orange as its meter fills (as in the game). */
const CONE_PINK = '#ff9fbf';
const meterCss = (alert: number) => (alert >= 2 / 3 ? '#ff8a3d' : alert >= 1 / 3 ? '#ffd36e' : CONE_PINK);

/** Searchlight `i`'s cone: a wedge from the saucer, stronger and warmer as its meter fills; faint while it isn't looking. */
function ConeWedge({ plan, flight, sx, sy, i }: LayerProps & { i: number }) {
  const cone = coneSeenAt(plan, flight, i);
  if (!cone) return null;
  const { from, look, range, halfAngle, alert, looking } = cone;
  const edge = (side: number) => {
    const angle = look + side * halfAngle;
    return `${sx(from.x + Math.sin(angle) * range)},${sy(from.y - Math.cos(angle) * range)}`;
  };
  const colour = meterCss(alert);
  return (
    <polygon
      points={`${sx(from.x)},${sy(from.y)} ${edge(-1)} ${edge(1)}`}
      fill={colour}
      fillOpacity={looking ? 0.25 + alert * 0.25 : 0.08}
      stroke={colour}
      strokeOpacity={looking ? 1 : 0.3}
    />
  );
}

/** Searchlight `i`'s tractor beam down to Danilo, while it holds. */
function BeamLine({ plan, flight, sx, sy, i }: LayerProps & { i: number }) {
  const beam = beamSeenAt(plan, flight, i);
  if (!beam) return null;
  const { from, to } = beam;
  return (
    <line
      x1={sx(from.x)}
      y1={sy(from.y)}
      x2={sx(to.x)}
      y2={sy(to.y)}
      stroke={CONE_PINK}
      strokeWidth={14}
      strokeOpacity={0.6}
    />
  );
}

/** The "?" over a searchlight saucer and its meter under it; firing its beam, a full red "!". */
function MeterMark({ x, y, alert, beaming }: { x: number; y: number; alert: number; beaming: boolean }) {
  if (!beaming && alert <= 0) return null;
  const colour = beaming ? '#ff5b4a' : meterCss(alert);
  return (
    <g>
      <text
        x={x}
        y={y - 4}
        textAnchor="middle"
        fontSize={16}
        fontWeight="bold"
        fill={colour}
        stroke={INK}
        strokeWidth={0.5}
      >
        {beaming ? '!' : '?'}
      </text>
      <rect x={x - 16} y={y} width={32} height={5} rx={2} fill="#ffffff" stroke={INK} />
      <rect x={x - 16} y={y} width={32 * (beaming ? 1 : alert)} height={5} rx={2} fill={colour} />
    </g>
  );
}

/** Searchlight saucer `i` with its pink lamp, and its "?" over it; knocked out, a cross while it sputters. */
function SearchlightMark({ plan, flight, sx, sy, i }: LayerProps & { i: number }) {
  const { alert, out } = flight.searchlights[i];
  const at = searchlightSeenAt(plan, flight, i);
  if (out) return flight.t - out.t < plan.searchlight.sputter ? <Cross x={sx(at.x)} y={sy(at.y)} /> : null;
  const r = plan.searchlight.radius * SCALE;
  return (
    <g>
      <ellipse cx={sx(at.x)} cy={sy(at.y)} rx={r} ry={r * 0.7} fill="#8a93b8" stroke={INK} />
      <circle cx={sx(at.x)} cy={sy(at.y)} r={4} fill={CONE_PINK} stroke={INK} />
      <MeterMark x={sx(at.x)} y={sy(at.y) - r - 8} alert={alert} beaming={beamSeenAt(plan, flight, i) !== null} />
    </g>
  );
}

/**
 * The searchlight saucers (#241): every cone first, a pink wedge (stronger
 * as its meter fills), then the tractor beams, then the saucers with their
 * "?" and meter over them.
 */
function Searchlights(props: LayerProps) {
  const each = props.flight.searchlights.map((_, i) => i);
  return (
    <>
      {each.map((i) => (
        <ConeWedge key={i} {...props} i={i} />
      ))}
      {each.map((i) => (
        <BeamLine key={i} {...props} i={i} />
      ))}
      {each.map((i) => (
        <SearchlightMark key={i} {...props} i={i} />
      ))}
    </>
  );
}

/** The sweep's drones (#239), numbered; popped, a cross where each was hit. */
function Drones({ plan, flight, sx, sy }: LayerProps) {
  const { sweep } = plan;
  return (
    <>
      {flight.drones.map((popped, i) => {
        const at = droneSeenAt(plan, flight, i);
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
    </>
  );
}

const WAVE_LABEL: Record<WaveName, string> = {
  droneSweep: 'The drone sweep',
  formation: 'The formation',
  searchlight: 'The searchlight saucers'
};

export interface FlightPlanProps {
  /** Which wave; the drone sweep when left out. */
  wave?: WaveName;
  /** How far into the wave. */
  seconds: number;
  /** Where the ship sits, across the field (metres from the middle). */
  shipX: number;
  /** Nothing shoots back: just the wave's pattern. */
  quiet?: boolean;
  /** As if the crew had fled the ship by pod: their pods drift by in the formation. */
  crewFled?: boolean;
}

export function FlightPlan({ wave = 'droneSweep', seconds, shipX, quiet = false, crewFled = false }: FlightPlanProps) {
  const plan = useMemo<Plan>(() => (quiet ? quietPlan(FLIGHT_HOME) : FLIGHT_HOME), [quiet]);
  const index = plan.waves.indexOf(wave);
  const flight = useMemo(
    () => flightAt(plan, index, seconds, shipX, crewFled),
    [plan, index, seconds, shipX, crewFled]
  );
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
  const inSweep = plan.waves[flight.wave] === 'droneSweep';

  return (
    <figure style={{ margin: 16, fontFamily: 'ui-monospace, monospace', color: INK }}>
      <svg
        width={width * SCALE}
        height={(field.depth + 2) * SCALE}
        role="img"
        aria-label={`${WAVE_LABEL[wave]}, ${seconds} s in`}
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
        {inSweep && <polyline points={line} fill="none" stroke="#9a9a9a" strokeDasharray="6 4" />}
        <Drones plan={plan} flight={flight} sx={sx} sy={sy} />
        <Formation plan={plan} flight={flight} sx={sx} sy={sy} />
        <Searchlights plan={plan} flight={flight} sx={sx} sy={sy} />
        {flight.shots.map(({ x, y }, i) => (
          <line key={i} x1={sx(x)} x2={sx(x)} y1={sy(y)} y2={sy(y) + 10} stroke="#d9a63a" strokeWidth={3} />
        ))}
        {flight.bolts.map(({ x, y, vx, vy }, i) => (
          <g key={i}>
            <circle cx={sx(x)} cy={sy(y)} r={plan.bolt.radius * SCALE} fill="#ff9fbf" />
            <line x1={sx(x)} y1={sy(y)} x2={sx(x + vx * 0.3)} y2={sy(y + vy * 0.3)} stroke="#ff9fbf" />
          </g>
        ))}
        {flight.spikes.map(({ x, y, vx, vy }, i) => (
          <g key={i}>
            <polygon points={star(sx(x), sy(y), plan.spike.radius * SCALE * 1.4)} fill="#ff5a1f" stroke={INK} />
            <line x1={sx(x)} y1={sy(y)} x2={sx(x + vx * 0.3)} y2={sy(y + vy * 0.3)} stroke="#ff5a1f" />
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
        {flight.t.toFixed(1)} s · {flight.phase} · {whatsLeft(plan, flight)} · hit meter {Math.round(hurt * 100)}% ·
        shots {flight.shots.length} · soft {flight.bolts.length} · spiky {flight.spikes.length}
      </figcaption>
    </figure>
  );
}
