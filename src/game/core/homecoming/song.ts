/**
 * The porch song (OB6, #318): an original fingerpicked tune in G major, on the
 * hobby room's guitar voice. 80 bpm in four, so a bar is 3 s: two bars of
 * intro, an eight-bar verse, an eight-bar lift, a four-bar ending, and the
 * last chord left to ring. About 70 s.
 *
 * Plain data and pure functions: the view schedules these on the audio clock,
 * and asks `chordAt` what a strum should ring, so no strum is ever wrong.
 *
 * Strings count from 0, the high E, to 5, the low E (the hobby guitar's
 * order); frets are semitones above the open string, `null` a muted string.
 */
export type Frets = readonly (number | null)[];

interface Chord {
  /** The whole shape, high E to low E, for a strum. */
  frets: Frets;
  /** The bass note on beat one: [string, fret]. */
  bass: readonly [number, number];
  /** The other bass note, on beat three. */
  alt: readonly [number, number];
}

const CHORDS = {
  G: { frets: [3, 0, 0, 0, 2, 3], bass: [5, 3], alt: [3, 0] },
  Em: { frets: [0, 0, 0, 2, 2, 0], bass: [5, 0], alt: [3, 2] },
  C: { frets: [0, 1, 0, 2, 3, null], bass: [4, 3], alt: [5, 3] },
  Cmaj7: { frets: [0, 0, 0, 2, 3, null], bass: [4, 3], alt: [3, 2] },
  D: { frets: [2, 3, 2, 0, null, null], bass: [3, 0], alt: [4, 0] },
  Bm: { frets: [2, 3, 4, 4, 2, null], bass: [4, 2], alt: [3, 4] }
} as const satisfies Record<string, Chord>;

export type ChordName = keyof typeof CHORDS;

const BEAT = 60 / 80;
const BAR_BEATS = 4;
const BAR = BEAT * BAR_BEATS;

/** Each bar's chords; two in a bar split it in half. */
const BARS: readonly (readonly ChordName[])[] = [
  // Intro.
  ['G'],
  ['Cmaj7'],
  // Verse.
  ['G'],
  ['Em'],
  ['C'],
  ['D'],
  ['G'],
  ['Em'],
  ['C', 'D'],
  ['G'],
  // The lift.
  ['C'],
  ['D'],
  ['Bm'],
  ['Em'],
  ['C'],
  ['D'],
  ['G'],
  ['G'],
  // The ending.
  ['G'],
  ['C'],
  ['G', 'D'],
  ['G']
];

/** The tune, bar by bar from the verse on: [beat in the bar, pitch (MIDI), beats held]. */
type Phrase = readonly (readonly [number, number, number])[];
const B4 = 71;
const A4 = 69;
const G4 = 67;
const FS4 = 66;
const E4 = 64;
const C5 = 72;
const D5 = 74;
const E5 = 76;

const MELODY: readonly Phrase[] = [
  // Verse.
  [
    [0, B4, 1.5],
    [1.5, D5, 0.5],
    [2, B4, 1],
    [3, A4, 1]
  ],
  [
    [0, G4, 1.5],
    [1.5, E4, 0.5],
    [2, G4, 2]
  ],
  [
    [0, G4, 1],
    [1, A4, 1],
    [2, B4, 1],
    [3, C5, 1]
  ],
  [
    [0, A4, 3],
    [3, FS4, 1]
  ],
  [
    [0, B4, 1.5],
    [1.5, D5, 0.5],
    [2, E5, 1],
    [3, D5, 1]
  ],
  [
    [0, B4, 1.5],
    [1.5, A4, 0.5],
    [2, G4, 2]
  ],
  [
    [0, E4, 1],
    [1, G4, 1],
    [2, A4, 1],
    [3, FS4, 1]
  ],
  [[0, G4, 4]],
  // The lift.
  [
    [0, E5, 2],
    [2, D5, 1],
    [3, C5, 1]
  ],
  [
    [0, D5, 2],
    [2, A4, 2]
  ],
  [
    [0, B4, 2],
    [2, A4, 1],
    [3, FS4, 1]
  ],
  [[0, G4, 3]],
  [
    [0, E5, 1.5],
    [1.5, D5, 0.5],
    [2, C5, 1],
    [3, E5, 1]
  ],
  [
    [0, D5, 2],
    [2, C5, 1],
    [3, A4, 1]
  ],
  [
    [0, B4, 2],
    [2, A4, 1],
    [3, G4, 1]
  ],
  [],
  // The ending.
  [
    [0, B4, 2],
    [2, A4, 2]
  ],
  [
    [0, G4, 1],
    [1, E4, 1],
    [2, G4, 2]
  ],
  [
    [0, A4, 2],
    [2, FS4, 2]
  ],
  []
];
const INTRO_BARS = 2;

