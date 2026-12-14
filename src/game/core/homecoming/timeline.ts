import { SONG_SECONDS } from './song';

/**
 * The homecoming (OB6, #318), the true ending, on one clock: seconds since the
 * porch began to show through the warm white. The view draws whatever
 * `homecomingAt` says; nothing here knows about React or the audio clock.
 *
 * The white lifts, the line appears in handwriting, she turns, Cicka pads
 * over, the song plays itself through, the light dims, "Thank you for
 * playing.", the credits, the dedication, and back to the portfolio.
 */
export const HOMECOMING_TIMES = {
  /** The warm white lifts off the porch over this long. */
  whiteLifts: 3,
  /** "Welcome back... we missed you.": in, held, out. */
  line: { from: 3.5, to: 11 },
  /** She turns toward him. */
  wifeTurns: 4.5,
  /** Cicka pads over from the far end of the porch and settles. */
  cicka: { from: 5, to: 9 },
  /** The song's first note. */
  songStarts: 6,
  /** The light dims after the song's last chord, over this long. */
  dims: 4,
  /** "Thank you for playing." alone, then the credits. */
  thanks: 5,
  /** The credits, ending on the dedication, which holds a while before the way home. */
  credits: 22,
  dedicationHolds: 7
} as const;

const T = HOMECOMING_TIMES;
const SONG_ENDS = T.songStarts + SONG_SECONDS;
/** When "Thank you for playing." appears: the song done and the light dimmed. */
export const THANKS_AT = SONG_ENDS + T.dims;
const CREDITS_AT = THANKS_AT + T.thanks;
/** The end: the flag is saved and the portfolio comes back. */
export const HOMECOMING_ENDS = CREDITS_AT + T.credits + T.dedicationHolds;

export type HomecomingPhase = 'arriving' | 'together' | 'thanks' | 'credits' | 'done';

export interface HomecomingMoment {
  phase: HomecomingPhase;
  /** How much of the warm white still covers the porch: 1 at first, 0 once it has lifted. */
  white: number;
  /** The handwritten line's opacity, 0..1. */
  line: number;
  wifeTurned: boolean;
  /** How far Cicka has come over: 0 at the far end, 1 settled beside him. */
  cicka: number;
  /** The song is playing (strumming joins it; outside it, a strum rings the home chord). */
  song: boolean;
  /** How far the light has dimmed: 0 dusk, 1 the porch gone dark. */
  dim: number;
  /** How far the credits have rolled, 0..1 (0 before they start). */
  credits: number;
}

const clamp01 = (value: number) => Math.min(1, Math.max(0, value));
/** 0 before `from`, 1 after `from + span`, linear between. */
const ramp = (t: number, from: number, span: number) => clamp01((t - from) / span);

function phaseAt(t: number): HomecomingPhase {
  if (t >= HOMECOMING_ENDS) return 'done';
  if (t >= CREDITS_AT) return 'credits';
  if (t >= THANKS_AT) return 'thanks';
  return t >= T.whiteLifts ? 'together' : 'arriving';
}

/** The line fades in over a second, holds, and fades out over the last second. */
const lineAt = (t: number) => Math.min(ramp(t, T.line.from, 1), 1 - ramp(t, T.line.to - 1, 1));

/** The scene `t` seconds into the homecoming. */
export function homecomingAt(t: number): HomecomingMoment {
  return {
    phase: phaseAt(t),
    white: 1 - ramp(t, 0, T.whiteLifts),
    line: lineAt(t),
    wifeTurned: t >= T.wifeTurns,
    cicka: ramp(t, T.cicka.from, T.cicka.to - T.cicka.from),
    song: t >= T.songStarts && t < SONG_ENDS,
    dim: ramp(t, SONG_ENDS, T.dims),
    credits: ramp(t, CREDITS_AT, T.credits)
  };
}

/** Seconds into the song at `t` seconds into the homecoming (negative before it starts). */
export const songTimeAt = (t: number) => t - T.songStarts;

/**
 * Skip (or `Esc`) at `t`: before the thanks, straight to "Thank you for
 * playing." (the song stops, the light is down); from there on, the end.
 */
export const skipFrom = (t: number) => (t < THANKS_AT ? THANKS_AT : HOMECOMING_ENDS);
