import { useMemo } from 'react';
import {
  beamSeenAt,
  bubbleSeenAt,
  buddySeenAt,
  coneSeenAt,
  droneSeenAt,
  FLIGHT_HOME,
  holdFire,
  hurtLevel,
  podSeenAt,
  POWER_UP_KINDS,
  powerUpSeenAt,
  saucerSeenAt,
  searchlightSeenAt,
  SHIP_SKIPPED,
  slotAt,
  startFlight,
  stepFlight,
  sweepPath,
  windUpsSeen,
  type Flight,
  type FlightPlan as Plan,
  type PowerUpKind,
  type Projectile,
  type Vec,
  type WaveName
} from '@/game/core/realWorld/flight';

/**
 * Flight Home's field drawn flat (#239, #240, #241, #242), like `RoomPlan`: the core's own
 * flight run to `seconds` into a wave with the ship parked at `shipX`, so a
 * wave can be judged without WebGL. Soft shots are round, spiky ones stars,
 * as in the game: they read apart by shape, and so do the power-ups. Dev only: rendered by its
 * Storybook story, never by the game.
 */

const INK = '#1a1a1a';
const PAPER = '#fbfbf9';
const SCALE = 26;
const STEP = 1 / 60;

/** How the flight starts, besides the wave: the power-ups on from the start, and whether one of each is let go across the far end. */
interface Start {
  crewFled: boolean;
  on: readonly PowerUpKind[];
  drops: boolean;
  hits: number;
}

/** One of each power-up let go across the far end at the start, so they drift down side by side. */
const LET_GO = (plan: Plan) =>
  POWER_UP_KINDS.map((kind, i) => ({ kind, from: { x: (i - 1.5) * 3.5, y: plan.field.depth - 4 }, age: 0 }));

/** The flight as `wave` starts, the ship at `shipX`, with `start`'s power-ups and hits. */
function startAt(plan: Plan, wave: number, shipX: number, { crewFled, on, drops, hits }: Start): Flight {
  const start = startFlight({ ...SHIP_SKIPPED, crewFled }, plan, wave);
  const left = { ...start.powerUps.left };
  for (const kind of on) left[kind] = plan.powerUps[kind].seconds;
  return {
    ...start,
    ship: { ...plan.ship.start, x: shipX },
    hurt: { hits, sinceHit: hits ? 0 : Infinity },
    powerUps: { ...start.powerUps, left, drops: drops ? LET_GO(plan) : [] }
  };
}

