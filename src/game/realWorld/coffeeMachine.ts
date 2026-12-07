import { CylinderGeometry, Group, IcosahedronGeometry, MeshBasicMaterial, type Mesh } from 'three';
import { machineRunning, type Escape, type EscapePlan } from '@/game/core/realWorld';
import type { BuiltRoom } from './buildRoom';
import { mesh, noInk } from './labProps';
import { NIGHT_LAB } from './toon';

/**
 * Where on the coffee station (#213) the machine's parts are, from the
 * station's centre: it faces south, so these are room offsets as they stand.
 */
const SPOUT = { x: -0.35, y: 1.12, z: 0.1 };
const MACHINE_TOP = { x: -0.35, y: 1.46, z: -0.08 };
const LAMP = { x: -0.18, y: 1.33, z: 0.155 };

/** Puffs of steam over it, each rising this high before it's gone, this many seconds a rise. */
const PUFFS = 5;
const RISE = 0.7;
const RISE_SECONDS = 1.6;

/** Heard this far off (metres), loudest beside it. */
const HEARD_RANGE = 16;
const LOUDEST = 0.22;
/** Switched on or off, how quickly the sound comes up or dies (a time constant, seconds). */
const SWITCH = 0.08;

/** How loud the machine is from `distance` metres off. */
const loudnessAt = (distance: number) => LOUDEST * Math.max(0, 1 - distance / HEARD_RANGE) ** 2;

interface Hum {
  context: AudioContext;
  level: GainNode;
  sources: AudioScheduledSourceNode[];
  nodes: AudioNode[];
}

/** The machine's noise: a steam hiss over a grinding rattle. Web Audio, made here; no assets. */
function startHum(context: AudioContext): Hum {
  const now = context.currentTime;
  const level = context.createGain();
  level.gain.value = 0;
  level.connect(context.destination);

  const length = context.sampleRate;
  const buffer = context.createBuffer(1, length, context.sampleRate);
  const samples = buffer.getChannelData(0);
  for (let i = 0; i < length; i++) samples[i] = Math.random() * 2 - 1;
  const air = context.createBufferSource();
  air.buffer = buffer;
  air.loop = true;
  const hiss = context.createBiquadFilter();
  hiss.type = 'bandpass';
  hiss.frequency.value = 2400;
  hiss.Q.value = 0.7;
  const hissLevel = context.createGain();
  hissLevel.gain.value = 0.5;
  air.connect(hiss).connect(hissLevel).connect(level);

  // The grinder: a low buzz, muffled, chattering.
  const motor = context.createOscillator();
  motor.type = 'sawtooth';
  motor.frequency.value = 96 + Math.random() * 10;
  const muffle = context.createBiquadFilter();
  muffle.type = 'lowpass';
  muffle.frequency.value = 700;
  const chatter = context.createGain();
  chatter.gain.value = 0.5;
  const shake = context.createOscillator();
  shake.frequency.value = 13;
  const shakeDepth = context.createGain();
  shakeDepth.gain.value = 0.4;
  shake.connect(shakeDepth).connect(chatter.gain);
  motor.connect(muffle).connect(chatter).connect(level);

  const sources = [air, motor, shake];
  for (const source of sources) source.start(now);
  return {
    context,
    level,
    sources,
    nodes: [level, air, hiss, hissLevel, motor, muffle, chatter, shake, shakeDepth]
  };
}

function stopHum(hum: Hum) {
  const now = hum.context.currentTime;
  hum.level.gain.cancelScheduledValues(now);
  hum.level.gain.setTargetAtTime(0, now, SWITCH);
  const [first] = hum.sources;
  if (first) first.onended = () => hum.nodes.forEach((node) => node.disconnect());
  for (const source of hum.sources) source.stop(now + SWITCH * 5);
}

export interface CoffeeMachine {
  /** Show (and sound) the machine running or not, heard from `listener`. */
  show(escape: Escape, listener: { x: number; z: number }, dt: number): void;
  /** Quiet it: paused, caught, or off the deck. */
  hush(): void;
  dispose(): void;
}

