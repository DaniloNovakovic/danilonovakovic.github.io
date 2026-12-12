import { beaconsOf, clearLine, type AlertLevel, type RealWorldRoom } from '@/game/core/realWorld';
import type { RealWorldAudio } from './realWorldAudio';

/**
 * The klaxon's loudest, right under a beacon; under reduced motion it's held
 * lower (#268): it still sounds, but never blares.
 */
const KLAXON_GAIN = 0.16;
const KLAXON_GAIN_REDUCED = 0.09;
/** Ship-wide: this much of it reaches anywhere on the floor. Nearer a beacon, more. */
const EVERYWHERE = 0.35;
/** The nearest beacon this far off (metres) or more: only the ship-wide part. */
const NEAR_RANGE = 12;
/** With a wall between you and the nearest beacon, this much of it, muffled. */
const THROUGH_WALLS = 0.55;
const OPEN_TONE = 2400;
const MUFFLED_TONE = 700;
/** One whoop: up from `low` to `high` over `rise` seconds, down quickly, then a breath. */
const WHOOP = { low: 440, high: 720, rise: 0.95, fall: 0.15, gap: 0.45 };
/** The saw sits a hair under the square: two horns, a little apart. */
const DETUNE = 0.993;
/** How far ahead of the audio clock whoops are scheduled, in seconds. */
const LOOKAHEAD = 0.6;
/** How quickly the klaxon follows you walking nearer or away, or stops (a time constant, seconds). */
const FOLLOW = 0.12;
/** Raised to alarm, the PA chimes first, and the klaxon starts after it. */
const AFTER_CHIME = 0.9;
/** The PA's chime, each note's loudest. */
const CHIME_GAIN = 0.12;

/** Where Danilo hears it from: his floor's room as built, and where he stands in it. */
export interface Listener {
  room: RealWorldRoom;
  x: number;
  z: number;
}

/**
 * How loud the klaxon is for `listener`, 0..1 of its loudest: the ship-wide
 * part everywhere, more near a beacon; `clear` false (a wall between) less.
 */
export function klaxonLoudness(nearest: number, clear: boolean, reducedMotion: boolean): number {
  const near = Math.max(0, 1 - nearest / NEAR_RANGE) ** 2;
  const level = (EVERYWHERE + (1 - EVERYWHERE) * near) * (clear ? 1 : THROUGH_WALLS);
  return level * (reducedMotion ? KLAXON_GAIN_REDUCED : KLAXON_GAIN);
}

/**
 * The PA's chime as the ship's level changes, its notes (Hz) in order: two
 * falling for a search, three falling for an alarm, two rising for the all
 * clear. None at the start of the run.
 */
export function chimeFor(from: AlertLevel, to: AlertLevel): readonly number[] {
  if (from === to) return [];
  if (to === 'alarm') return [880, 698, 587];
  if (to === 'alert') return [659, 523];
  return [523, 659];
}

interface Voice {
  level: GainNode;
  tone: BiquadFilterNode;
  whoop: GainNode;
  /** A square and a saw a little apart, whooping together. */
  oscillators: OscillatorNode[];
  nodes: AudioNode[];
  nextAt: number;
}

/** The klaxon: a square and a saw a little apart, through a tone filter, its pitch whooping up. */
function startVoice(context: AudioContext, startAt: number): Voice {
  const level = context.createGain();
  level.gain.value = 0;
  level.connect(context.destination);
  const tone = context.createBiquadFilter();
  tone.type = 'lowpass';
  tone.frequency.value = OPEN_TONE;
  tone.connect(level);
  const whoop = context.createGain();
  whoop.gain.value = 0;
  whoop.connect(tone);
  const pitch = context.createOscillator();
  pitch.type = 'square';
  pitch.frequency.value = WHOOP.low;
  const body = context.createOscillator();
  body.type = 'sawtooth';
  body.frequency.value = WHOOP.low * DETUNE;
  pitch.connect(whoop);
  body.connect(whoop);
  const oscillators = [pitch, body];
  for (const oscillator of oscillators) oscillator.start(startAt);
  return { level, tone, whoop, oscillators, nodes: [level, tone, whoop, pitch, body], nextAt: startAt };
}

/** One whoop from `at`: rising, a quick fall, a breath; a hair different each time. */
function whoopAt(voice: Voice, at: number) {
  const top = WHOOP.high + (Math.random() - 0.5) * 20;
  const end = at + WHOOP.rise + WHOOP.fall;
  voice.oscillators.forEach((oscillator, i) => {
    const by = i ? DETUNE : 1;
    oscillator.frequency.setValueAtTime(WHOOP.low * by, at);
    oscillator.frequency.linearRampToValueAtTime(top * by, at + WHOOP.rise);
    oscillator.frequency.linearRampToValueAtTime(WHOOP.low * by, end);
  });
  voice.whoop.gain.setValueAtTime(0, at);
  voice.whoop.gain.linearRampToValueAtTime(1, at + 0.06);
  voice.whoop.gain.setValueAtTime(1, at + WHOOP.rise);
  voice.whoop.gain.linearRampToValueAtTime(0, end);
  voice.nextAt = end + WHOOP.gap;
}

