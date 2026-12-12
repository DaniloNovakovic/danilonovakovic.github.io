import { useMemo } from 'react';
import {
  bubbleSeenAt,
  FLIGHT_HOME,
  SHIP_SKIPPED,
  startFlight,
  stepFlight,
  type Bubble,
  type Enemy,
  type Flight,
  type FlightEvent,
  type FlightPlan as Plan
} from '@/game/core/realWorld/flight';
import { BUBBLE_STYLE } from './flightMeshes';
import { flashAt, IMPACT_STYLE, pieceAt, ringAt } from './flightImpacts';
import { HUD_STYLE } from './flightHud';

/**
 * A knock-out, frame by frame (#277), drawn flat like `FlightPlan`: the
 * core's own formation flown until a saucer is knocked out, then the frames
 * after it, each drawn from the same numbers the game draws from
 * (`flightImpacts.ts`): the flash, the spark and shock ring, the inked
 * debris, the score pop, the pilot's bubble popping out. And a bubble beside
 * a live saucer at the same scale, to judge that it reads as a pilot, not a
 * ship. Dev only: rendered by its Storybook story, never by the game.
 */

const INK = '#1a1a1a';
const PAPER = '#fbfbf9';
const SCALE = 60;
const STEP = 1 / 60;
/** Each frame's box, in metres either side of where it went, and how high it looks (tilted: height lifts it up the page). */
const BOX = { half: 2.6, tall: 4.2, below: 1.2 };

const css = (colour: number) => `#${colour.toString(16).padStart(6, '0')}`;

/** The core's formation, quiet, flown until a saucer's knocked out: the flight then, and that frame's events. */
function firstKnockOut(plan: Plan): { flight: Flight; events: FlightEvent[] } {
  const quiet: Plan = {
    ...plan,
    formation: { ...plan.formation, fireEvery: Infinity, dive: { ...plan.formation.dive, spikes: 0 } }
  };
  let flight = startFlight(SHIP_SKIPPED, quiet, quiet.waves.indexOf('formation'));
  const still = { keys: { x: 0, y: 0 }, drag: { x: 0, y: 0 }, fire: false, auto: true };
  for (let t = 0; t < 60; t += STEP) {
    const step = stepFlight(quiet, flight, still, STEP);
    flight = step.flight;
    if (step.events.some(({ type }) => type === 'knockedOut')) return step;
  }
  throw new Error('no saucer was knocked out');
}

/** A saucer from the side: a disc and a dome, its armour plates (`plates` left), sinking and tilting as it sputters. */
function SaucerSide({
  x,
  y,
  tilt,
  plates,
  white
}: {
  x: number;
  y: number;
  tilt: number;
  plates: number;
  white: number;
}) {
  const r = FLIGHT_HOME.formation.radius * SCALE;
  return (
    <g transform={`translate(${x} ${y}) rotate(${tilt})`}>
      <ellipse cx={0} cy={0} rx={r} ry={r * 0.3} fill="#8a93b8" stroke={INK} strokeWidth={2} />
      <path
        d={`M ${-r * 0.45} ${-r * 0.15} a ${r * 0.45} ${r * 0.45} 0 0 1 ${r * 0.9} 0`}
        fill="#c8d4ff"
        stroke={INK}
      />
      {Array.from({ length: plates }, (_, k) => (
        <rect
          key={k}
          x={(k - 1.5) * r * 0.42 - r * 0.15}
          y={-r * 0.32}
          width={r * 0.3}
          height={r * 0.12}
          fill="#3d4570"
          stroke={INK}
        />
      ))}
      {white > 0 && (
        <ellipse cx={0} cy={0} rx={r * 1.05} ry={r * 0.4} fill="#fff" opacity={white * IMPACT_STYLE.flash.opacity} />
      )}
    </g>
  );
}

