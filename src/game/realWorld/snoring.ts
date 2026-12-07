import { isDozing, type Escape } from '@/game/core/realWorld';
import type { RealWorldAudio } from './realWorldAudio';

/** Past this far (metres) a snore can't be heard, and no voice is kept for it. */
const SNORE_RANGE = 9;
/** Loudest, right beside it: soft, a sound you lean in to. */
const SNORE_GAIN = 0.35;
/** How far ahead of the audio clock breaths are scheduled, in seconds. */
const LOOKAHEAD = 0.6;
/** How quickly the snore follows you walking nearer or away (a time constant, seconds). */
const FOLLOW = 0.15;
/** Woken, it's gone in a breath's catch: silence is the warning. */
const CUT = 0.03;

/** How loud a snore is from `distance` metres off: full beside it, nothing past the range, falling off as a square. */
export const snoreLoudness = (distance: number) => SNORE_GAIN * Math.max(0, 1 - distance / SNORE_RANGE) ** 2;

interface Voice {
  /** The voice's loudness by distance, after the breath. */
  level: GainNode;
  /** The breath: in through the rattle, out as a soft huff. */
  breath: GainNode;
  /** The soft palate's flutter, on only while breathing in. */
  rattle: GainNode;
  buzz: OscillatorNode;
  sources: AudioScheduledSourceNode[];
  nodes: AudioNode[];
  /** When (audio clock) its next breath starts. */
  nextAt: number;
}

/** A few seconds of soft noise, looped: the air of every breath. */
function airOf(context: AudioContext) {
  const buffer = context.createBuffer(1, context.sampleRate * 2, context.sampleRate);
  const samples = buffer.getChannelData(0);
  // Brown-ish: each sample a step from the last, so it's breathy rather than hissing.
  let last = 0;
  for (let i = 0; i < samples.length; i++) {
    last = (last + (Math.random() * 2 - 1) * 0.1) * 0.98;
    samples[i] = last * 3;
  }
  return buffer;
}

function startVoice(context: AudioContext, air: AudioBuffer): Voice {
  const now = context.currentTime;
  const level = context.createGain();
  level.gain.value = 0;
  level.connect(context.destination);
  const breath = context.createGain();
  breath.gain.value = 0;
  breath.connect(level);

  const noise = context.createBufferSource();
  noise.buffer = air;
  noise.loop = true;
  const throat = context.createBiquadFilter();
  throat.type = 'bandpass';
  throat.frequency.value = 420;
  throat.Q.value = 0.9;
  noise.connect(throat).connect(breath);

  // The rattle: a low buzz, muffled, fluttering.
  const buzz = context.createOscillator();
  buzz.type = 'sawtooth';
  buzz.frequency.value = 62;
  const muffle = context.createBiquadFilter();
  muffle.type = 'lowpass';
  muffle.frequency.value = 380;
  const rattle = context.createGain();
  rattle.gain.value = 0;
  const flutter = context.createOscillator();
  flutter.frequency.value = 28;
  const flutterDepth = context.createGain();
  flutterDepth.gain.value = 0.5;
  const fluttered = context.createGain();
  fluttered.gain.value = 0.5;
  flutter.connect(flutterDepth).connect(fluttered.gain);
  buzz.connect(muffle).connect(fluttered).connect(rattle).connect(breath);

  const sources = [noise, buzz, flutter];
  for (const source of sources) source.start(now);
  return {
    level,
    breath,
    rattle,
    buzz,
    sources,
    nodes: [level, breath, noise, throat, buzz, muffle, rattle, flutter, flutterDepth, fluttered],
    nextAt: now + 0.05
  };
}

/** One breath from `at`: a long rattling snore in, a pause, a soft huff out. Each a little different. */
function breathe(voice: Voice, at: number) {
  const inFor = 1.1 + Math.random() * 0.4;
  const outAt = at + inFor + 0.35;
  const { breath, rattle, buzz } = voice;
  breath.gain.setValueAtTime(0, at);
  breath.gain.linearRampToValueAtTime(1, at + inFor * 0.6);
  breath.gain.linearRampToValueAtTime(0, at + inFor);
  rattle.gain.setValueAtTime(0, at);
  rattle.gain.linearRampToValueAtTime(0.9, at + inFor * 0.5);
  rattle.gain.linearRampToValueAtTime(0, at + inFor);
  buzz.frequency.setValueAtTime(55 + Math.random() * 15, at);
  buzz.frequency.linearRampToValueAtTime(70 + Math.random() * 15, at + inFor);
  breath.gain.setValueAtTime(0, outAt);
  breath.gain.linearRampToValueAtTime(0.3, outAt + 0.25);
  breath.gain.linearRampToValueAtTime(0, outAt + 0.9);
  voice.nextAt = outAt + 0.9 + 1.2 + Math.random() * 0.6;
}

function stopVoice(context: AudioContext, voice: Voice) {
  const now = context.currentTime;
  voice.level.gain.cancelScheduledValues(now);
  voice.level.gain.setTargetAtTime(0, now, CUT);
  const [first] = voice.sources;
  if (first) first.onended = () => voice.nodes.forEach((node) => node.disconnect());
  for (const source of voice.sources) source.stop(now + CUT * 5);
}

export interface Snores {
  /** Snore from every dozing alien in earshot of `listener`; stop the moment one wakes. */
  show(escape: Escape, listener: { x: number; z: number }): void;
  /** Hush every snore: paused, caught, or off the deck. */
  hush(): void;
  dispose(): void;
}

/**
 * A dozing alien snores (#225), so you can hear it's safe: a soft loop from
 * where it sits, louder the nearer you are, gone the moment it wakes. Made in
 * Web Audio, no assets; silent if Web Audio won't start (the "z" over it still
 * shows it dozing). Breaths are scheduled on the audio clock, a little ahead.
 * It plays in the real world's `audio`, which an input gesture starts.
 * Rendered from the core's `Escape`; no rules here.
 */
export function createSnores(audio: Pick<RealWorldAudio, 'context'>): Snores {
  let context: AudioContext | null = null;
  let air: AudioBuffer | null = null;
  /** Web Audio wouldn't play a snore: stay silent from here on. */
  let unavailable = false;
  const voices = new Map<number, Voice>();

  const ready = () => {
    const now = unavailable ? null : audio.context();
    if (!now) return null;
    try {
      context = now;
      air ??= airOf(now);
      return { context: now, air };
    } catch {
      unavailable = true;
      return null;
    }
  };

  const stop = (guard: number) => {
    const voice = voices.get(guard);
    voices.delete(guard);
    if (!voice || !context) return;
    try {
      stopVoice(context, voice);
    } catch {
      // Already gone with its context: nothing left to stop.
    }
  };
  const hush = () => {
    for (const guard of [...voices.keys()]) stop(guard);
  };

  return {
    show(escape, listener) {
      escape.guards.forEach((guard, i) => {
        const loudness = isDozing(guard)
          ? snoreLoudness(Math.hypot(guard.patrol.x - listener.x, guard.patrol.z - listener.z))
          : 0;
        if (loudness <= 0) return stop(i);
        const sound = ready();
        if (!sound) return;
        try {
          let voice = voices.get(i);
          if (!voice) {
            voice = startVoice(sound.context, sound.air);
            voices.set(i, voice);
          }
          const now = sound.context.currentTime;
          voice.level.gain.setTargetAtTime(loudness, now, FOLLOW);
          while (voice.nextAt < now + LOOKAHEAD) breathe(voice, Math.max(voice.nextAt, now));
        } catch {
          unavailable = true;
        }
      });
    },
    hush,
    dispose: hush
  };
}
