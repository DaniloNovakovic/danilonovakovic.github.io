import { useMemo } from 'react';
import {
  beamsSeen,
  cycleAt,
  emitterAt,
  hangarAt,
  isDark,
  launchAt,
  mothershipAt,
  scoopSeenAt,
  chunksSeen,
  runOf,
  sightOf,
  waveOf,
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
  type Flight,
  type FlightPlan as Plan,
  type PowerUpKind,
  type Projectile,
  type Vec,
  type WaveName
} from '@/game/core/realWorld/flight';
import { ShotMark, WindUps } from './shotMarks';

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

/** The run's first wave of `kind` in stage `stage` (0 the first); the run's first of it anywhere if that stage has none. */
function waveAt(plan: Plan, kind: WaveName, stage: number) {
  const run = runOf(plan);
  const inStage = run.findIndex((wave) => wave.kind === kind && wave.stage === stage);
  return inStage >= 0 ? inStage : run.findIndex((wave) => wave.kind === kind);
}

/**
 * The stage's hazard (#275): each wreck chunk, hatched with its orange strap;
 * or the nebula's line, past which Danilo sees less well.
 */
function Hazard({ plan, flight, sx, sy }: LayerProps) {
  const sight = sightOf(plan, flight.wave);
  return (
    <>
      {sight && (
        <g>
          <rect
            x={sx(-plan.field.width / 2)}
            y={sy(plan.field.depth)}
            width={plan.field.width * SCALE}
            height={(plan.field.depth - sight.clear) * SCALE}
            fill="#8a93b8"
            fillOpacity={sight.dim * 0.4}
          />
          <text x={sx(-plan.field.width / 2) + 6} y={sy(sight.clear) - 6} fontSize={11} fill={INK}>
            nebula: sees clearly to here
          </text>
        </g>
      )}
      {chunksSeen(plan, flight).map(({ i, at, radius }) => (
        <g key={i}>
          <circle cx={sx(at.x)} cy={sy(at.y)} r={radius * SCALE} fill="#b4b4b4" stroke={INK} strokeDasharray="5 2" />
          <circle cx={sx(at.x)} cy={sy(at.y)} r={radius * SCALE * 0.88} fill="none" stroke="#ff6a00" strokeWidth={3} />
        </g>
      ))}
    </>
  );
}

/** What's flying at Danilo, by kind, for the caption. */
const incomingCaption = ({ incoming }: Flight) => {
  const count = (kind: Projectile['kind']) => incoming.filter((p) => p.kind === kind).length;
  return `soft ${count('soft')} · spiky ${count('spiky')} · thrown ${count('crate') + count('spanner')}`;
};

