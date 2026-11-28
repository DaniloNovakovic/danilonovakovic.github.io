import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import type { RefObject } from 'react';
import { cn } from '@/shared/ui/utils';
import './playerDoodle.css';

const INK = '#1a1a1a';
const PAPER = '#fbfbf9';

/**
 * Flips true once the visitor has scrolled (or landed scrolled) and the element
 * is on screen, so the wave plays as they start moving down the page rather than
 * unseen during load.
 */
function useWaveCue<T extends Element>() {
  const ref = useRef<T>(null);
  // Without IntersectionObserver there's no way to know when he's seen, so he just plays.
  const [cued, setCued] = useState(() => typeof IntersectionObserver === 'undefined');

  useEffect(() => {
    const node = ref.current;
    if (!node || cued) return;
    let visible = false;
    // Landing mid-page (restored scroll, anchor link) counts as having scrolled.
    let scrolled = window.scrollY > 0;
    const check = () => {
      if (visible && scrolled) setCued(true);
    };
    const onScroll = () => {
      scrolled = true;
      check();
    };
    const observer = new IntersectionObserver(
      ([entry]) => {
        visible = entry?.isIntersecting ?? false;
        check();
      },
      { threshold: 0.6 }
    );
    observer.observe(node);
    window.addEventListener('scroll', onScroll, { once: true, passive: true });
    return () => {
      observer.disconnect();
      window.removeEventListener('scroll', onScroll);
    };
  }, [cued]);

  return [ref, cued] as const;
}

/**
 * Face offsets (doodle units). At rest (no pointer yet) he faces right, offset
 * 0. Looking at the pointer swings around the face-on offset: full right lands
 * back on the resting profile, full left mirrors it.
 */
const FACE_ON_X = -4.5;
const LOOK_SWING_X = 4.5;
const LOOK_VERTICAL = 3;
/** Pointer distance (px) at which he looks fully that way; closer reads as a smaller glance. */
const LOOK_FULL_AT = 240;
/**
 * How far the gaze must lean sideways (of LOOK_SWING_X) before he turns to that
 * profile and the glasses' temple switches ears; in between he faces you.
 */
const PROFILE_FROM = 1 / 3;
/** Head centre in the 48x65 viewBox. */
const HEAD = { x: 24, y: 16 };

/**
 * Slides the face toward the pointer by writing `--look-x` / `--look-y` on the
 * SVG (no re-render per move). Skipped on touch-only devices and under reduced
 * motion, where he just keeps facing right.
 */
function useLookAtPointer(ref: RefObject<SVGSVGElement | null>) {
  useEffect(() => {
    const node = ref.current;
    if (!node || typeof window.matchMedia !== 'function') return;
    const canLook = window.matchMedia('(hover: hover) and (prefers-reduced-motion: no-preference)');
    if (!canLook.matches) return;

    let frame = 0;
    let pointer = { x: 0, y: 0 };
    const update = () => {
      frame = 0;
      const toScreen = node.getScreenCTM();
      if (!toScreen) return;
      const head = new DOMPoint(HEAD.x, HEAD.y).matrixTransform(toScreen);
      const dx = pointer.x - head.x;
      const dy = pointer.y - head.y;
      const distance = Math.hypot(dx, dy) || 1;
      const reach = Math.min(1, distance / LOOK_FULL_AT);
      const sideways = (dx / distance) * reach;
      const x = FACE_ON_X + sideways * LOOK_SWING_X;
      const y = (dy / distance) * reach * LOOK_VERTICAL;
      node.style.setProperty('--look-x', `${x.toFixed(2)}px`);
      node.style.setProperty('--look-y', `${y.toFixed(2)}px`);
      node.dataset.facing = sideways > PROFILE_FROM ? 'right' : sideways < -PROFILE_FROM ? 'left' : 'front';
    };
    const onMove = (event: PointerEvent) => {
      pointer = { x: event.clientX, y: event.clientY };
      if (!frame) frame = requestAnimationFrame(update);
    };

    window.addEventListener('pointermove', onMove, { passive: true });
    return () => {
      window.removeEventListener('pointermove', onMove);
      if (frame) cancelAnimationFrame(frame);
    };
  }, [ref]);
}

/** Hip-knee-foot polyline for one leg, from the game's `LegPose` numbers (see TextureGenerator `drawLeg`). */
function legPoints(hipX: number, foot: number, lift = 0, knee = 0): string {
  const footX = hipX + foot;
  const footY = 60 - lift;
  return `${hipX},45 ${(hipX + footX) / 2 + knee},${(45 + footY) / 2} ${footX},${footY}`;
}

/** The game's `WALK_POSES` and `RUN_POSES` legs (back hip 18, front hip 30), one frame per 90ms sketch tick. */
const WALK_STRIDES = [
  [legPoints(18, -5), legPoints(30, 5)],
  [legPoints(18, 1, 4, 3), legPoints(30, 0)],
  [legPoints(18, 5), legPoints(30, -5)],
  [legPoints(18, 0), legPoints(30, 1, 4, 3)]
] as const;
const RUN_STRIDES = [
  [legPoints(18, -9, 1, -1), legPoints(30, 8, 0, 1)],
  [legPoints(18, 4, 7, 7), legPoints(30, -7, 6, -3)],
  [legPoints(18, 8, 0, 1), legPoints(30, -9, 1, -1)],
  [legPoints(18, -7, 6, -3), legPoints(30, 4, 7, 7)]
] as const;
/** `SIDE_VIEW_WALK_SPEED`: doodle units per second; the game draws him at 1 unit = 1px. */
const WALK_SPEED = 300;
/** Right edge of the drawing (glasses temple) plus a hair, so "off-screen" really is. */
const DRAWING_RIGHT = 42;
/** How far past "just off-screen" the sneak-out leaves him (keep in step with `player-doodle-sneak-out`). */
const SNEAK_OUT_DISTANCE = 50;

