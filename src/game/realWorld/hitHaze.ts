import { hurtLevel, type Hurt } from '@/game/core/realWorld';

/** A fresh hit jolts the view this long (never under reduced motion), and flares the haze. */
const JOLT_SECONDS = 0.3;
const JOLT_ROLL = 0.05;
const FLARE = 0.35;

export interface HitHaze {
  /** Show Danilo's hit meter as of `hurt`, `seconds` on the game clock. */
  show(hurt: Hurt | null, seconds: number): void;
  /** The view's roll from a fresh hit, in radians; always 0 under reduced motion. */
  readonly jolt: number;
  dispose(): void;
}

/**
 * Hit by a stun bolt (#186): the screen edges go blue and fuzzy, more with
 * each hit, and clear as the meter refills. No bars or numbers; it sits
 * under the light eye and the markers. A fresh hit jolts the view, except
 * under reduced motion, where the haze only fades.
 */
export function createHitHaze(overlay: HTMLElement, reducedMotion: boolean): HitHaze {
  const haze = document.createElement('div');
  haze.setAttribute('aria-hidden', 'true');
  haze.className = 'pointer-events-none absolute inset-0 opacity-0';
  haze.style.background =
    'radial-gradient(ellipse at center, transparent 35%, rgba(84,140,255,0.35) 70%, rgba(40,70,200,0.8) 100%)';
  // Fuzzy only at the edges: the blur is masked to them.
  const mask = 'radial-gradient(ellipse at center, transparent 45%, #000 85%)';
  haze.style.backdropFilter = 'blur(3px)';
  haze.style.setProperty('-webkit-backdrop-filter', 'blur(3px)');
  haze.style.maskImage = mask;
  haze.style.setProperty('-webkit-mask-image', mask);
  overlay.prepend(haze);
  let shown = -1;
  let jolt = 0;
  return {
    get jolt() {
      return jolt;
    },
    show(hurt, seconds) {
      const level = hurt ? hurtLevel(hurt) : 0;
      const fresh = hurt && hurt.sinceHit < JOLT_SECONDS ? 1 - hurt.sinceHit / JOLT_SECONDS : 0;
      jolt = reducedMotion || !fresh ? 0 : Math.sin(seconds * 55) * JOLT_ROLL * fresh;
      // Steps of a few percent: no need to restyle every frame.
      const opacity = Math.round(Math.min(1, level + fresh * FLARE) * 40) / 40;
      if (opacity === shown) return;
      shown = opacity;
      haze.style.opacity = String(opacity);
    },
    dispose() {
      haze.remove();
    }
  };
}
