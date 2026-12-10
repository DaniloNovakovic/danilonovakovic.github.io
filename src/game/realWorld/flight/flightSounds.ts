import type { FlightEvent } from '@/game/core/realWorld/flight';
import type { RealWorldAudio } from '../realWorldAudio';

/** The blaster fires by itself, all the time: its tick stays soft, under everything else. */
const FIRE_GAIN = 0.04;
const POP_GAIN = 0.22;
const HIT_GAIN = 0.3;
/** At most one pop this often: a few drones popped in one frame are one pop. */
const POP_GAP = 0.05;

export interface FlightSounds {
  /** The sound for a flight event, if it has one; nothing where Web Audio won't start. */
  play(event: FlightEvent): void;
}

/**
 * Flight Home's one-shots (#239), on the real world's AudioContext: the
 * blaster's soft tick, a drone popping, a bolt landing. Each is varied a
 * little; every one also shows on screen (audio rule 1).
 */
export function createFlightSounds(audio: RealWorldAudio): FlightSounds {
  let lastPop = -Infinity;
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

  return {
    play(event) {
      switch (event.type) {
        case 'fired':
          return tone('triangle', vary(1300), 500, FIRE_GAIN, 0.07);
        case 'popped': {
          const now = audio.context()?.currentTime ?? 0;
          if (now - lastPop < POP_GAP) return;
          lastPop = now;
          return tone('square', vary(420), 60, POP_GAIN, 0.18);
        }
        case 'hit':
          return tone('sine', vary(160), 45, HIT_GAIN, 0.3);
        default:
          return;
      }
    }
  };
}
