import { describe, expect, it } from 'vitest';
import { DECK_ESCAPE, isDozing, startEscape, type Escape } from '@/game/core/realWorld';
import { fakeAudio } from './fakeAudio';
import { createSnores, snoreLoudness } from './snoring';

/**
 * A dozing alien snores (#225): heard near it, louder the nearer, gone the
 * moment it wakes, and silent (no errors) where there's no Web Audio.
 */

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
    const fake = fakeAudio();
    const snores = createSnores(fake.audio);
    snores.show(escape, { x: at.x - 1.5, z: at.z });
    expect(fake.playing.size).toBeGreaterThan(0);
    snores.show(woken(escape), { x: at.x - 1.5, z: at.z });
    expect(fake.playing.size).toBe(0);
  });

  it("isn't heard from across the deck", () => {
    const fake = fakeAudio();
    createSnores(fake.audio).show(escape, { x: at.x - 30, z: at.z });
    expect(fake.playing.size).toBe(0);
  });

  it('hushes when told (paused, caught, off the deck)', () => {
    const fake = fakeAudio();
    const snores = createSnores(fake.audio);
    snores.show(escape, { x: at.x - 1.5, z: at.z });
    snores.hush();
    expect(fake.playing.size).toBe(0);
  });

  it('stays silent, without throwing, where Web Audio won’t start', () => {
    const snores = createSnores({ context: () => null });
    expect(() => {
      snores.show(escape, { x: at.x - 1.5, z: at.z });
      snores.show(escape, { x: at.x - 1.5, z: at.z });
      snores.dispose();
    }).not.toThrow();
  });
});
