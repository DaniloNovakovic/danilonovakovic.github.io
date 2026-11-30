import { PerspectiveCamera } from 'three';
import { describe, expect, it } from 'vitest';
import { createHeldBlaster } from './heldBlaster';
import { makeToon } from './toon';

const held = (reducedMotion: boolean) =>
  createHeldBlaster({ toon: makeToon(), animate() {}, reducedMotion }, new PerspectiveCamera());

describe('the blaster in hand', () => {
  it('kicks the view up a touch on a shot, and it settles', () => {
    const gun = held(false);
    gun.fire(4);
    expect(gun.kick).toBeGreaterThan(0);
    gun.show({ heat: 0.25, overheated: false, sinceShot: 0 }, 1, 1);
    expect(gun.kick).toBeLessThan(1e-4);
  });

  it('never kicks the view under reduced motion', () => {
    const gun = held(true);
    gun.fire(4);
    expect(gun.kick).toBe(0);
    gun.fire(null);
    expect(gun.kick).toBe(0);
  });
});
