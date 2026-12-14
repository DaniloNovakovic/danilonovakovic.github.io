import { useCallback, useEffect, useEffectEvent, useRef, useState, type PointerEvent } from 'react';
import { homecomingAt, SONG_BEAT, skipFrom, songTimeAt, type HomecomingMoment } from '@/game/core/homecoming';
import { getMessages } from '@/shared/i18n';
import { installHomecomingDebugHook, type HomecomingDebugState } from './homecomingDebugHook';
import { EndCards, HAND, WelcomeLine } from './HomecomingText';
import { PorchScene } from './PorchScene';
import { saveTrueEnding } from './trueEnding';
import { useHomecomingSong } from './useHomecomingSong';

/** The clock ticks about twelve times a second: the sketchbook's stepped frame rate. */
const TICK_MS = 1000 / 12;
/** A strum's marks stay this long. */
const STRUM_SECONDS = 0.35;
/** The how-to-strum hint shows this long from the song's start. */
const HINT_SECONDS = 8;
const STRUM_KEYS = new Set(['Space', 'KeyF', 'KeyJ', 'ArrowDown', 'ArrowUp']);

const prefersReducedMotion = () =>
  typeof matchMedia === 'function' && matchMedia('(prefers-reduced-motion: reduce)').matches;
const isTouchScreen = () => typeof matchMedia === 'function' && matchMedia('(pointer: coarse)').matches;

/** Seconds since the homecoming began, on the wall clock, and a way to jump it (Skip). */
function useHomecomingClock() {
  const origin = useRef(0);
  const [t, setT] = useState(0);
  useEffect(() => {
    origin.current = performance.now();
    const timer = setInterval(() => setT((performance.now() - origin.current) / 1000), TICK_MS);
    return () => clearInterval(timer);
  }, []);
  const seek = useCallback((to: number) => {
    origin.current = performance.now() - to * 1000;
    setT(to);
  }, []);
  return { t, seek };
}

/** Song on while the timeline says so, from wherever the timeline is. */
function useSongFollows(playing: boolean, t: number, song: ReturnType<typeof useHomecomingSong>) {
  const { play, stop } = song;
  const playFromNow = useEffectEvent(() => play(Math.max(0, songTimeAt(t))));
  useEffect(() => {
    if (!playing) return;
    playFromNow();
    return stop;
  }, [playing, stop]);
}

/** Once it's done (the credits finished or skipped): the true-ending flag, then home. Exactly once. */
function useFinish(done: boolean, onDone: () => void) {
  const finished = useRef(false);
  useEffect(() => {
    if (!done || finished.current) return;
    finished.current = true;
    saveTrueEnding();
    onDone();
  }, [done, onDone]);
}

const onAButton = (target: EventTarget | null) => target instanceof Element && !!target.closest('button');

/** `Esc` skips; Space, F, J or the up and down arrows strum along. A focused button keeps its own keys. */
function useHomecomingKeys(onSkip: () => void, onStrum: () => void) {
  const onKey = useEffectEvent((event: KeyboardEvent) => {
    if (event.code === 'Escape' || event.key === 'Escape') {
      event.preventDefault();
      onSkip();
      return;
    }
    if (!STRUM_KEYS.has(event.code) || event.repeat || onAButton(event.target)) return;
    event.preventDefault();
    onStrum();
  });
  useEffect(() => {
    const listen = (event: KeyboardEvent) => onKey(event);
    window.addEventListener('keydown', listen);
    return () => window.removeEventListener('keydown', listen);
  }, []);
}

/** Dev only: `window.__homecomingDebug`, reading the latest of everything. */
function useDebugHook(
  read: () => HomecomingDebugState,
  seek: (t: number) => void,
  skip: () => void,
  strum: () => void
) {
  const state = useEffectEvent(read);
  const seekTo = useEffectEvent(seek);
  const skipOn = useEffectEvent(skip);
  const strumOnce = useEffectEvent(strum);
  useEffect(() => {
    if (!import.meta.env.DEV) return;
    return installHomecomingDebugHook({
      state: () => state(),
      seek: (t) => seekTo(t),
      skip: () => skipOn(),
      strum: () => strumOnce()
    });
  }, []);
}

