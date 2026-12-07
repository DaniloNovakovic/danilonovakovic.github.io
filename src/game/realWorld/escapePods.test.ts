import { describe, expect, it } from 'vitest';
import { createPodThunk } from './escapePods';
import { fakeAudio } from './fakeAudio';

/**
 * A launching pod's thunk (#230) plays through the real world's one shared
 * AudioContext, started by the player's clicks and keys (audio rule 2), lets
 * its nodes go once played, and is silent (no errors) where there's no Web Audio.
 */

describe("a launching pod's thunk (#230)", () => {
  it('plays through the shared context', () => {
    const fake = fakeAudio();
    createPodThunk(fake.audio).play();
    // The knock and the clamps' clunk.
    expect(fake.started).toHaveLength(2);
  });

  it('lets its nodes go once it has played (audio rule 7)', () => {
    const fake = fakeAudio();
    createPodThunk(fake.audio).play();
    expect(fake.connected.size).toBeGreaterThan(0);
    fake.end();
    expect(fake.connected.size).toBe(0);
  });

  it('is silent, and throws nothing, without Web Audio', () => {
    expect(() => createPodThunk({ context: () => null }).play()).not.toThrow();
  });
});