/** A pilot in a bubble: a ball of thin glass with a bright rim and a glint, the insect pilot big inside, claws up. */
function BubbleSide({ x, y, turn }: { x: number; y: number; turn: number }) {
  const r = FLIGHT_HOME.bubble.radius * SCALE;
  const body = r * (BUBBLE_STYLE.pilotFill / 2.1);
  return (
    <g transform={`translate(${x} ${y})`}>
      <circle r={r} fill="#9fb4ff" fillOpacity={BUBBLE_STYLE.glassOpacity} />
      <g transform={`rotate(${turn})`} stroke={INK} strokeWidth={1.2}>
        <ellipse cx={0} cy={body * 0.25} rx={body * 0.3} ry={body * 0.45} fill="#3b2440" />
        <circle cx={0} cy={-body * 0.4} r={body * 0.3} fill="#3b2440" />
        <path
          d={`M ${-body * 0.3} ${0} l ${-body * 0.35} ${-body * 0.6} M ${body * 0.3} 0 l ${body * 0.35} ${-body * 0.6}`}
        />
        <circle cx={-body * 0.1} cy={-body * 0.45} r={body * 0.07} fill="#e0306a" stroke="none" />
        <circle cx={body * 0.1} cy={-body * 0.45} r={body * 0.07} fill="#e0306a" stroke="none" />
      </g>
      <circle
        r={r * (1 - BUBBLE_STYLE.rim.thickness / 2)}
        fill="none"
        stroke="#e8f0ff"
        strokeWidth={r * BUBBLE_STYLE.rim.thickness}
        opacity={BUBBLE_STYLE.rim.opacity}
      />
      <circle r={r} fill="none" stroke={INK} strokeWidth={0.6} opacity={0.5} />
      <circle
        cx={-r * 0.42}
        cy={-r * 0.45}
        r={r * BUBBLE_STYLE.glint.size}
        fill="#fff"
        opacity={BUBBLE_STYLE.glint.opacity}
      />
    </g>
  );
}

/** A piece of debris: an inked lump, its own colour, turned as it tumbles. */
const Lump = ({ x, y, size, turn, colour }: { x: number; y: number; size: number; turn: number; colour: string }) => (
  <polygon
    points={[0, 1, 2, 3, 4]
      .map((k) => {
        const angle = turn + (k / 5) * Math.PI * 2;
        const reach = size * SCALE * (k % 2 ? 0.75 : 1);
        return `${x + Math.cos(angle) * reach},${y + Math.sin(angle) * reach}`;
      })
      .join(' ')}
    fill={colour}
    stroke={INK}
    strokeWidth={1.5}
  />
);

interface FrameProps {
  plan: Plan;
  flight: Flight;
  at: { x: number; y: number };
  bubble: Bubble;
  since: number;
  reducedMotion: boolean;
}

/** One frame, `since` seconds after the knock-out (the first held still, the hit-stop). Tilted: up the field and up off it are both up the page. */
function Frame({ plan, flight, at, bubble, since, reducedMotion }: FrameProps) {
  const enemy: Enemy = 'saucer';
  const width = BOX.half * 2 * SCALE;
  const height = BOX.tall * SCALE;
  const sx = (x: number) => (x - at.x + BOX.half) * SCALE;
  const sy = (y: number, up = 0) => height - (BOX.below + (y - at.y) * 0.5 + up) * SCALE;
  const view: View = { sx, sy, at, since, reducedMotion };
  const white = reducedMotion ? 0 : flashAt(since);
  const sink = 1.2 * since * since;
  const hitStop = reducedMotion ? IMPACT_STYLE.reducedHitStop : plan.knockOut.hitStop.saucer;
  return (
    <figure style={{ margin: 0 }}>
      <svg width={width} height={height} style={{ background: '#0b0e1c', border: `2px solid ${INK}` }}>
        <Burst view={view} enemy={enemy} />
        {since < plan.formation.sputter && (
          <SaucerSide x={sx(at.x)} y={sy(at.y, -sink)} tilt={0.5 * since * (180 / Math.PI)} plates={0} white={white} />
        )}
        <Pilot view={view} plan={plan} flight={flight} bubble={bubble} />
        <ScorePop view={view} points={plan.knockOut.points.saucer} />
      </svg>
      <figcaption style={{ fontSize: 11 }}>
        {since === 0 ? `hit-stop (${hitStop * 1000} ms)` : `+${Math.round(since * 1000)} ms`}
      </figcaption>
    </figure>
  );
}

/** A frame's page: field metres to the page, where it went, and how long after. */
interface View {
  sx(x: number): number;
  sy(y: number, up?: number): number;
  at: { x: number; y: number };
  since: number;
  reducedMotion: boolean;
}

