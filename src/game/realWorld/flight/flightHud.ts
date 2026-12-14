import { Vector3, type Camera } from 'three';
import type { Flight, Vec } from '@/game/core/realWorld/flight';
import { HUD_INK } from './flightLook';

/**
 * The flight's HUD look (#276, #277, #274): the heat bar's ink as it fills,
 * and how a score pop rises and fades.
 */
export const HUD_STYLE = {
  heat: { ...HUD_INK.heat, warmAt: 0.5, hotAt: 0.8 },
  /** A pop rises this many CSS pixels over its time (none under reduced motion), then it's gone. */
  pop: { seconds: 0.9, rise: 36 }
} as const;

/** At most this many score pops at once: the oldest goes first. */
const POPS = 6;

/** Pen strokes across the bar, `gap` CSS pixels apart (0: solid), in `colour`. */
const hatched = (colour: string, gap: number) =>
  gap ? `repeating-linear-gradient(135deg, ${colour} 0 2px, transparent 2px ${gap}px)` : colour;

/**
 * The heat bar's fill as it heats: sparse cream strokes, then denser orange
 * ones, then solid red; so it reads in greyscale too, by how dense it is.
 */
const heatFill = (heat: number, locked: boolean) => {
  const { cool, warm, hot, warmAt, hotAt } = HUD_STYLE.heat;
  if (locked || heat >= hotAt) return hatched(hot, 0);
  return heat >= warmAt ? hatched(warm, 4) : hatched(cool, 6);
};

export interface FlightHud {
  /** A knock-out's points, popping up where it went (`height` above the field). */
  pop(at: Vec, height: number, points: number): void;
  /** The heat bar (only while the fire button fires the blaster: not on auto-fire) and the score, as `flight` has them. */
  show(flight: Flight, auto: boolean, seconds: number): void;
  /** Put each pop over where it went, on screen. Call after the camera has moved. */
  project(camera: Camera, width: number, height: number): void;
  dispose(): void;
}

function heatBar(overlay: HTMLElement) {
  const root = document.createElement('div');
  root.setAttribute('aria-hidden', 'true');
  root.className =
    'pointer-events-none absolute bottom-3 left-1/2 flex -translate-x-1/2 flex-col items-center gap-1 font-(family-name:--font-ui) text-sm font-bold';
  root.style.color = HUD_INK.text;
  root.style.transition = 'opacity 1.2s';
  const label = document.createElement('div');
  const bar = document.createElement('div');
  bar.className = `h-3 w-36 overflow-hidden ${HUD_INK.box}`;
  const fill = document.createElement('div');
  fill.className = 'h-full origin-left';
  bar.append(fill);
  root.append(label, bar);
  overlay.append(root);
  return { root, label, fill };
}

function scoreBoard(overlay: HTMLElement) {
  const root = document.createElement('div');
  root.className = `pointer-events-none absolute right-3 top-10 px-2 py-1 font-(family-name:--font-ui) text-base font-bold ${HUD_INK.box}`;
  root.style.color = HUD_INK.text;
  root.setAttribute('aria-label', 'Score');
  overlay.append(root);
  return root;
}

function popSlot(overlay: HTMLElement) {
  const root = document.createElement('div');
  root.setAttribute('aria-hidden', 'true');
  root.className =
    'pointer-events-none absolute -translate-x-1/2 -translate-y-full font-(family-name:--font-ui) text-lg font-bold leading-none [text-shadow:0_0_3px_#000,0_1px_2px_#000]';
  root.style.color = HUD_INK.text;
  root.style.display = 'none';
  overlay.append(root);
  return { root, at: { x: 0, y: 0 }, height: 0, born: -Infinity };
}

/**
 * The flight's HUD (#276, #277), over the view: the blaster's heat bar along
 * the bottom (a label that says "Overheated" while it's locked out, so it
 * reads without colour or motion), the score at the top right, and each
 * knock-out's points popping up where it went.
 */
export function createFlightHud(overlay: HTMLElement, reducedMotion: boolean): FlightHud {
  const heat = heatBar(overlay);
  const score = scoreBoard(overlay);
  const pops = Array.from({ length: POPS }, () => popSlot(overlay));
  const head = new Vector3();
  let nextPop = 0;
  let now = 0;
  let shown = { heat: -1, locked: false, auto: false, score: -1 };

  return {
    pop(at, height, points) {
      const slot = pops[nextPop];
      nextPop = (nextPop + 1) % POPS;
      slot.root.textContent = `+${points}`;
      slot.at = { ...at };
      slot.height = height;
      slot.born = now;
    },
    show(flight, auto, seconds) {
      now = seconds;
      const level = Math.round(flight.heat * 40) / 40;
      const locked = flight.locked > 0;
      if (level !== shown.heat || locked !== shown.locked || auto !== shown.auto) {
        heat.root.style.display = auto ? 'none' : 'flex';
        heat.label.textContent = locked ? 'Overheated' : 'Heat';
        heat.fill.style.transform = `scaleX(${level})`;
        heat.fill.style.background = heatFill(level, locked);
        heat.label.style.color = locked ? HUD_STYLE.heat.hot : '';
      }
      // Past the last wave (#244), nothing to fire: the bar fades out of Earth's way. The score stays.
      heat.root.style.opacity = flight.phase === 'cleared' ? '0' : '';
      if (flight.score !== shown.score) score.textContent = `Score ${flight.score}`;
      shown = { heat: level, locked, auto, score: flight.score };
    },
    project(camera, width, height) {
      for (const slot of pops) {
        const since = now - slot.born;
        const live = since >= 0 && since < HUD_STYLE.pop.seconds;
        slot.root.style.display = live ? 'block' : 'none';
        if (!live) continue;
        const f = since / HUD_STYLE.pop.seconds;
        head.set(slot.at.x, slot.height, -slot.at.y).project(camera);
        const rise = reducedMotion ? 0 : HUD_STYLE.pop.rise * (1 - (1 - f) ** 2);
        slot.root.style.left = `${((head.x + 1) / 2) * width}px`;
        slot.root.style.top = `${((1 - head.y) / 2) * height - rise}px`;
        slot.root.style.opacity = String(f < 0.6 ? 1 : (1 - f) / 0.4);
      }
    },
    dispose() {
      heat.root.remove();
      score.remove();
      for (const slot of pops) slot.root.remove();
    }
  };
}