/** What's left of the wave, for the caption. */
function whatsLeft(plan: Plan, flight: Flight) {
  const { kind } = waveOf(plan, flight.wave);
  if (kind === 'droneSweep') return `drones left ${flight.drones.filter((p) => p === null).length}/${plan.sweep.count}`;
  if (flight.boss) return `${flight.boss.name} hits ${flight.boss.hits}/${plan.bosses[flight.boss.name].toughness}`;
  if (flight.mothership) {
    const lit = flight.mothership.emitters.filter((_, i) => !isDark(plan, flight.mothership!, i)).length;
    const turned = flight.mothership.out ? ' · turned away' : '';
    return `emitters lit ${lit}/${flight.mothership.emitters.length} · beams ${cycleAt(plan, flight.t).phase} · pods scooped ${flight.mothership.pods.length}${turned}`;
  }
  if (kind === 'searchlight') {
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

/** A saucer diving is drawn dark. */
const DIVING_CSS: Record<string, string> = { true: '#3d4570', false: '#8a93b8' };

/** A knocked-out saucer: a cross while it sputters, then nothing. */
const Sputtering = ({ x, y, since, sputter }: { x: number; y: number; since: number; sputter: number }) =>
  since < sputter ? <Cross x={x} y={y} /> : null;

/** Saucer `s`: a disc with a dot for each hit it can still take (dark while diving); knocked out, a cross while it sputters. */
function SaucerMark({ plan, flight, sx, sy, s }: LayerProps & { s: number }) {
  const { hits, out } = flight.saucers[s];
  const { formation } = plan;
  const at = saucerSeenAt(plan, flight, s);
  if (out) return <Sputtering x={sx(at.x)} y={sy(at.y)} since={flight.t - out.t} sputter={formation.sputter} />;
  const r = formation.radius * SCALE;
  const diving = flight.dive !== null && flight.dive.saucer === s;
  return (
    <g>
      <ellipse cx={sx(at.x)} cy={sy(at.y)} rx={r} ry={r * 0.7} fill={DIVING_CSS[String(diving)]} stroke={INK} />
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
  const meter = beaming
    ? { colour: '#ff5b4a', sign: '!', full: 1 }
    : { colour: meterCss(alert), sign: '?', full: alert };
  if (meter.full <= 0) return null;
  return (
    <g>
      <text
        x={x}
        y={y - 4}
        textAnchor="middle"
        fontSize={16}
        fontWeight="bold"
        fill={meter.colour}
        stroke={INK}
        strokeWidth={0.5}
      >
        {meter.sign}
      </text>
      <rect x={x - 16} y={y} width={32} height={5} rx={2} fill="#ffffff" stroke={INK} />
      <rect x={x - 16} y={y} width={32 * meter.full} height={5} rx={2} fill={meter.colour} />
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

/** The tractor pink, as in the game. */
const BEAM_PINK = '#ff5fa2';

/**
 * The mothership (#243): its hull (hatched: shots do nothing to it), the
 * pod-shaped hangar, each emitter (pink while lit, a dot for each hit it can
 * still take in tens; dark grey once shot out), its beams (a dashed line
 * while they show where they'll come, a band as wide as what hits while
 * they're on), its small wave's ships, and what the hangar is scooping in.
 */
function MothershipLayer({ plan, flight, sx, sy }: LayerProps) {
  const { mothership } = flight;
  if (!mothership) return null;
  const rules = plan.mothership;
  const t = mothership.out?.t ?? flight.t;
  const middle = mothership.out?.at ?? mothershipAt(plan, t);
  const hangar = hangarAt(plan, t);
  return (
    <g opacity={mothership.out ? 0.35 : 1}>
      <defs>
        <pattern id="hatch" width={6} height={6} patternUnits="userSpaceOnUse" patternTransform="rotate(45)">
          <line x1={0} y1={0} x2={0} y2={6} stroke={INK} strokeWidth={1} />
        </pattern>
      </defs>
      {beamsSeen(plan, flight).map(({ emitter, from, to, on }) => (
        <line
          key={emitter}
          x1={sx(from.x)}
          y1={sy(from.y)}
          x2={sx(to.x)}
          y2={sy(to.y)}
          stroke={BEAM_PINK}
          strokeWidth={on ? rules.beams.width * SCALE : 2}
          strokeOpacity={on ? 0.6 : 0.8}
          strokeDasharray={on ? undefined : '6 5'}
        />
      ))}
      {rules.hull.map((part, k) => (
        <circle
          key={k}
          cx={sx(middle.x + part.x)}
          cy={sy(middle.y + part.y)}
          r={part.radius * SCALE}
          fill="url(#hatch)"
          stroke={INK}
          strokeWidth={1.5}
        />
      ))}
      <rect
        x={sx(hangar.x) - 0.95 * SCALE}
        y={sy(hangar.y) - 0.3 * SCALE}
        width={1.9 * SCALE}
        height={0.6 * SCALE}
        rx={0.3 * SCALE}
        fill="#222"
        stroke={PAPER}
        strokeWidth={2}
      />
      {rules.emitters.map((_, i) => {
        const at = emitterAt(plan, i, t);
        const dark = isDark(plan, mothership, i);
        const left = Math.ceil((rules.emitter.toughness - mothership.emitters[i]) / 10);
        return (
          <g key={i}>
            <circle
              cx={sx(at.x)}
              cy={sy(at.y)}
              r={rules.emitter.radius * SCALE}
              fill={dark ? '#555' : BEAM_PINK}
              stroke={INK}
              strokeWidth={2}
            />
            <text x={sx(at.x)} y={sy(at.y) + 4} textAnchor="middle" fontSize={10} fill={PAPER}>
              {dark ? '✕' : '●'.repeat(left)}
            </text>
          </g>
        );
      })}
      {mothership.launched.map((launch, i) => {
        const at = launchAt(plan, rules, launch, flight.t);
        if (!at) return null;
        const r = rules.launch.radius * SCALE;
        return <ellipse key={i} cx={sx(at.x)} cy={sy(at.y)} rx={r} ry={r * 0.7} fill="#8a93b8" stroke={INK} />;
      })}
      {mothership.scooping.map((scoop, i) => {
        const at = scoopSeenAt(plan, flight, scoop);
        if (!at) return null;
        return (
          <g key={i}>
            <line
              x1={sx(at.x)}
              y1={sy(at.y)}
              x2={sx(hangar.x)}
              y2={sy(hangar.y)}
              stroke="#6b7bbf"
              strokeDasharray="2 4"
            />
            <circle cx={sx(at.x)} cy={sy(at.y)} r={0.3 * SCALE} fill="#dbe4ff" stroke="#6b7bbf" />
          </g>
        );
      })}
    </g>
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
  searchlight: 'The searchlight saucers',
  carrier: 'The carrier',
  core: 'The relay station’s core',
  mothership: 'The mothership'
};

export interface FlightPlanProps {
  /** Which wave; the drone sweep when left out. */
  wave?: WaveName;
  /** Which stage (1 to 4) to fly it in (#275: its hazard); its first stage with that wave when left out. */
  stage?: number;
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
  /** Seen side-on, as the game does the mothership (#243): up the field to the right. */
  side?: boolean;
}

export function FlightPlan({
  wave = 'droneSweep',
  stage,
  seconds,
  shipX,
  quiet = false,
  crewFled = false,
  on = NONE,
  drops = false,
  hits = 0,
  side = false
}: FlightPlanProps) {
  const plan = useMemo<Plan>(() => (quiet ? holdFire(FLIGHT_HOME) : FLIGHT_HOME), [quiet]);
  const index = waveAt(plan, wave, (stage ?? 0) - 1);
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
  const inSweep = waveOf(plan, flight.wave).kind === 'droneSweep';
  const w = width * SCALE;
  const h = (field.depth + 2) * SCALE;
  // Side-on: turned a quarter clockwise, up the field to the right, as the game's camera sees it.
  const turn = side ? `translate(${h},0) rotate(90)` : undefined;

  return (
    <figure style={{ margin: 16, fontFamily: 'ui-monospace, monospace', color: INK }}>
      <svg
        width={side ? h : w}
        height={side ? w : h}
        role="img"
        aria-label={`${WAVE_LABEL[wave]}, ${seconds} s in${side ? ', side-on' : ''}`}
        style={{ background: PAPER, border: `2px solid ${INK}` }}
      >
        <g transform={turn}>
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
          <Hazard plan={plan} flight={flight} sx={sx} sy={sy} />
          <Drones plan={plan} flight={flight} sx={sx} sy={sy} />
          <Formation plan={plan} flight={flight} sx={sx} sy={sy} />
          <Searchlights plan={plan} flight={flight} sx={sx} sy={sy} />
          <MothershipLayer plan={plan} flight={flight} sx={sx} sy={sy} />
          <PowerUps plan={plan} flight={flight} sx={sx} sy={sy} />
          {flight.shots.map(({ x, y }, i) => (
            <line key={i} x1={sx(x)} x2={sx(x)} y1={sy(y)} y2={sy(y) + 10} stroke="#d9a63a" strokeWidth={3} />
          ))}
          {flight.incoming.map((p, i) => (
            <ShotMark key={i} p={p} r={plan.projectiles[p.kind].radius * SCALE} sx={sx} sy={sy} />
          ))}
          <WindUps plan={plan} flight={flight} sx={sx} sy={sy} scale={SCALE} />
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
        </g>
      </svg>
      <figcaption style={{ marginTop: 8, fontSize: 12 }}>
        {flight.t.toFixed(1)} s · {flight.phase} · {whatsLeft(plan, flight)} · hit meter {Math.round(hurt * 100)}% (
        {flight.hurt.hits.toFixed(2)} hits) · shots {flight.shots.length} · {incomingCaption(flight)} · on:{' '}
        {whatsOn(flight)}
      </figcaption>
    </figure>
  );
}
