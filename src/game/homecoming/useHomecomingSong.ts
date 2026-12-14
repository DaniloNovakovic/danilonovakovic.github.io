import { useCallback, useEffect, useRef } from 'react';
import { chordAt, songEvents, type SongEvent } from '@/game/core/homecoming';
import { GUITAR_STRINGS, useGuitarSynth } from '@/game/scenes/hobbies/overlays/music/useGuitarSynth';

const EVENTS = songEvents();
/** Notes are put on the audio clock this far ahead, a tick at a time. */
const LOOKAHEAD_SECONDS = 0.4;
const TICK_MS = 100;

/**
 * The porch song (#318) on the hobby guitar's voice, scheduled on the audio
 * clock a little ahead at a time, so Skip only lets the last few notes ring.
 * `strum` rings the chord playing now (the home chord outside the song): no
 * strum is ever wrong. Without Web Audio it all stays quiet; the scene still plays.
 */
export function useHomecomingSong() {
  const { pluck, strumShape, silence, audioNow } = useGuitarSynth();
  const timer = useRef<ReturnType<typeof setInterval> | null>(null);
  /** The audio-clock time of the song's start, while it plays. */
  const base = useRef<number | null>(null);
  const strums = useRef(0);

  const schedule = useCallback(
    (event: SongEvent, at: number) => {
      if (event.kind === 'strum') return strumShape(event.frets, 'down', false, false, at);
      const spec = GUITAR_STRINGS[event.string];
      if (spec) pluck(spec, event.velocity, { fret: event.fret }, at);
    },
    [pluck, strumShape]
  );

  const halt = useCallback(() => {
    if (timer.current) clearInterval(timer.current);
    timer.current = null;
    base.current = null;
  }, []);

  /** Play from `from` seconds into the song. */
  const play = useCallback(
    (from: number) => {
      halt();
      const now = audioNow();
      if (now === null) return;
      const start = now - from;
      base.current = start;
      let next = EVENTS.findIndex(({ at }) => at >= from);
      const tick = () => {
        const until = (audioNow() ?? 0) - start + LOOKAHEAD_SECONDS;
        while (next >= 0 && next < EVENTS.length && EVENTS[next]!.at <= until) {
          schedule(EVENTS[next]!, start + EVENTS[next]!.at);
          next++;
        }
      };
      tick();
      timer.current = setInterval(tick, TICK_MS);
    },
    [audioNow, halt, schedule]
  );

  /** Stop the song, letting nothing more ring. */
  const stop = useCallback(() => {
    halt();
    silence();
  }, [halt, silence]);

  /** One strum along, down and up in turn. */
  const strum = useCallback(() => {
    const now = audioNow();
    const songT = base.current === null || now === null ? -1 : now - base.current;
    strumShape(chordAt(songT).frets, strums.current++ % 2 === 0 ? 'down' : 'up', false);
  }, [audioNow, strumShape]);

  useEffect(() => halt, [halt]);

  return { play, stop, strum };
}
