import type { FlightEvent } from '@/game/core/realWorld/flight';
import type { RealWorldAudio } from '../realWorldAudio';

/** The blaster fires by itself, all the time: its tick stays soft, under everything else. */
const FIRE_GAIN = 0.04;
const POP_GAIN = 0.22;
const HIT_GAIN = 0.3;
const STRUCK_GAIN = 0.12;
const KNOCKED_OUT_GAIN = 0.2;
const SHOT_DOWN_GAIN = 0.1;
const WAVE_GAIN = 0.12;
const BEAM_GAIN = 0.16;
const DROPPED_GAIN = 0.1;
const PICKED_UP_GAIN = 0.18;
const SWEPT_GAIN = 0.08;
/** At most one of each sound this often: a few drones popped (or saucers struck) in one frame are one sound. */
const SOUND_GAP = 0.05;

export interface FlightSounds {
  /** The sound for a flight event, if it has one; nothing where Web Audio won't start. */
  play(event: FlightEvent): void;
}

/**
 * Flight Home's one-shots (#239, #240, #241, #242), on the real world's AudioContext: the
 * blaster's soft tick, a drone popping, a saucer clanking as it's struck and
 * sputtering down as it's knocked out (a bubble's pop on top), a soft shot
 * puffing out, a new wave's rising call, a shot landing, and a searchlight's
 * tractor beam humming up (the hit's thud with it); a power-up's soft chime as it
 * drops, a bright rising fifth as it's picked up, and the buddy's whisk as it
 * sweeps up a shot (#242). Each is varied a
 * little; every one also shows on screen (audio rule 1).
 */
export function createFlightSounds(audio: RealWorldAudio): FlightSounds {
  const envelope = (context: AudioContext, gain: number, seconds: number) => {
    const level = context.createGain();
    const now = context.currentTime;
    level.gain.setValueAtTime(gain, now);
    level.gain.exponentialRampToValueAtTime(0.0001, now + seconds);
    level.connect(context.destination);
    return level;
  };
  const tone = (type: OscillatorType, from: number, to: number, gain: number, seconds: number) => {
    const context = audio.context();
    if (!context || context.state !== 'running') return;
    const now = context.currentTime;
    const level = envelope(context, gain, seconds);
    const osc = context.createOscillator();
    osc.type = type;
    osc.frequency.setValueAtTime(from, now);
    osc.frequency.exponentialRampToValueAtTime(to, now + seconds);
    osc.connect(level);
    osc.onended = () => {
      osc.disconnect();
      level.disconnect();
    };
    osc.start(now);
    osc.stop(now + seconds);
  };
  const vary = (base: number) => base * (0.92 + Math.random() * 0.16);
  /** `play`, but at most once every `SOUND_GAP` seconds. */
  const spaced = (play: () => void) => {
    let last = -Infinity;
    return () => {
      const now = audio.context()?.currentTime ?? 0;
      if (now - last < SOUND_GAP) return;
      last = now;
      play();
    };
  };

  // A searchlight saucer is crewed like the formation's: it clanks and sputters the same, spaced together.
  const struck = spaced(() => tone('square', vary(260), 200, STRUCK_GAIN, 0.08));
  const knockedOut = spaced(() => {
    tone('sawtooth', vary(300), 50, KNOCKED_OUT_GAIN, 0.7);
    tone('sine', vary(900), 1500, KNOCKED_OUT_GAIN, 0.12);
  });
  /** Each event's sound; one without a sound isn't here. */
  const sounds: Partial<Record<FlightEvent['type'], () => void>> = {
    fired: () => tone('triangle', vary(1300), 500, FIRE_GAIN, 0.07),
    popped: spaced(() => tone('square', vary(420), 60, POP_GAIN, 0.18)),
    struck,
    knockedOut,
    searchlightStruck: struck,
    searchlightOut: knockedOut,
    beamed: spaced(() => {
      tone('sine', vary(180), 720, BEAM_GAIN, 0.9);
      tone('triangle', vary(185), 740, BEAM_GAIN / 2, 0.9);
    }),
    shotDown: spaced(() => tone('sine', vary(700), 300, SHOT_DOWN_GAIN, 0.1)),
    wave: () => tone('triangle', 330, 660, WAVE_GAIN, 0.5),
    hit: () => tone('sine', vary(160), 45, HIT_GAIN, 0.3),
    dropped: spaced(() => tone('sine', vary(1100), 1300, DROPPED_GAIN, 0.25)),
    pickedUp: spaced(() => {
      const base = vary(520);
      tone('triangle', base, base * 1.5, PICKED_UP_GAIN, 0.12);
      tone('triangle', base * 1.5, base * 2.25, PICKED_UP_GAIN, 0.22);
    }),
    swept: spaced(() => tone('square', vary(2200), 900, SWEPT_GAIN, 0.05))
  };

  return {
    play(event) {
      sounds[event.type]?.();
    }
  };
}
