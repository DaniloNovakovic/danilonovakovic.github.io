import { endingAt, type Flight, type FlightPlan } from '@/game/core/realWorld/flight';

/**
 * The warm white the dive fades to (#317), and the homecoming begins on: the
 * takeover holds the story stop on the same colour.
 */
export const WARM_WHITE = '#fbf3e4';

/**
 * The dive home (#317), over the view: Earth fills it, then the atmosphere's
 * pale glow comes in from the edges, clouds rush out from the middle past
 * Danilo, and it fades to warm white. Soft edges, nothing sharp, nothing
 * flashes. Under reduced motion nothing rushes: the clouds crossfade in,
 * still, then the white.
 */
const DIVE_STYLE = {
  /** The atmosphere: a pale blue glow in from the edges, this strong at most. */
  air: { colour: '200, 222, 240', most: 0.7 },
  /** Cloud banks: this many, each rushing out from the middle this many times over the dive. */
  clouds: { count: 6, rushes: 2.5, from: 0.3, to: 4.5 },
  /** Under reduced motion: how big the still clouds are, and how strong at most. */
  still: { scale: 1.6, most: 0.85 }
} as const;

/** A bank of cloud: a few soft white blobs round the middle, `i` placing them. */
function cloudBank(i: number) {
  const blobs = [0, 1, 2, 3].map((k) => {
    const angle = i * 1.7 + k * 1.57;
    const x = 50 + 28 * Math.cos(angle);
    const y = 50 + 22 * Math.sin(angle);
    return `radial-gradient(ellipse 34% 22% at ${x.toFixed(1)}% ${y.toFixed(1)}%, rgba(255, 252, 246, 0.95), rgba(255, 252, 246, 0) 70%)`;
  });
  const div = document.createElement('div');
  div.style.cssText = `position:absolute;inset:-10%;opacity:0;background:${blobs.join(',')};will-change:transform,opacity;`;
  return div;
}

/** Cloud bank `i` of `count`, `dive` of the way down: how big (rushing out past Danilo) and how strong. */
export function cloudAt(i: number, dive: number, reducedMotion: boolean): { scale: number; opacity: number } {
  const { clouds, still } = DIVE_STYLE;
  if (reducedMotion) return { scale: still.scale + i * 0.15, opacity: dive * still.most };
  if (dive <= 0) return { scale: clouds.from, opacity: 0 };
  const p = (dive * clouds.rushes + i / clouds.count) % 1;
  // Each comes up small in the middle, swells past, and thins out as it goes.
  return {
    scale: clouds.from + (clouds.to - clouds.from) * p * p,
    opacity: Math.sin(Math.PI * p) * Math.min(1, dive * 3)
  };
}

export function createFlightDive(plan: FlightPlan, host: HTMLElement, reducedMotion: boolean) {
  const root = document.createElement('div');
  root.setAttribute('aria-hidden', 'true');
  root.dataset.testid = 'flight-dive';
  root.style.cssText = 'position:absolute;inset:0;pointer-events:none;overflow:hidden;';
  const air = document.createElement('div');
  air.style.cssText = `position:absolute;inset:0;opacity:0;background:radial-gradient(ellipse at center, rgba(${DIVE_STYLE.air.colour}, 0.15) 30%, rgba(${DIVE_STYLE.air.colour}, 1) 100%);`;
  const banks = Array.from({ length: DIVE_STYLE.clouds.count }, (_, i) => cloudBank(i));
  const white = document.createElement('div');
  white.style.cssText = `position:absolute;inset:0;opacity:0;background:${WARM_WHITE};`;
  root.append(air, ...banks, white);
  host.append(root);
  return {
    /** The dive as `flight` has it: nothing before the ending. */
    show(flight: Flight) {
      const { dive, white: fade } = flight.phase === 'cleared' ? endingAt(plan, flight.homeT) : { dive: 0, white: 0 };
      root.style.display = dive > 0 || fade > 0 ? '' : 'none';
      air.style.opacity = String(dive * DIVE_STYLE.air.most);
      banks.forEach((bank, i) => {
        const { scale, opacity } = cloudAt(i, dive, reducedMotion);
        bank.style.transform = `scale(${scale.toFixed(3)})`;
        bank.style.opacity = opacity.toFixed(3);
      });
      white.style.opacity = fade.toFixed(3);
    },
    dispose() {
      root.remove();
    }
  };
}
