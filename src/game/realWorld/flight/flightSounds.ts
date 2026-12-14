import type { FlightEvent, WeaponName } from '@/game/core/realWorld/flight';
import type { RealWorldAudio } from '../realWorldAudio';

/** The blaster fires most of the time: its tick stays soft, under everything else. */
const FIRE_GAIN = 0.04;
/** Overheating and cooling down (#276): heard, and shown on the heat bar. */
const HEAT_GAIN = 0.1;
/** The noise the crunches are cut from, and how long after a knock-out's crunch its bubble pops. */
const NOISE_SECONDS = 0.6;
const BLOOP_DELAY = 0.12;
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
const WIND_UP_GAIN = 0.035;
/** A weapon picked up, switched to, or a level lost (#278). */
const ARMED_GAIN = 0.16;
const SWITCHED_GAIN = 0.06;
const LEVEL_LOST_GAIN = 0.14;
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
 * sweeps up a shot (#242). Knock-outs are layered (#277): a thump, a crunch of
 * noise, the sputter, the bubble's bloop; the blaster hisses as it overheats
 * and clicks ready again (#276). Each weapon fires its own sound (#278): the
 * blaster's tick, the mop's swish of noise, coffee's tiny plip, the lance's
 * buzz (its shots come so fast it hums); a weapon picked up rings three
 * rising notes, switching clicks, and a level lost falls two. Each is varied a
 * little; every one also shows on screen (audio rule 1).
 */
export function createFlightSounds(audio: RealWorldAudio): FlightSounds {
  /** A level that starts at `gain` at `now` (on the audio clock) and dies away over `seconds`. */
  const envelope = (context: AudioContext, gain: number, seconds: number, now: number) => {
    const level = context.createGain();
    level.gain.setValueAtTime(gain, now);
    level.gain.exponentialRampToValueAtTime(0.0001, now + seconds);
    level.connect(context.destination);
    return level;
  };
  /** A tone sliding `from` one pitch `to` another, `delay` seconds from now on the audio clock. */
  const tone = (type: OscillatorType, from: number, to: number, gain: number, seconds: number, delay = 0) => {
    const context = audio.context();
    if (!context || context.state !== 'running') return;
    const now = context.currentTime + delay;
    const level = envelope(context, gain, seconds, now);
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

  /** A short burst of noise through a band-pass: the crunch of metal giving way. One buffer, made once. */
  let noiseBuffer: AudioBuffer | null = null;
  const crunch = (centre: number, gain: number, seconds: number) => {
    const context = audio.context();
    if (!context || context.state !== 'running') return;
    if (!noiseBuffer || noiseBuffer.sampleRate !== context.sampleRate) {
      noiseBuffer = context.createBuffer(1, Math.ceil(context.sampleRate * NOISE_SECONDS), context.sampleRate);
      const samples = noiseBuffer.getChannelData(0);
      for (let i = 0; i < samples.length; i++) samples[i] = Math.random() * 2 - 1;
    }
    const start = context.currentTime;
    const level = envelope(context, gain, seconds, start);
    const band = context.createBiquadFilter();
    band.type = 'bandpass';
    band.frequency.setValueAtTime(centre, start);
    band.Q.value = 1.2;
    band.connect(level);
    const noise = context.createBufferSource();
    noise.buffer = noiseBuffer;
    noise.connect(band);
    noise.onended = () => {
      noise.disconnect();
      band.disconnect();
      level.disconnect();
    };
    noise.start(start);
    noise.stop(start + seconds);
  };
  // A searchlight saucer is crewed like the formation's: it clanks and sputters the same, spaced together.
  // A hit: a clank with a scrape of chips on it (#277).
  const struck = spaced(() => {
    tone('square', vary(260), 200, STRUCK_GAIN, 0.08);
    crunch(vary(3200), STRUCK_GAIN * 0.8, 0.06);
  });
  /**
   * A knock-out (#277), in layers: a low thump you feel, the crunch of the
   * hull giving way, the sputter down, and a beat later the bubble's "bloop"
   * as the pilot pops out (goofy, never a scream).
   */
  const knockedOut = spaced(() => {
    tone('sine', vary(140), 40, KNOCKED_OUT_GAIN * 1.4, 0.22);
    crunch(vary(1400), KNOCKED_OUT_GAIN * 1.2, 0.18);
    tone('sawtooth', vary(300), 50, KNOCKED_OUT_GAIN * 0.7, 0.7);
    tone('sine', vary(600), 1400, KNOCKED_OUT_GAIN * 0.8, 0.12, BLOOP_DELAY);
  });
  /** A drone: the thump and a sharper, brighter crunch than a saucer's, then its square pop. */
  const popped = spaced(() => {
    tone('sine', vary(180), 50, POP_GAIN, 0.14);
    crunch(vary(2400), POP_GAIN, 0.12);
    tone('square', vary(420), 60, POP_GAIN * 0.7, 0.18);
  });
  /** Each weapon's shot (#278): it reads apart by ear, not only by its shape. */
  const fire: Record<WeaponName, () => void> = {
    stun: () => tone('triangle', vary(1300), 500, FIRE_GAIN, 0.07),
    mop: () => crunch(vary(900), FIRE_GAIN * 2.5, 0.14),
    drip: () => tone('sine', vary(1900), 2600, FIRE_GAIN * 0.8, 0.03),
    lance: () => tone('sawtooth', vary(180), 190, FIRE_GAIN * 0.6, 0.07)
  };
  /** Each event's sound; one without a sound isn't here. */
  const sounds: Partial<Record<FlightEvent['type'], () => void>> = {
    // Overheated: a falling hiss and a dull clunk; cooled, a small rising click, ready again (#276).
    overheated: () => {
      crunch(5000, HEAT_GAIN, 0.5);
      tone('square', 220, 110, HEAT_GAIN, 0.12);
    },
    cooled: () => tone('triangle', 900, 1350, HEAT_GAIN, 0.06),
    popped,
    struck,
    knockedOut,
    searchlightStruck: struck,
    searchlightOut: knockedOut,
    // The big ships (#280): struck, a saucer's clank (spaced: they're hit a lot); out, a long low crash.
    bossStruck: struck,
    bossOut: () => {
      crunch(400, HIT_GAIN, 1.2);
      tone('sawtooth', 220, 40, HIT_GAIN, 1.1);
    },
    launched: spaced(() => tone('square', vary(300), 600, WAVE_GAIN / 2, 0.15)),
    launchPopped: popped,
    rammed: () => crunch(vary(700), HIT_GAIN, 0.25),
    // The mothership (#243): an emitter struck, a saucer's clank; shot dark, a crash and a falling whine;
    // every one dark, the long low crash as it gives up. A shot on its hull, a dull tick: it does nothing.
    emitterStruck: struck,
    emitterDark: () => {
      crunch(600, HIT_GAIN, 0.6);
      tone('sawtooth', 520, 90, HIT_GAIN / 2, 0.7);
    },
    emittersDark: () => {
      crunch(300, HIT_GAIN, 1.6);
      tone('sawtooth', 180, 30, HIT_GAIN, 1.8);
    },
    deflected: spaced(() => tone('square', vary(1500), 1100, SHOT_DOWN_GAIN / 2, 0.04)),
    // Its beams: a low hum rising as they show where they'll come, the searchlights' beam as they come on.
    beamsWarn: () => tone('sine', 90, 180, BEAM_GAIN / 2, 1.2),
    beamsOn: () => {
      tone('sine', 180, 720, BEAM_GAIN, 0.9);
      tone('triangle', 185, 740, BEAM_GAIN / 2, 0.9);
    },
    tractored: () => tone('sine', vary(240), 60, BEAM_GAIN, 0.8),
    scooped: spaced(() => tone('sine', vary(500), 900, DROPPED_GAIN, 0.3)),
    // Wreck chunks (#275): a shot stopped by one is a dull tick; Danilo bumping one, a scrape.
    blocked: spaced(() => tone('square', vary(1500), 1100, SHOT_DOWN_GAIN / 2, 0.04)),
    bumped: () => crunch(vary(500), HIT_GAIN, 0.3),
    stageCleared: () => {
      for (const [k, ratio] of [1, 1.26, 1.5, 2].entries())
        tone('triangle', 330 * ratio, 330 * ratio, WAVE_GAIN, 0.18, k * 0.12);
    },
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
    swept: spaced(() => tone('square', vary(2200), 900, SWEPT_GAIN, 0.05)),
    // A wind-up (#279): a soft rising breath, quiet under the rest; it also shows as the ring of marks.
    windUp: spaced(() => tone('sine', vary(240), 480, WIND_UP_GAIN, 0.35)),
    weaponDropped: spaced(() => tone('triangle', vary(900), 1100, DROPPED_GAIN, 0.25)),
    armed: () => {
      for (const [k, ratio] of [1, 1.26, 1.5].entries())
        tone('square', 440 * ratio, 440 * ratio, ARMED_GAIN / 2, 0.1, k * 0.08);
    },
    switched: () => tone('square', 700, 900, SWITCHED_GAIN, 0.04),
    levelLost: () => {
      tone('triangle', 520, 400, LEVEL_LOST_GAIN, 0.12);
      tone('triangle', 400, 260, LEVEL_LOST_GAIN, 0.18, 0.12);
    }
  };

  return {
    play(event) {
      if (event.type === 'fired') fire[event.weapon]();
      else sounds[event.type]?.();
    }
  };
}
