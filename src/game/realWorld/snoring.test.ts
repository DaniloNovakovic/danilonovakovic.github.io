import { describe, expect, it } from 'vitest';
import { DECK_ESCAPE, isDozing, startEscape, type Escape } from '@/game/core/realWorld';
import { createSnores, snoreLoudness } from './snoring';

/**
 * A dozing alien snores (#225): heard near it, louder the nearer, gone the
 * moment it wakes, and silent (no errors) where there's no Web Audio.
 */

/** Just enough of Web Audio to count what plays: every source started and not yet stopped. */
function fakeAudio() {
  const playing = new Set<object>();
  const param = () => ({
    value: 0,
    setValueAtTime() {},
    linearRampToValueAtTime() {},
    setTargetAtTime() {},
    cancelScheduledValues() {}
  });
  const node = () => ({
    gain: param(),
    frequency: param(),
    Q: param(),
    type: '',
    connect: (next: unknown) => next,
    disconnect() {}
  });
  const source = () => {
    const it = {
      ...node(),
      buffer: null,
      loop: false,
      onended: null,
      start: () => playing.add(it),
      stop: () => playing.delete(it)
    };
    return it;
  };
  const context = {
    currentTime: 0,
    sampleRate: 8000,
    state: 'running',
    destination: node(),
    createGain: node,
    createBiquadFilter: node,
    createOscillator: source,
    createBufferSource: source,
    createBuffer: (_channels: number, length: number) => ({ getChannelData: () => new Float32Array(length) }),
    resume: () => Promise.resolve(),
    close: () => Promise.resolve()
  };
  return { make: () => context as unknown as AudioContext, playing };
}

const escape = startEscape(DECK_ESCAPE);
const dozer = escape.guards.findIndex(isDozing);
const at = escape.guards[dozer]!.patrol;
const woken = (from: Escape): Escape => ({
  ...from,
  guards: from.guards.map((guard, i) => (i === dozer ? { ...guard, state: 'investigating' as const } : guard))
});

describe('a dozing alien snores (#225)', () => {
  it('starts the deck with one dozing (the desk guard)', () => {
    expect(dozer).toBeGreaterThanOrEqual(0);
  });

  it('is louder the nearer you are, and silent out of earshot', () => {
    expect(snoreLoudness(1)).toBeGreaterThan(snoreLoudness(5));
    expect(snoreLoudness(5)).toBeGreaterThan(0);
    expect(snoreLoudness(20)).toBe(0);
  });

  it('snores beside you, and stops the moment it wakes', () => {
    const audio = fakeAudio();
    const snores = createSnores(audio.make);
    snores.show(escape, { x: at.x - 1.5, z: at.z });
    expect(audio.playing.size).toBeGreaterThan(0);
    snores.show(woken(escape), { x: at.x - 1.5, z: at.z });
    expect(audio.playing.size).toBe(0);
  });

  it("isn't heard from across the deck", () => {
    const audio = fakeAudio();
    createSnores(audio.make).show(escape, { x: at.x - 30, z: at.z });
    expect(audio.playing.size).toBe(0);
  });

  it('hushes when told (paused, caught, off the deck)', () => {
    const audio = fakeAudio();
    const snores = createSnores(audio.make);
    snores.show(escape, { x: at.x - 1.5, z: at.z });
    snores.hush();
    expect(audio.playing.size).toBe(0);
  });

  it('stays silent, without throwing, where Web Audio won’t start', () => {
    const snores = createSnores(() => {
      throw new Error('no Web Audio');
    });
    expect(() => {
      snores.show(escape, { x: at.x - 1.5, z: at.z });
      snores.show(escape, { x: at.x - 1.5, z: at.z });
      snores.dispose();
    }).not.toThrow();
  });
});