/** The core's flight, `seconds` into `wave`, the ship parked at `shipX` (the blaster still fires by itself). */
function flightAt(plan: Plan, wave: number, seconds: number, shipX: number, start: Start): Flight {
  let flight = startAt(plan, wave, shipX, start);
  // As on a touch screen: the blaster fires by itself.
  const still = { keys: { x: 0, y: 0 }, drag: { x: 0, y: 0 }, fire: false, auto: true };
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

/** The enemy shots' spot inks, as in the game: soft pink, and orange for anything the blaster can't stop. */
export const SOFT_CSS = '#ff2e88';
export const HARD_CSS = '#ff6a00';

/**
 * An enemy shot (#279), drawn the game's way, about `r` across, with a tail
 * the way it's flying: a soft one, a pink blot in a pen ring; a spiky one, a
 * bare orange star; a crate, a box strapped in orange; a spanner, a bar with an orange tip.
 */
export function ShotMark({ p, r, sx, sy }: { p: Projectile; r: number } & Pick<LayerProps, 'sx' | 'sy'>) {
  const { x, y, vx, vy, kind } = p;
  const cx = sx(x);
  const cy = sy(y);
  const hard = kind !== 'soft';
  const tail = <line x1={cx} y1={cy} x2={sx(x - vx * 0.3)} y2={sy(y - vy * 0.3)} stroke={hard ? HARD_CSS : SOFT_CSS} strokeOpacity={0.5} />;
  if (kind === 'soft')
    return (
      <g>
        {tail}
        <circle cx={cx} cy={cy} r={r * 0.9} fill={SOFT_CSS} />
        <circle cx={cx} cy={cy} r={r * 1.35} fill="none" stroke={INK} strokeWidth={1.5} />
      </g>
    );
  if (kind === 'spiky')
    return (
      <g>
        {tail}
        <polygon points={star(cx, cy, r * 1.4)} fill={HARD_CSS} />
      </g>
    );
  if (kind === 'crate')
    return (
      <g>
        {tail}
        <rect x={cx - r} y={cy - r} width={r * 2} height={r * 2} fill="#b4b4b4" stroke={INK} />
        <path d={`M ${cx - r} ${cy} h ${r * 2} M ${cx} ${cy - r} v ${r * 2}`} stroke={HARD_CSS} strokeWidth={3} />
      </g>
    );
  return (
    <g>
      {tail}
      <line x1={cx - r} y1={cy + r * 0.6} x2={cx + r} y2={cy - r * 0.6} stroke={INK} strokeWidth={4} strokeLinecap="round" />
      <circle cx={cx + r} cy={cy - r * 0.6} r={r * 0.4} fill={HARD_CSS} />
    </g>
  );
}

/**
 * Each shooter winding up (#279), as the game shows it: a ring round it with
 * `progress` of its marks filled (pink dots for soft fire, orange points for
 * hard), and a wall's row where it will fire, its gap open.
 */
export function WindUps({ plan, flight, sx, sy }: LayerProps) {
  return (
    <>
      {windUpsSeen(plan, flight, flight.ship).map(({ at, progress, hard, wall }, i) => {
        const colour = hard ? HARD_CSS : SOFT_CSS;
        const reach = 1.15 * SCALE;
        const marks = Math.ceil(progress * 8);
        return (
          <g key={i}>
            <circle cx={sx(at.x)} cy={sy(at.y)} r={reach * (2 - progress)} fill="none" stroke={INK} strokeDasharray="4 3" />
            {Array.from({ length: marks }, (_, k) => {
              const angle = -Math.PI / 2 + (k / 8) * Math.PI * 2;
              const mx = sx(at.x) + Math.cos(angle) * reach;
              const my = sy(at.y) + Math.sin(angle) * reach;
              return hard ? (
                <polygon key={k} points={star(mx, my, 5)} fill={colour} />
              ) : (
                <circle key={k} cx={mx} cy={my} r={3} fill={colour} />
              );
            })}
            {wall.map((spot, k) => (
              <circle key={`w${k}`} cx={sx(spot.x)} cy={sy(spot.y)} r={4} fill={colour} fillOpacity={0.5} />
            ))}
          </g>
        );
      })}
    </>
  );
}

/** What's flying at Danilo, by kind, for the caption. */
const incomingCaption = ({ incoming }: Flight) => {
  const count = (kind: Projectile['kind']) => incoming.filter((p) => p.kind === kind).length;
  return `soft ${count('soft')} · spiky ${count('spiky')} · thrown ${count('crate') + count('spanner')}`;
};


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

/** Each power-up's mark, about `r` across: a mug, the second drone, three shots abreast, a riveted plate with a plus. */
function PowerUpShape({ kind, x, y, r }: { kind: PowerUpKind; x: number; y: number; r: number }) {
  const s = r * 0.7;
  if (kind === 'coffee')
    return (
      <g stroke={INK} strokeWidth={1.2}>
        <path d={`M ${x + s * 0.5} ${y - s * 0.3} a ${s * 0.35} ${s * 0.35} 0 1 1 0 ${s * 0.6}`} fill="none" />
        <rect x={x - s * 0.6} y={y - s * 0.6} width={s * 1.1} height={s * 1.2} rx={2} fill={PAPER} />
        <rect x={x - s * 0.6} y={y - s * 0.6} width={s * 1.1} height={s * 0.25} fill="#4a2a1a" />
      </g>
    );
  if (kind === 'buddy')
    return (
      <g stroke={INK} strokeWidth={1.2}>
        {[-1, 1].map((side) => (
          <path key={side} d={`M ${x + side * s * 0.6} ${y + s * 0.1} l ${side * s * 0.4} ${s * 0.45}`} />
        ))}
        <path d={`M ${x - s * 0.8} ${y + s * 0.2} a ${s * 0.8} ${s * 0.7} 0 0 1 ${s * 1.6} 0 Z`} fill="#6f7d9e" />
        <circle cx={x} cy={y - s * 0.1} r={s * 0.18} fill="#7fe0c8" />
      </g>
    );
  if (kind === 'wide')
    return (
      <g stroke="#d9a63a" strokeWidth={3} strokeLinecap="round">
        {[-0.6, 0, 0.6].map((dx) => (
          <line key={dx} x1={x + dx * s} y1={y + s * 0.6} x2={x + dx * s} y2={y - s * 0.6} />
        ))}
      </g>
    );
  return (
    <g stroke={INK} strokeWidth={1.2}>
      <rect x={x - s * 0.7} y={y - s * 0.7} width={s * 1.4} height={s * 1.4} fill="#5468a8" />
      <path
        d={`M ${x - s * 0.45} ${y} h ${s * 0.9} M ${x} ${y - s * 0.45} v ${s * 0.9}`}
        stroke={PAPER}
        strokeWidth={3}
      />
    </g>
  );
}

/** The game's halo colours, but the patch's paper-white wouldn't show on the page: grey here. */
const POWER_UP_CSS: Record<PowerUpKind, string> = {
  coffee: '#c8874a',
  buddy: '#7fe0c8',
  wide: '#ffd36e',
  patch: '#8b8fa8'
};

/** The power-ups (#242): each drop over a halo as wide as it really is, and the drone buddy as big as it really is, circling the ship. */
function PowerUps({ plan, flight, sx, sy }: LayerProps) {
  const { radius, buddy } = plan.powerUps;
  const r = radius * SCALE;
  const buddyAt = buddySeenAt(plan, flight);
  return (
    <>
      {flight.powerUps.drops.map((drop, i) => {
        const at = powerUpSeenAt(plan, drop);
        return (
          <g key={i}>
            <circle cx={sx(at.x)} cy={sy(at.y)} r={r} fill="none" stroke={POWER_UP_CSS[drop.kind]} strokeWidth={2} />
            <PowerUpShape kind={drop.kind} x={sx(at.x)} y={sy(at.y)} r={r} />
          </g>
        );
      })}
      {buddyAt && (
        <g>
          <circle
            cx={sx(flight.ship.x)}
            cy={sy(flight.ship.y)}
            r={buddy.orbit * SCALE}
            fill="none"
            stroke="#7fe0c8"
            strokeDasharray="3 4"
          />
          <circle cx={sx(buddyAt.x)} cy={sy(buddyAt.y)} r={buddy.radius * SCALE} fill="#dff7ef" stroke="#7fe0c8" />
          <PowerUpShape kind="buddy" x={sx(buddyAt.x)} y={sy(buddyAt.y)} r={buddy.radius * SCALE} />
        </g>
      )}
    </>
  );
}

/** What Danilo has on, with the seconds left of each, for the caption. */
const whatsOn = ({ powerUps: { left } }: Flight) =>
  POWER_UP_KINDS.filter((kind) => left[kind] > 0)
    .map((kind) => `${kind} ${left[kind].toFixed(1)} s`)
    .join(', ') || 'none';

const NONE: readonly PowerUpKind[] = [];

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
  /** Power-ups Danilo has on from the start, each for its full time (#242). */
  on?: readonly PowerUpKind[];
  /** One of each power-up let go across the far end at the start, to watch them drift down. */
  drops?: boolean;
  /** Hits already taken as it starts (just now): to watch the hull patch mend one. */
  hits?: number;
}