/** The strumming hand keeps the beat while the song plays; still, down, otherwise. */
const handUpAt = (moment: HomecomingMoment, t: number) =>
  moment.song && Math.floor(songTimeAt(t) / SONG_BEAT) % 2 === 1;

/** The how-to-strum hint, for a few seconds as the song starts. */
function StrumHint({ t }: { t: number }) {
  const text = getMessages().gameShell.homecoming;
  const since = songTimeAt(t);
  if (since < 0 || since > HINT_SECONDS) return null;
  return (
    <p className="pointer-events-none absolute inset-x-4 bottom-[max(1rem,env(safe-area-inset-bottom))] text-center text-sm text-[#fff6e6] [text-shadow:0_1px_3px_rgba(40,20,30,0.7)]">
      {isTouchScreen() ? text.hintTouch : text.hintKeys}
    </p>
  );
}

/**
 * The homecoming (OB6, #318), the true ending: the porch at dusk, the song,
 * the credits, and home to the portfolio with the true-ending flag saved. It
 * begins on warm white (where the flight's `earthInView` left off) and plays
 * itself; strumming along is optional and never wrong. Skip or `Esc` jumps to
 * the thanks, and from there to the end.
 */
export function Homecoming({ onDone }: { onDone: () => void }) {
  const text = getMessages().gameShell.homecoming;
  const { t, seek } = useHomecomingClock();
  const moment = homecomingAt(t);
  const song = useHomecomingSong();
  const [still] = useState(prefersReducedMotion);
  const [strummedAt, setStrummedAt] = useState(-Infinity);
  const strums = useRef(0);

  useSongFollows(moment.song, t, song);
  useFinish(moment.phase === 'done', onDone);

  const skip = () => seek(skipFrom(t));
  const strum = () => {
    song.strum();
    strums.current += 1;
    setStrummedAt(t);
  };
  useHomecomingKeys(skip, strum);
  useDebugHook(() => ({ ...moment, t, strums: strums.current }), seek, skip, strum);

  const tap = (event: PointerEvent) => {
    if (!onAButton(event.target)) strum();
  };

  return (
    <div
      role="application"
      aria-label={text.label}
      data-testid="homecoming"
      onPointerDown={tap}
      className="fixed inset-0 z-[90] select-none overflow-hidden bg-[#2a2030]"
    >
      <div className={`absolute inset-0 ${still ? '' : 'homecoming-sway'}`}>
        <PorchScene
          wifeTurned={moment.wifeTurned}
          cicka={moment.cicka}
          handUp={handUpAt(moment, t)}
          strummed={t - strummedAt < STRUM_SECONDS}
          dim={moment.dim}
        />
      </div>
      <WelcomeLine opacity={moment.line} text={text.line} />
      {moment.song && <StrumHint t={t} />}
      <EndCards moment={moment} text={text} still={still} />
      <div
        aria-hidden="true"
        style={{ opacity: moment.white, transitionDuration: `${TICK_MS}ms` }}
        className="pointer-events-none absolute inset-0 bg-[#fff6e8] transition-opacity ease-linear"
      />
      <button
        type="button"
        onClick={skip}
        style={{ fontFamily: HAND }}
        className="absolute right-[max(1rem,env(safe-area-inset-right))] top-[max(1rem,env(safe-area-inset-top))] rounded px-3 py-1 text-base text-[#fff6e6] opacity-70 [text-shadow:0_1px_3px_rgba(40,20,30,0.7)] hover:opacity-100 focus-visible:opacity-100 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#fff6e6]"
      >
        {text.skip} ›
      </button>
    </div>
  );
}
