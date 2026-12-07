import type { Group } from 'three';
import { findCells, REAL_WORLD_CELL, type Escape, type EscapePlan } from '@/game/core/realWorld';
import { flyingPod, podHatch, type PodHatchView } from './bridgeProps';
import type { BuiltRoom } from './buildRoom';
import type { RealWorldAudio } from './realWorldAudio';

/** How long a launched pod takes to drift off past the window, out to the stars. */
const FLIGHT_SECONDS = 6;

/**
 * Where a launched pod flies, room-local: out from beside the hull (the near
 * end of the cockpit's window, so it shows from the pilot seat), away into the dark.
 * Each one a little apart from the last.
 */
const flightOf = (pod: number) => ({
  from: { x: 72, y: 1.6 + pod * 0.15, z: 45.5 - pod * 0.3 },
  to: { x: 112, y: 7 + pod * 1.5, z: 37 - pod * 4 }
});

/**
 * A launch's thunk: a low knock that drops away, and the clunk of the clamps
 * letting go. Played on the real world's shared AudioContext (#230), which the
 * player's clicks and keys start (audio rule 2). That context outlives it, so
 * each sound's nodes are let go once it ends (audio rule 7).
 */
export function createPodThunk(audio: Pick<RealWorldAudio, 'context'>) {
  return {
    play() {
      const context = audio.context();
      if (!context) return;
      try {
        const now = context.currentTime;
        const knock = context.createOscillator();
        const knockGain = context.createGain();
        knock.frequency.setValueAtTime(130, now);
        knock.frequency.exponentialRampToValueAtTime(42, now + 0.2);
        knockGain.gain.setValueAtTime(0.0001, now);
        knockGain.gain.exponentialRampToValueAtTime(0.5, now + 0.008);
        knockGain.gain.exponentialRampToValueAtTime(0.0001, now + 0.38);
        knock.connect(knockGain).connect(context.destination);
        knock.start(now);
        knock.stop(now + 0.4);
        knock.onended = () => [knock, knockGain].forEach((node) => node.disconnect());
        const clunk = context.createBufferSource();
        const noise = context.createBuffer(1, Math.ceil(context.sampleRate * 0.09), context.sampleRate);
        const samples = noise.getChannelData(0);
        for (let i = 0; i < samples.length; i++) samples[i] = (Math.random() * 2 - 1) * (1 - i / samples.length) ** 2;
        clunk.buffer = noise;
        const muffle = context.createBiquadFilter();
        muffle.type = 'lowpass';
        muffle.frequency.value = 800;
        const clunkGain = context.createGain();
        clunkGain.gain.value = 0.35;
        clunk.connect(muffle).connect(clunkGain).connect(context.destination);
        clunk.start(now);
        clunk.onended = () => [clunk, muffle, clunkGain].forEach((node) => node.disconnect());
      } catch {
        // No sound to be had (Web Audio won't play it): the hatch's jolt still shows it.
      }
    }
  };
}

export interface EscapePods {
  /** Show the hatches, and launch each pod as its alien is gone into it. */
  show(escape: Escape, dt: number, seconds: number): void;
}

/**
 * The escape pods (#189, #213): a hatch in the pod corridor's north wall over each
 * one, and, on a hull breach, each pod launching as its alien gets in: the
 * hatch slams with a thunk and a jolt, its lamp goes red, and the pod drifts
 * off past the window into the stars (under reduced motion it's simply gone).
 * Rendered from the core's `Escape`; no rules here.
 */
export function createEscapePods(
  deck: BuiltRoom,
  plan: EscapePlan,
  audio: Pick<RealWorldAudio, 'context'>
): EscapePods {
  const { kit } = deck;
  const { crew } = plan.bridge;
  const sound = createPodThunk(audio);
  const hatches: PodHatchView[] = findCells(plan.room.walls, 'E')
    .sort((a, b) => a.x - b.x)
    .map(({ x, z }) => {
      const hatch = podHatch(kit);
      // In a north wall, facing into the room (+z).
      hatch.root.position.set(x, 0, z + REAL_WORLD_CELL / 2);
      deck.rootAt(x, z + REAL_WORLD_CELL).add(hatch.root);
      return hatch;
    });
  const launched = crew.map(() => false);
  const flights: Array<{ pod: number; body: Group; t: number }> = [];

  const launch = (pod: number, quietly: boolean) => {
    launched[pod] = true;
    hatches[pod]?.launch();
    if (quietly) return;
    sound.play();
    if (kit.reducedMotion) return;
    const body = flyingPod(kit);
    const { from } = flightOf(pod);
    body.position.set(from.x, from.y, from.z);
    // Out past the window: it shows and hides with the bridge.
    deck.rootAt(plan.bridge.seat.x, plan.bridge.seat.z).add(body);
    flights.push({ pod, body, t: 0 });
  };

  let first = true;
  return {
    show(escape, dt, seconds) {
      crew.forEach((alien, pod) => {
        // Already gone when this first shows (a debug start): launched, without the show.
        if (!launched[pod] && escape.guards[alien]?.state === 'gone') launch(pod, first);
      });
      first = false;
      for (const hatch of hatches) hatch.update(seconds, dt);
      for (const flight of [...flights]) {
        flight.t = Math.min(1, flight.t + dt / FLIGHT_SECONDS);
        const { from, to } = flightOf(flight.pod);
        // Off slowly, then away: it eases out from the hull.
        const k = flight.t * flight.t;
        flight.body.position.set(
          from.x + (to.x - from.x) * k,
          from.y + (to.y - from.y) * k,
          from.z + (to.z - from.z) * k
        );
        flight.body.rotation.z = flight.t * 0.6;
        if (flight.t < 1) continue;
        // Out of sight: left hidden, freed with the room.
        flight.body.visible = false;
        flights.splice(flights.indexOf(flight), 1);
      }
    }
  };
}