export function FlightPlan({
  wave = 'droneSweep',
  seconds,
  shipX,
  quiet = false,
  crewFled = false,
  on = NONE,
  drops = false,
  hits = 0
}: FlightPlanProps) {
  const plan = useMemo<Plan>(() => (quiet ? holdFire(FLIGHT_HOME) : FLIGHT_HOME), [quiet]);
  const index = plan.waves.indexOf(wave);
  const flight = useMemo(
    () => flightAt(plan, index, seconds, shipX, { crewFled, on, drops, hits }),
    [plan, index, seconds, shipX, crewFled, on, drops, hits]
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
        <PowerUps plan={plan} flight={flight} sx={sx} sy={sy} />
        {flight.shots.map(({ x, y }, i) => (
          <line key={i} x1={sx(x)} x2={sx(x)} y1={sy(y)} y2={sy(y) + 10} stroke="#d9a63a" strokeWidth={3} />
        ))}
        {flight.incoming.map((p, i) => (
          <ShotMark key={i} p={p} r={plan.projectiles[p.kind].radius * SCALE} sx={sx} sy={sy} />
        ))}
        <WindUps plan={plan} flight={flight} sx={sx} sy={sy} />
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
        {flight.t.toFixed(1)} s · {flight.phase} · {whatsLeft(plan, flight)} · hit meter {Math.round(hurt * 100)}% (
        {flight.hurt.hits.toFixed(2)} hits) · shots {flight.shots.length} · {incomingCaption(flight)} · on:{' '}
        {whatsOn(flight)}
      </figcaption>
    </figure>
  );
}
