import { visibilityAt, type RealWorldRoom } from '@/game/core/realWorld';

/**
 * Night vision (#305): where no light reaches round Danilo, the view goes to a
 * grainy, low-colour green instead of near-black, so the room still reads.
 * Only the view: nothing in the rules changes (the aliens still make him out
 * only up close in the dark, and he sees them as ever).
 */
export const NIGHT_VISION = {
  /** Fully on where the light round him is at the dark floor; off once it's this visible (`visibilityAt`). */
  litFrom: 0.15,
  /** The look ahead: a spot this far in front of him counts too, so walking up to a pool fades it out. */
  ahead: 2,
  /** Fading in or out takes about this long: no flashing. */
  fadeSeconds: 0.6,
  /** The grain is redrawn this many times a second; held still under reduced motion. */
  grainPerSecond: 12
} as const;

const smooth = (t: number) => t * t * (3 - 2 * t);

/**
 * How fully dark it is round (x, z) in `room`, 0..1, looking along `yaw`
 * (0 is north, -z): 1 where neither the spot he stands on nor the one ahead
 * has any light, 0 once either is lit to `NIGHT_VISION.litFrom`. The light,
 * not his crouch: it's what he sees by.
 */
export function darkAround(room: RealWorldRoom, x: number, z: number, yaw: number): number {
  const here = visibilityAt(room, x, z);
  const ahead = visibilityAt(room, x - Math.sin(yaw) * NIGHT_VISION.ahead, z - Math.cos(yaw) * NIGHT_VISION.ahead);
  return 1 - smooth(Math.min(1, Math.max(here, ahead) / NIGHT_VISION.litFrom));
}

export interface NightVision {
  /** How far on, 0..1, eased towards `dark` (`darkAround`, or 0 where there's none) over `dt` seconds. */
  step(dark: number, dt: number): number;
  /** The grain's seed: a new one a few times a second, or always the same under reduced motion. */
  readonly seed: number;
}

/** The fade in and out, and the grain's seed, for the ink pass to draw (`InkPass.setNight`). */
export function createNightVision(reducedMotion: boolean): NightVision {
  let amount = 0;
  let clock = 0;
  return {
    step(dark, dt) {
      clock += dt;
      amount += (dark - amount) * Math.min(1, dt / NIGHT_VISION.fadeSeconds);
      if (amount < 0.002) amount = 0;
      return amount;
    },
    get seed() {
      return reducedMotion ? 0 : Math.floor(clock * NIGHT_VISION.grainPerSecond) % 61;
    }
  };
}