/**
 * The bridge's coffee machine, loud while it runs (#224): while the runner
 * stands at it making the coffee, its lamp is lit green, coffee runs from
 * the spout, steam puffs off the top (one still puff under reduced motion),
 * and it hisses and grinds, louder the nearer you are. That's the window the
 * core's `machineRunning` gives: a noise near it then goes unheard. Silent
 * where Web Audio won't start; the steam still shows it.
 */
export function createCoffeeMachine(
  deck: BuiltRoom,
  plan: EscapePlan,
  makeContext: () => AudioContext = () => new AudioContext()
): CoffeeMachine {
  const { kit } = deck;
  const machine = plan.machines?.[0];
  const root = new Group();
  const lamp = noInk(
    mesh(new CylinderGeometry(0.04, 0.04, 0.02, 10), new MeshBasicMaterial({ color: NIGHT_LAB.fluid }))
  );
  lamp.position.set(LAMP.x, LAMP.y, LAMP.z);
  lamp.rotation.x = Math.PI / 2;
  const pour = noInk(
    mesh(
      new CylinderGeometry(0.008, 0.008, 0.07, 5),
      new MeshBasicMaterial({ color: 0x4a2a1a }),
      SPOUT.x,
      1.08,
      SPOUT.z
    )
  );
  const steamMaterial = new MeshBasicMaterial({
    color: NIGHT_LAB.paper,
    transparent: true,
    opacity: 0.55,
    depthWrite: false
  });
  const puffs: Mesh[] = Array.from({ length: PUFFS }, (_, i) => {
    const puff = noInk(mesh(new IcosahedronGeometry(0.05 + (i % 3) * 0.012, 0), steamMaterial.clone()));
    root.add(puff);
    return puff;
  });
  root.add(lamp, pour);
  root.visible = false;
  if (machine) {
    root.position.set(machine.x, 0, machine.z);
    deck.rootAt(machine.x, machine.z).add(root);
  }

  let rising = 0;
  const placePuffs = () => {
    puffs.forEach((puff, i) => {
      // Reduced motion: one still puff over the top, the rest away.
      const k = kit.reducedMotion ? 0.3 : (rising / RISE_SECONDS + i / PUFFS) % 1;
      puff.visible = !kit.reducedMotion || i === 0;
      puff.position.set(MACHINE_TOP.x + Math.sin(i * 2.1 + k * 3) * 0.06, MACHINE_TOP.y + k * RISE, MACHINE_TOP.z);
      puff.scale.setScalar(0.7 + k * 1.4);
      (puff.material as MeshBasicMaterial).opacity = 0.55 * (1 - k);
    });
  };

  let context: AudioContext | null = null;
  let unavailable = false;
  let hum: Hum | null = null;
  const hush = () => {
    if (!hum) return;
    try {
      stopHum(hum);
    } catch {
      // Already gone with its context.
    }
    hum = null;
  };
  const sound = (loudness: number) => {
    if (loudness <= 0) return hush();
    if (unavailable) return;
    try {
      context ??= makeContext();
      if (context.state === 'suspended') void context.resume().catch(() => {});
      hum ??= startHum(context);
      hum.level.gain.setTargetAtTime(loudness, context.currentTime, SWITCH);
    } catch {
      // No sound to be had (no Web Audio, or it won't start): the steam still shows it.
      unavailable = true;
    }
  };

  return {
    show(escape, listener, dt) {
      const running = !!machine && machineRunning(plan, escape, 0);
      root.visible = running;
      if (running) {
        rising += dt;
        placePuffs();
      }
      sound(running && machine ? loudnessAt(Math.hypot(machine.x - listener.x, machine.z - listener.z)) : 0);
    },
    hush,
    dispose() {
      hush();
      void context?.close().catch(() => {});
    }
  };
}
