import type { AlertLevel, Escape, EscapePlan } from '@/game/core/realWorld';
import type { BuiltRoom } from './buildRoom';
import { alarmPanel, type AlarmWords } from './deckProps';

/** Words the alarm panels show, from the i18n messages. */
export interface ShipAlertText {
  alarmScreen: AlarmWords;
}

/** How far an alarm panel stands out from its wall: the plan's point is its face. */
const PANEL_DEPTH = 0.05;
/** On alarm, the red frame round the screen pulses this often (held steady under reduced motion). */
const PULSE_SECONDS = 1.6;
const PULSE_LOW = 0.45;
const STEADY = 0.8;
/** Searching (`alert`), the frame is amber and held steady, fainter than the alarm's. */
const SEARCH_OPACITY = 0.55;

/** The frame round the screen at each level above calm. */
const FRAME_SHADOW: Readonly<Record<Exclude<AlertLevel, 'calm'>, string>> = {
  alarm: 'inset 0 0 0 4px rgba(255,91,74,0.75), inset 0 0 48px rgba(255,91,74,0.4)',
  alert: 'inset 0 0 0 3px rgba(255,190,80,0.6), inset 0 0 36px rgba(255,190,80,0.3)'
};

export interface ShipAlertView {
  /**
   * Show the alarm panels and the frame round the screen as the escape has
   * them; `hacking` is the panel (in the plan's order) being hacked and how far it's got.
   */
  show(escape: Escape, hacking: { panel: number; progress: number } | null, seconds: number): void;
  dispose(): void;
}

/**
 * The ship's alert, drawn (#187, #265): the alarm panels on the walls (hacked
 * dark, their lamps flashing on alarm), and a frame round the screen while the
 * ship is above calm: red and pulsing slowly on alarm (held steady under
 * reduced motion), amber and steady while the crew search. Rendered from the
 * core's `Escape`; no rules here.
 */
export function createShipAlertView(
  deck: BuiltRoom,
  plan: EscapePlan,
  overlay: HTMLElement,
  text: ShipAlertText
): ShipAlertView {
  const { reducedMotion } = deck.kit;
  const panels = plan.alarm.panels.map(({ face }) => {
    const panel = alarmPanel(deck.kit, text.alarmScreen);
    // On a north wall, facing into the room (+z).
    panel.root.position.set(face.x, face.y, face.z - PANEL_DEPTH);
    deck.rootAt(face.x, face.z).add(panel.root);
    return panel;
  });

  const frame = document.createElement('div');
  frame.setAttribute('aria-hidden', 'true');
  frame.dataset.shipAlert = 'calm';
  frame.className = 'pointer-events-none absolute inset-0 hidden';
  overlay.prepend(frame);
  let shownLevel: AlertLevel = 'calm';

  const showFrame = (level: AlertLevel, seconds: number) => {
    if (level !== shownLevel) {
      shownLevel = level;
      frame.classList.toggle('hidden', level === 'calm');
      frame.dataset.shipAlert = level;
      if (level !== 'calm') frame.style.boxShadow = FRAME_SHADOW[level];
      if (level === 'alert') frame.style.opacity = String(SEARCH_OPACITY);
    }
    if (level !== 'alarm') return;
    const pulse = 0.5 + 0.5 * Math.sin((seconds / PULSE_SECONDS) * Math.PI * 2);
    // Steps of a few percent: no need to restyle every frame.
    const opacity = reducedMotion ? STEADY : Math.round((PULSE_LOW + (1 - PULSE_LOW) * pulse) * 20) / 20;
    frame.style.opacity = String(opacity);
  };

  return {
    show(escape, hacking, seconds) {
      const { level } = escape.shipAlert;
      panels.forEach((panel, i) => {
        const progress = hacking?.panel === i ? hacking.progress : 0;
        const shown = escape.panelsHacked[i]
          ? 'hacked'
          : progress > 0
            ? 'hacking'
            : level === 'alarm'
              ? 'alert'
              : 'idle';
        panel.show(shown, progress, seconds);
      });
      showFrame(level, seconds);
    },
    dispose() {
      for (const panel of panels) panel.dispose();
      frame.remove();
    }
  };
}
