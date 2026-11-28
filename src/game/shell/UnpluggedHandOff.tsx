import { useEffect, useId, useMemo, useRef, type CSSProperties } from 'react';
import type { ScreenCrack } from '@/game/bridge/store';
import { UNPLUGGED_TEXT } from '@/game/core/console';
import { CrackMarks } from './ScreenDamageLayer';
import { drawImpactCrack, shatterShards } from './screenCracks';

/**
 * The screen has shattered into black. With motion, the pieces of the page
 * break along the last crack and fall away (nearest the last smash first),
 * every crack so far going down with them, and the words fade in; without, it
 * is a cut. Never a flash. From here there is no way out (out-of-bounds.md,
 * pillar 4): the only button is Wake up, and its click is the gesture the
 * browser needs for fullscreen and pointer lock (ADR-0007).
 */
export function UnpluggedHandOff({ onWakeUp, cracks }: { onWakeUp: () => void; cracks: readonly ScreenCrack[] }) {
  const button = useRef<HTMLButtonElement>(null);
  useEffect(() => {
    button.current?.focus();
  }, []);

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="unplugged-title"
      data-testid="unplugged-hand-off"
      className="fixed inset-0 z-[75] flex items-center justify-center bg-[#050505] px-4"
    >
      <ShatteredScreen cracks={cracks.length > 0 ? cracks : [{ x: 0.5, y: 0.5, seed: 1 }]} />
      <div className="relative flex max-w-md flex-col items-center gap-4 text-center motion-safe:animate-[unplugged-fade_1200ms_ease-out_1400ms_both]">
        <h2 id="unplugged-title" className="text-xs font-bold uppercase tracking-[0.5em] text-[#8a8a8a]">
          {UNPLUGGED_TEXT.title}
        </h2>
        {UNPLUGGED_TEXT.lines.map((line) => (
          <p key={line} className="font-mono text-base text-[#d8d4ca] sm:text-lg">
            {line}
          </p>
        ))}
        <button
          ref={button}
          type="button"
          onClick={onWakeUp}
          className="mt-4 rounded border-2 border-[#d8d4ca] px-4 py-2 text-sm font-bold uppercase tracking-wider text-[#d8d4ca] hover:bg-[#d8d4ca] hover:text-[#050505] focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-[#d8d4ca]"
        >
          {UNPLUGGED_TEXT.wakeUp}
        </button>
      </div>
    </div>
  );
}

/** The shattered page, falling away piece by piece, its cracks with it. Drawn only with motion. */
function ShatteredScreen({ cracks }: { cracks: readonly ScreenCrack[] }) {
  const id = useId();
  const { width, height } = { width: window.innerWidth, height: window.innerHeight };
  const { shards, drawings } = useMemo(() => {
    const viewport = { width, height };
    return {
      shards: shatterShards(cracks.at(-1)!, viewport),
      drawings: cracks.map((crack) => drawImpactCrack(crack, viewport))
    };
  }, [cracks, width, height]);
  return (
    <svg
      aria-hidden="true"
      focusable="false"
      data-testid="screen-shards"
      className="pointer-events-none absolute inset-0 h-full w-full select-none motion-reduce:hidden"
      viewBox={`0 0 ${width} ${height}`}
      preserveAspectRatio="none"
    >
      <defs>
        <g id={`${id}-cracks`}>
          <CrackMarks drawings={drawings} />
        </g>
        {shards.map((shard, i) => (
          <clipPath key={i} id={`${id}-shard-${i}`}>
            <polygon points={shard.points} />
          </clipPath>
        ))}
      </defs>
      {shards.map((shard, i) => (
        <g
          key={i}
          className="screen-shard"
          style={
            {
              '--shard-drift-x': `${shard.driftX}px`,
              '--shard-turn': `${shard.turn}deg`,
              transformOrigin: `${shard.center.x}px ${shard.center.y}px`,
              animationDelay: `${shard.delayMs}ms`
            } as CSSProperties
          }
        >
          <polygon points={shard.points} fill="#f4f1ea" stroke="#1a1a1a" strokeWidth={1.2} strokeLinejoin="round" />
          <use href={`#${id}-cracks`} clipPath={`url(#${id}-shard-${i})`} />
        </g>
      ))}
    </svg>
  );
}
