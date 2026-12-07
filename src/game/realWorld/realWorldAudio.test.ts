import { describe, expect, it } from 'vitest';
import { createRealWorldAudio } from './realWorldAudio';

/**
 * The real world's AudioContext starts from an input gesture (audio rule 2):
 * browsers that gate Web Audio on a user activation only let it run from one.
 */

function fakeContext(state: AudioContextState = 'suspended') {
  const context = {
    state,
    resumed: 0,
    closed: false,
    resume() {
      context.resumed++;
      context.state = 'running';
      return Promise.resolve();
    },
    close() {
      context.closed = true;
      return Promise.resolve();
    }
  };
  return context;
}

describe('the real world’s audio (#224, #225)', () => {
  it('starts its context on the first gesture, from inside it', () => {
    const target = new EventTarget();
    const made = fakeContext();
    const audio = createRealWorldAudio(target, () => made as unknown as AudioContext);
    target.dispatchEvent(new Event('keydown'));
    expect(made.resumed).toBe(1);
    expect(audio.context()).toBe(made);
  });

  it('made from a frame before any gesture, it waits suspended for the next one', () => {
    const target = new EventTarget();
    const made = fakeContext();
    const audio = createRealWorldAudio(target, () => made as unknown as AudioContext);
    expect(audio.context()).toBe(made);
    expect(made.resumed).toBe(0);
    target.dispatchEvent(new Event('pointerdown'));
    expect(made.resumed).toBe(1);
  });

  it('is null, without throwing, where Web Audio won’t start', () => {
    const target = new EventTarget();
    const audio = createRealWorldAudio(target, () => {
      throw new Error('no Web Audio');
    });
    expect(() => target.dispatchEvent(new Event('touchend'))).not.toThrow();
    expect(audio.context()).toBeNull();
  });

  it('closes its context and stops listening once disposed', () => {
    const target = new EventTarget();
    const made = fakeContext();
    const audio = createRealWorldAudio(target, () => made as unknown as AudioContext);
    audio.context();
    audio.dispose();
    target.dispatchEvent(new Event('keydown'));
    expect(made.closed).toBe(true);
    expect(made.resumed).toBe(0);
    expect(audio.context()).toBeNull();
  });
});