function stopVoice(context: AudioContext, voice: Voice) {
  const now = context.currentTime;
  voice.level.gain.cancelScheduledValues(now);
  voice.level.gain.setTargetAtTime(0, now, FOLLOW / 3);
  const [first] = voice.oscillators;
  if (first) first.onended = () => voice.nodes.forEach((node) => node.disconnect());
  for (const oscillator of voice.oscillators) oscillator.stop(now + FOLLOW * 2);
}

/** The PA's chime: soft sine bells, one after the other, each ringing out. */
function playChime(context: AudioContext, notes: readonly number[], reducedMotion: boolean) {
  const loudest = CHIME_GAIN * (reducedMotion ? 0.75 : 1);
  notes.forEach((frequency, i) => {
    const at = context.currentTime + 0.02 + i * 0.28;
    const bell = context.createOscillator();
    bell.type = 'sine';
    bell.frequency.value = frequency;
    const ring = context.createGain();
    ring.gain.setValueAtTime(0, at);
    ring.gain.linearRampToValueAtTime(loudest, at + 0.015);
    ring.gain.exponentialRampToValueAtTime(0.0001, at + 0.9);
    bell.connect(ring).connect(context.destination);
    bell.onended = () => {
      bell.disconnect();
      ring.disconnect();
    };
    bell.start(at);
    bell.stop(at + 0.95);
  });
}

/** The nearest beacon to `listener`, how far, and whether there's a wall in between. */
function nearestBeacon({ room, x, z }: Listener) {
  let nearest = Infinity;
  let clear = false;
  for (const beacon of beaconsOf(room)) {
    const distance = Math.hypot(beacon.x - x, beacon.z - z);
    if (distance >= nearest) continue;
    nearest = distance;
    clear = clearLine(room.walls, { x, z }, beacon, true);
  }
  return { nearest, clear };
}

export interface Klaxon {
  /**
   * Sound the ship's `level` for `listener`: the PA's chime as it changes, the
   * klaxon while it's on alarm. Null: paused, caught, or not on board yet, silent.
   */
  show(level: AlertLevel, listener: Listener | null): void;
  /** Silence the klaxon at once (paused, caught). */
  hush(): void;
  dispose(): void;
}

/**
 * The alarm, heard (#268): the PA chimes whenever the ship's level changes,
 * and on alarm a klaxon whoops through the ship, louder near a beacon (the
 * ship's speakers are by its doors), muffled through walls. Never the only
 * cue: the beacons and the frame round the screen show the level. Web Audio,
 * made here, no assets; whoops scheduled on the audio clock a little ahead.
 * Silent if Web Audio won't start, and until an input gesture starts it.
 */
export function createKlaxon(audio: Pick<RealWorldAudio, 'context'>, reducedMotion: boolean): Klaxon {
  let unavailable = false;
  let voice: Voice | null = null;
  let context: AudioContext | null = null;
  let heard: AlertLevel = 'calm';

  const ready = () => {
    if (unavailable) return null;
    context = audio.context();
    return context?.state === 'running' ? context : null;
  };
  const hush = () => {
    if (voice && context) {
      try {
        stopVoice(context, voice);
      } catch {
        // Already gone with its context.
      }
    }
    voice = null;
  };

  const sound = (now: AudioContext, listener: Listener, startAt: number) => {
    voice ??= startVoice(now, startAt);
    const { nearest, clear } = nearestBeacon(listener);
    const at = now.currentTime;
    voice.level.gain.setTargetAtTime(klaxonLoudness(nearest, clear, reducedMotion), at, FOLLOW);
    voice.tone.frequency.setTargetAtTime(clear ? OPEN_TONE : MUFFLED_TONE, at, FOLLOW);
    while (voice.nextAt < at + LOOKAHEAD) whoopAt(voice, Math.max(voice.nextAt, at));
  };

  return {
    show(level, listener) {
      if (!listener) return hush();
      // A change heard before Web Audio starts is let go: no chime for it later.
      const chime = chimeFor(heard, level);
      heard = level;
      const now = ready();
      if (!now) return;
      try {
        if (chime.length) playChime(now, chime, reducedMotion);
        if (level !== 'alarm') return hush();
        sound(now, listener, now.currentTime + (chime.length ? AFTER_CHIME : 0));
      } catch {
        unavailable = true;
        hush();
      }
    },
    hush,
    dispose: hush
  };
}
