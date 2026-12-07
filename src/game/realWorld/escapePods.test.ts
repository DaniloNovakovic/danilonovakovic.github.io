import { describe, expect, it } from 'vitest';
import { createPodThunk } from './escapePods';

/**
 * A launching pod's thunk (#230) plays through the real world's one shared
 * AudioContext, started by the player's clicks and keys (audio rule 2), and is
 * silent (no errors) where there's no Web Audio.
 */

/** Just enough of Web Audio to count the sources started on it. */
function fakeAudio() {
  const started: object[] = [];
  const param = () => ({
    value: 0,
    setValueAtTime() {},
    exponentialRampToValueAtTime() {}
  });
  const node = () => ({
    gain: param(),
    frequency: param(),
    type: '',
    connect: (next: unknown) => next
  });
  const source = () => {
    const it = { ...node(), buffer: null, start: () => started.push(it), stop() {} };
    return it;
  };
  const context = {
    currentTime: 0,
    sampleRate: 8000,
    destination: node(),
    createGain: node,
    createBiquadFilter: node,
    createOscillator: source,
    createBufferSource: source,
    createBuffer: (_channels: number, length: number) => ({ getChannelData: () => new Float32Array(length) })
  };
  return { audio: { context: () => context as unknown as AudioContext }, started };
}

describe("a launching pod's thunk (#230)", () => {
  it('plays through the shared context', () => {
    const fake = fakeAudio();
    createPodThunk(fake.audio).play();
    // The knock and the clamps' clunk.
    expect(fake.started).toHaveLength(2);
  });

  it('is silent, and throws nothing, without Web Audio', () => {
    expect(() => createPodThunk({ context: () => null }).play()).not.toThrow();
  });
});