/** The last chord rings this long after the last bar. */
const RING_OUT = 4;
/** The whole song, the last chord's ring included. */
export const SONG_SECONDS = BARS.length * BAR + RING_OUT;

export type SongEvent =
  | { at: number; kind: 'pluck'; string: number; fret: number; velocity: number }
  | { at: number; kind: 'strum'; frets: Frets; velocity: number };

/** The melody sits on the high E string: one string, so each note stops the one before, legato. */
const MELODY_STRING = 0;
const OPEN_HIGH_E = E4;

/** The chord sounding `beat` beats into bar `bar`. */
function chordOfBar(bar: readonly ChordName[], beat: number): ChordName {
  const half = Math.min(bar.length - 1, Math.floor((beat / BAR_BEATS) * bar.length));
  return bar[half] ?? 'G';
}

/** Whether a chord starts on this beat of the bar (beat one, or the half of a split bar). */
const chordStartsOn = (bar: readonly ChordName[], beat: number) =>
  beat === 0 || (bar.length > 1 && beat === BAR_BEATS / 2);

/**
 * One eighth of the picking pattern: the bass on one and three (the root when
 * a chord starts, else the other bass), the G and B strings between.
 */
function pickedEighth(bar: readonly ChordName[], eighth: number, at: number): SongEvent | null {
  const beat = eighth / 2;
  const chord = CHORDS[chordOfBar(bar, beat)];
  if (eighth % 4 === 0) {
    const [string, fret] = chordStartsOn(bar, beat) ? chord.bass : chord.alt;
    return { at, kind: 'pluck', string, fret, velocity: 0.62 };
  }
  const string = eighth % 2 === 0 ? 1 : 2;
  const fret = chord.frets[string];
  if (fret === null || fret === undefined) return null;
  return { at, kind: 'pluck', string, fret, velocity: eighth % 2 === 0 ? 0.42 : 0.36 };
}

function pickedBar(bar: readonly ChordName[], start: number): SongEvent[] {
  const events: SongEvent[] = [];
  for (let eighth = 0; eighth < BAR_BEATS * 2; eighth++) {
    const event = pickedEighth(bar, eighth, start + (eighth * BEAT) / 2);
    if (event) events.push(event);
  }
  return events;
}

const melodyBar = (phrase: Phrase, start: number): SongEvent[] =>
  phrase.map(([beat, pitch]) => ({
    at: start + beat * BEAT,
    kind: 'pluck',
    string: MELODY_STRING,
    fret: pitch - OPEN_HIGH_E,
    velocity: 0.88
  }));

/** The song, every pluck and the closing strum, in time order (seconds from its start). */
export function songEvents(): SongEvent[] {
  const events = BARS.flatMap((bar, index) => {
    const start = index * BAR;
    const isLast = index === BARS.length - 1;
    // The last bar is one slow, soft strum of the home chord, left to ring.
    if (isLast) return [{ at: start, kind: 'strum', frets: CHORDS.G.frets, velocity: 0.7 } satisfies SongEvent];
    return [...pickedBar(bar, start), ...melodyBar(MELODY[index - INTRO_BARS] ?? [], start)];
  });
  return events.sort((a, b) => a.at - b.at);
}

/**
 * What a strum rings `seconds` into the song: the chord playing then, so a
 * strum along is never wrong. Before or after the song, the home chord, G.
 */
export function chordAt(seconds: number): { name: ChordName; frets: Frets } {
  const index = Math.floor(seconds / BAR);
  const bar = BARS[index];
  if (seconds < 0 || !bar) return { name: 'G', frets: CHORDS.G.frets };
  const name = chordOfBar(bar, (seconds - index * BAR) / BEAT);
  return { name, frets: CHORDS[name].frets };
}

/** Seconds per beat, for the view's strumming hand to keep time. */
export const SONG_BEAT = BEAT;