type Phase = 'resting' | 'offstage' | 'sneaking' | 'walking' | 'waving';

const NEXT_PHASE: Record<string, Phase> = {
  'player-doodle-sneak-out': 'walking',
  'player-doodle-walk-in': 'waving'
};

function prefersReducedMotion() {
  return typeof window.matchMedia === 'function' && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
}

function Strides({ frames, kind }: { frames: readonly (readonly [string, string])[]; kind: 'walk' | 'run' }) {
  return frames.map(([back, front], index) => (
    <g key={index} className={`player-doodle-stride player-doodle-${kind} player-doodle-frame-${index}`}>
      <polyline points={back} />
      <polyline points={front} />
    </g>
  ));
}

/**
 * The game's player doodle (idle pose, glasses on) as SVG, so the static page
 * can show it without loading Phaser. Mirrors `drawPlayer` in
 * `src/game/sharedSceneRuntime/textures/TextureGenerator.ts`; keep the two in step.
 * Static-page only extras (the game sprite has neither): an arm that waves once
 * when the visitor first scrolls to it, then drops; a face that follows the
 * pointer; and a shy face on hover. With `sneaksIn`, he waits off-screen, peeks
 * in from the left edge, clambers out, and walks over before waving, to see
 * the visitor out; `onSneakOut` fires as he sets off, so the page can tear his
 * About Me photo.
 */
export function PlayerDoodle({
  className,
  sneaksIn = false,
  onSneakOut
}: {
  className?: string;
  sneaksIn?: boolean;
  onSneakOut?: () => void;
}) {
  const [ref, cued] = useWaveCue<SVGSVGElement>();
  useLookAtPointer(ref);
  const [entrance, setEntrance] = useState<Phase | null>(null);

  const willSneak = sneaksIn && !prefersReducedMotion();
  const phase: Phase = !cued ? (willSneak ? 'offstage' : 'resting') : willSneak ? (entrance ?? 'sneaking') : 'waving';

  // Measure the way to the screen's left edge, and walk back at the game's walk speed, whatever the viewport.
  useLayoutEffect(() => {
    const node = ref.current;
    const toScreen = node?.getScreenCTM();
    if (phase !== 'sneaking' || !node || !toScreen) return;
    const offscreen = -(node.getBoundingClientRect().left / toScreen.a + DRAWING_RIGHT);
    const walkFrom = offscreen + SNEAK_OUT_DISTANCE;
    node.style.setProperty('--offscreen', `${offscreen.toFixed(1)}px`);
    node.style.setProperty('--walk-from', `${walkFrom.toFixed(1)}px`);
    node.style.setProperty('--walk-duration', `${Math.round((Math.max(0, -walkFrom) / WALK_SPEED) * 1000)}ms`);
  }, [phase, ref]);

  // He's climbing out of the About Me photo, which is left torn.
  useEffect(() => {
    if (phase === 'sneaking') onSneakOut?.();
  }, [phase, onSneakOut]);

  return (
    <svg
      ref={ref}
      viewBox="0 0 48 65"
      overflow="visible"
      className={cn('player-doodle', className)}
      data-phase={phase}
      onAnimationEnd={(event) => {
        const next = NEXT_PHASE[event.animationName];
        if (next) setEntrance(next);
      }}
      aria-hidden
    >
      <g className="player-doodle-runner">
        <ellipse cx={24} cy={60} rx={10} ry={3} fill="#000" fillOpacity={0.1} />
        <g className="player-doodle-bob">
          <g fill="none" stroke={INK} strokeWidth={3} strokeLinejoin="round" strokeLinecap="round">
            <g className="player-doodle-legs">
              <line x1={18} y1={45} x2={18} y2={60} />
              <line x1={30} y1={45} x2={30} y2={60} />
            </g>
            <g className="player-doodle-scramble">
              <Strides frames={RUN_STRIDES} kind="run" />
            </g>
            <Strides frames={WALK_STRIDES} kind="walk" />
          </g>
          <g fill={PAPER} stroke={INK} strokeWidth={3} strokeLinejoin="round">
            <rect x={8} y={28} width={8} height={16} />
            <rect x={14} y={24} width={20} height={22} />
            <circle cx={24} cy={16} r={12} />
          </g>
          <line
            className="player-doodle-arm"
            x1={34}
            y1={29}
            x2={42}
            y2={18}
            stroke={INK}
            strokeWidth={3}
            strokeLinecap="round"
          />
          <g className="player-doodle-blush" fill="#f2a7a0">
            <ellipse cx={22} cy={21} rx={3} ry={1.6} />
            <ellipse cx={32} cy={21} rx={3} ry={1.6} />
          </g>
          <g className="player-doodle-face">
            <g fill={INK}>
              <circle cx={26} cy={14} r={2} />
              <circle cx={32} cy={14} r={2} />
            </g>
            <g fill="none" stroke={INK} strokeWidth={2} strokeLinecap="round">
              <circle cx={26} cy={14} r={4} />
              <circle cx={32} cy={14} r={4} />
              <line x1={28} y1={14} x2={30} y2={14} />
              <line className="player-doodle-temple-right" x1={22} y1={13} x2={18} y2={12} />
              <line className="player-doodle-temple-left" x1={36} y1={13} x2={40} y2={12} />
            </g>
          </g>
          <g className="player-doodle-fluster" fill="none" stroke={INK} strokeWidth={1.5} strokeLinecap="round">
            <line x1={38} y1={4} x2={41} y2={1} />
            <line x1={40} y1={8} x2={44} y2={7} />
          </g>
        </g>
      </g>
    </svg>
  );
}
