import {
  beamsSeen,
  emitterAt,
  hangarAt,
  isDark,
  launchAt,
  mothershipAt,
  scoopSeenAt,
  type Flight,
  type FlightPlan as Plan,
  type Mothership
} from '@/game/core/realWorld/flight';

/**
 * The mothership (#243) drawn flat, for \`FlightPlan\`'s story: its hull
 * (hatched: shots do nothing to it), the pod-shaped hangar, each emitter
 * (pink while lit, a dot for each ten hits it can still take; dark grey once
 * shot out), its beams (a dashed line while they show where they'll come, a
 * band as wide as what hits while they're on), its small wave's ships, and
 * what the hangar is scooping in. Dev only.
 */

const INK = '#1a1a1a';
const PAPER = '#fbfbf9';
/** The tractor pink, as in the game. */
const BEAM_PINK = '#ff5fa2';

interface Props {
  plan: Plan;
  flight: Flight;
  sx(x: number): number;
  sy(y: number): number;
  /** Pixels a metre. */
  scale: number;
}

interface FightProps extends Props {
  mothership: Mothership;
  /** Its clock: held where it was as it turned away. */
  t: number;
}

/** Its beams: dashed while they show where they'll come, a band as wide as what hits while they're on. */
function Beams({ plan, flight, sx, sy, scale }: Props) {
  return beamsSeen(plan, flight).map(({ emitter, from, to, on }) => (
    <line
      key={emitter}
      x1={sx(from.x)}
      y1={sy(from.y)}
      x2={sx(to.x)}
      y2={sy(to.y)}
      stroke={BEAM_PINK}
      strokeWidth={on ? plan.mothership.beams.width * scale : 2}
      strokeOpacity={on ? 0.6 : 0.8}
      strokeDasharray={on ? undefined : '6 5'}
    />
  ));
}

/** Its hull, hatched, and the hangar's dark mouth with a pale rim. */
function Hull({ plan, mothership, t, sx, sy, scale }: FightProps) {
  const middle = mothership.out?.at ?? mothershipAt(plan, t);
  const hangar = hangarAt(plan, t);
  return (
    <>
      <defs>
        <pattern id="hatch" width={6} height={6} patternUnits="userSpaceOnUse" patternTransform="rotate(45)">
          <line x1={0} y1={0} x2={0} y2={6} stroke={INK} strokeWidth={1} />
        </pattern>
      </defs>
      {plan.mothership.hull.map((part, k) => (
        <circle
          key={k}
          cx={sx(middle.x + part.x)}
          cy={sy(middle.y + part.y)}
          r={part.radius * scale}
          fill="url(#hatch)"
          stroke={INK}
          strokeWidth={1.5}
        />
      ))}
      <rect
        x={sx(hangar.x) - 0.95 * scale}
        y={sy(hangar.y) - 0.3 * scale}
        width={1.9 * scale}
        height={0.6 * scale}
        rx={0.3 * scale}
        fill="#222"
        stroke={PAPER}
        strokeWidth={2}
      />
    </>
  );
}

/** Each emitter: pink with a dot for each ten hits it can still take; shot out, dark with a cross. */
function Emitters({ plan, mothership, t, sx, sy, scale }: FightProps) {
  const { emitter } = plan.mothership;
  return plan.mothership.emitters.map((_, i) => {
    const at = emitterAt(plan, i, t);
    const dark = isDark(plan, mothership, i);
    const left = Math.ceil((emitter.toughness - mothership.emitters[i]) / 10);
    return (
      <g key={i}>
        <circle
          cx={sx(at.x)}
          cy={sy(at.y)}
          r={emitter.radius * scale}
          fill={dark ? '#555' : BEAM_PINK}
          stroke={INK}
          strokeWidth={2}
        />
        <text x={sx(at.x)} y={sy(at.y) + 4} textAnchor="middle" fontSize={10} fill={PAPER}>
          {dark ? '✕' : '●'.repeat(left)}
        </text>
      </g>
    );
  });
}

/** Its small wave's ships diving, and what the hangar is scooping in, a dotted line to it. */
function Comings({ plan, flight, mothership, sx, sy, scale }: FightProps) {
  const rules = plan.mothership;
  const hangar = hangarAt(plan, flight.t);
  const r = rules.launch.radius * scale;
  return (
    <>
      {mothership.launched.map((launch, i) => {
        const at = launchAt(plan, rules, launch, flight.t);
        return at && <ellipse key={i} cx={sx(at.x)} cy={sy(at.y)} rx={r} ry={r * 0.7} fill="#8a93b8" stroke={INK} />;
      })}
      {mothership.scooping.map((scoop, i) => {
        const at = scoopSeenAt(plan, flight, scoop);
        return (
          at && (
            <g key={i}>
              <line
                x1={sx(at.x)}
                y1={sy(at.y)}
                x2={sx(hangar.x)}
                y2={sy(hangar.y)}
                stroke="#6b7bbf"
                strokeDasharray="2 4"
              />
              <circle cx={sx(at.x)} cy={sy(at.y)} r={0.3 * scale} fill="#dbe4ff" stroke="#6b7bbf" />
            </g>
          )
        );
      })}
    </>
  );
}

/** The mothership's fight, drawn flat (none outside it); faded once it's turned away. */
export function MothershipLayer(props: Props) {
  const { mothership } = props.flight;
  if (!mothership) return null;
  const fight = { ...props, mothership, t: mothership.out?.t ?? props.flight.t };
  return (
    <g opacity={mothership.out ? 0.35 : 1}>
      <Beams {...props} />
      <Hull {...fight} />
      <Emitters {...fight} />
      <Comings {...fight} />
    </g>
  );
}
