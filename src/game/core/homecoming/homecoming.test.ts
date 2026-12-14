import { describe, expect, it } from 'vitest';
import {
  chordAt,
  homecomingAt,
  HOMECOMING_ENDS,
  HOMECOMING_TIMES,
  skipFrom,
  songEvents,
  songTimeAt,
  SONG_SECONDS,
  THANKS_AT
} from '.';

/** Pitch classes of G major: G A B C D E F#. */
const G_MAJOR = new Set([7, 9, 11, 0, 2, 4, 6]);
/** Open strings, high E to low E, as MIDI pitches. */
const OPEN = [64, 59, 55, 50, 45, 40];

const T = HOMECOMING_TIMES;

describe('the homecoming timeline', () => {
  it('fades in from warm white, then the line, she turns, Cicka comes over, the song plays', () => {
    expect(homecomingAt(0)).toMatchObject({ phase: 'arriving', white: 1, line: 0, wifeTurned: false, cicka: 0 });
    expect(homecomingAt(T.whiteLifts).white).toBe(0);
    expect(homecomingAt(T.line.from + 2).line).toBe(1);
    expect(homecomingAt(T.wifeTurns + 0.1).wifeTurned).toBe(true);
    expect(homecomingAt(T.cicka.to).cicka).toBe(1);
    expect(homecomingAt(T.songStarts + 1)).toMatchObject({ phase: 'together', song: true, dim: 0 });
    expect(homecomingAt(T.line.to + 0.1).line).toBe(0);
  });

  it('dims after the song, then thanks, credits, and the end', () => {
    const songEnds = T.songStarts + SONG_SECONDS;
    expect(homecomingAt(songEnds - 0.1).song).toBe(true);
    expect(homecomingAt(songEnds + T.dims / 2)).toMatchObject({ song: false, dim: 0.5 });
    expect(homecomingAt(THANKS_AT)).toMatchObject({ phase: 'thanks', dim: 1, credits: 0 });
    expect(homecomingAt(THANKS_AT + T.thanks + T.credits / 2)).toMatchObject({ phase: 'credits', credits: 0.5 });
    expect(homecomingAt(HOMECOMING_ENDS - 0.1).phase).toBe('credits');
    expect(homecomingAt(HOMECOMING_ENDS).phase).toBe('done');
  });

  it('runs about two minutes, the song inside it', () => {
    expect(HOMECOMING_ENDS).toBeGreaterThan(100);
    expect(HOMECOMING_ENDS).toBeLessThan(130);
  });

  it('skips to the thanks first, and from the thanks on, to the end', () => {
    expect(skipFrom(0)).toBe(THANKS_AT);
    expect(skipFrom(T.songStarts + 20)).toBe(THANKS_AT);
    expect(skipFrom(THANKS_AT)).toBe(HOMECOMING_ENDS);
    expect(skipFrom(THANKS_AT + T.thanks + 3)).toBe(HOMECOMING_ENDS);
    expect(homecomingAt(skipFrom(10)).song).toBe(false);
  });

  it('counts the song from its first note', () => {
    expect(songTimeAt(T.songStarts)).toBe(0);
    expect(songTimeAt(0)).toBeLessThan(0);
  });
});

describe('the porch song', () => {
  const events = songEvents();

  it('lasts 60 to 90 seconds', () => {
    expect(SONG_SECONDS).toBeGreaterThanOrEqual(60);
    expect(SONG_SECONDS).toBeLessThanOrEqual(90);
    expect(events.at(-1)!.at).toBeLessThan(SONG_SECONDS);
  });

  it('is in time order and stays inside G major', () => {
    events.forEach((event, i) => expect(event.at).toBeGreaterThanOrEqual(events[i - 1]?.at ?? 0));
    const pitches = events.flatMap((event) =>
      event.kind === 'pluck'
        ? [OPEN[event.string]! + event.fret]
        : event.frets.flatMap((fret, string) => (fret === null ? [] : [OPEN[string]! + fret]))
    );
    pitches.forEach((pitch) => expect(G_MAJOR.has(pitch % 12)).toBe(true));
  });

  it('ends on one strum of the home chord', () => {
    expect(events.at(-1)).toMatchObject({ kind: 'strum', frets: chordAt(0).frets });
  });

  it('gives a strum the chord playing, and the home chord outside the song', () => {
    expect(chordAt(-1).name).toBe('G');
    expect(chordAt(3 * 3 + 0.5).name).toBe('Em');
    // The split bar: C, then D on beat three.
    expect(chordAt(8 * 3 + 0.5).name).toBe('C');
    expect(chordAt(8 * 3 + 2).name).toBe('D');
    expect(chordAt(SONG_SECONDS + 5).name).toBe('G');
  });
});