/** The knock-out's shock ring, white spark (not under reduced motion) and inked debris. */
function Burst({ view: { sx, sy, at, since, reducedMotion }, enemy }: { view: View; enemy: Enemy }) {
  const ring = ringAt(enemy, since);
  const spark = reducedMotion ? 0 : flashAt(since, IMPACT_STYLE.spark.seconds);
  const colours = IMPACT_STYLE.colours[enemy];
  const pieces = Array.from({ length: IMPACT_STYLE.debris.burst.count }, (_, k) => pieceAt('burst', 1, k, since));
  return (
    <>
      {ring && (
        <ellipse
          cx={sx(at.x)}
          cy={sy(at.y)}
          rx={ring.radius * SCALE}
          ry={ring.radius * SCALE * 0.5}
          fill="none"
          stroke={css(0xf4efe2)}
          strokeWidth={IMPACT_STYLE.ring.band * ring.radius * SCALE * 0.5}
          opacity={ring.opacity}
        />
      )}
      {spark > 0 && (
        <circle
          cx={sx(at.x)}
          cy={sy(at.y)}
          r={IMPACT_STYLE.spark.radius * SCALE * (0.6 + 0.4 * spark)}
          fill="#fff"
          opacity={spark}
        />
      )}
      {pieces.map(
        (piece, k) =>
          piece && (
            <Lump
              key={k}
              x={sx(at.x + piece.x)}
              y={sy(at.y + piece.y, Math.max(-0.6, piece.up))}
              size={piece.size}
              turn={piece.turn}
              colour={css(colours[k % colours.length])}
            />
          )
      )}
    </>
  );
}

/** The pilot's bubble, drifting off on the core's path, a "!" over it at first. */
function Pilot({ view, plan, flight, bubble }: { view: View; plan: Plan; flight: Flight; bubble: Bubble }) {
  const { sx, sy, since, reducedMotion } = view;
  const at = bubbleSeenAt(plan, { ...flight, t: bubble.t + since }, bubble);
  const y = sy(at.y, 0.2 + 0.35 * since);
  return (
    <>
      <BubbleSide x={sx(at.x)} y={y} turn={reducedMotion ? 0 : since * 34} />
      {since < 1 && (
        <text x={sx(at.x)} y={y - 30} textAnchor="middle" fontSize={20} fontWeight="bold" fill={PAPER}>
          !
        </text>
      )}
    </>
  );
}

/** The knock-out's points, rising (not under reduced motion) and fading where it went. */
function ScorePop({ view: { sx, sy, at, since, reducedMotion }, points }: { view: View; points: number }) {
  const f = since / HUD_STYLE.pop.seconds;
  if (f >= 1) return null;
  const rise = reducedMotion ? 0 : HUD_STYLE.pop.rise * (1 - (1 - f) ** 2);
  return (
    <text
      x={sx(at.x)}
      y={sy(at.y, 0.9) - rise}
      textAnchor="middle"
      fontSize={16}
      fontWeight="bold"
      fill="#ffd36e"
      opacity={f < 0.6 ? 1 : (1 - f) / 0.4}
    >
      +{points}
    </text>
  );
}

export interface KnockOutFramesProps {
  /** Seconds after the knock-out, one frame each. */
  frames: readonly number[];
  /** As under reduced motion: no flash or spark, the pop doesn't rise, the pilot doesn't tumble. */
  reducedMotion?: boolean;
}

export function KnockOutFrames({ frames, reducedMotion = false }: KnockOutFramesProps) {
  const plan = FLIGHT_HOME;
  const { flight, events } = useMemo(() => firstKnockOut(plan), [plan]);
  const out = events.find((event) => event.type === 'knockedOut');
  const bubble = flight.bubbles.at(-1);
  if (out?.type !== 'knockedOut' || !bubble) return null;
  return (
    <div style={{ margin: 16, fontFamily: 'ui-monospace, monospace', color: INK }}>
      <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
        {frames.map((since) => (
          <Frame
            key={since}
            plan={plan}
            flight={flight}
            at={out.at}
            bubble={bubble}
            since={since}
            reducedMotion={reducedMotion}
          />
        ))}
      </div>
      <p style={{ fontSize: 12, marginTop: 8 }}>
        The core says:{' '}
        {events
          .filter(({ type }) => ['debris', 'hitStop', 'scored'].includes(type))
          .map(({ type }) => type)
          .join(', ')}
      </p>
    </div>
  );
}

/** A pilot's bubble beside a live saucer, at the same scale: small, round, see-through, the pilot inside. */
export function BubbleBesideSaucer() {
  const r = FLIGHT_HOME.formation.radius * SCALE;
  return (
    <figure style={{ margin: 16, fontFamily: 'ui-monospace, monospace', color: INK }}>
      <svg width={6 * r} height={3 * r} style={{ background: '#0b0e1c', border: `2px solid ${INK}` }}>
        <SaucerSide x={1.8 * r} y={1.6 * r} tilt={0} plates={4} white={0} />
        <BubbleSide x={4.4 * r} y={1.3 * r} turn={-20} />
      </svg>
      <figcaption style={{ fontSize: 12 }}>
        A live saucer (radius {FLIGHT_HOME.formation.radius} m) and a pilot’s bubble (radius {FLIGHT_HOME.bubble.radius}{' '}
        m)
      </figcaption>
    </figure>
  );
}
