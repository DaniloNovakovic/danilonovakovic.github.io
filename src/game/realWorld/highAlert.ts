import type { Escape, EscapePlan } from '@/game/core/realWorld';
import type { BuiltRoom } from './buildRoom';
import { alarmPanel, type AlarmWords } from './deckProps';

/** Words the alarm panels show, from the i18n messages. */
export interface HighAlertText {
  alarmScreen: AlarmWords;
}

/** How far an alarm panel stands out from its wall: the plan's point is its face. */
const PANEL_DEPTH = 0.05;
/** On high alert, the red frame round the screen pulses this often (held steady under reduced motion). */
const PULSE_SECONDS = 1.6;
const PULSE_LOW = 0.45;
const STEADY = 0.8;

export interface HighAlertView {
  /**
   * Show the alarm panels and the high-alert frame as the escape has them;
   * `hacking` is the panel (in the plan's order) being hacked and how far it's got.
   */
  show(escape: Escape, hacking: { panel: number; progress: number } | null, seconds: number): void;
  dispose(): void;
}

/**
 * High alert, drawn (#187): the alarm panels on the walls (hacked dark, their
 * lamps flashing on high alert), and while it's on, a red frame round the
 * screen, pulsing slowly (held steady under reduced motion). Rendered from
 * the core's `Escape`; no rules here.
 */
export function createHighAlert(
  deck: BuiltRoom,
  plan: EscapePlan,
  overlay: HTMLElement,
  text: HighAlertText
): HighAlertView {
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
  frame.dataset.highAlert = 'off';
  frame.className = 'pointer-events-none absolute inset-0 hidden';
  frame.style.boxShadow = 'inset 0 0 0 4px rgba(255,91,74,0.75), inset 0 0 48px rgba(255,91,74,0.4)';
  overlay.prepend(frame);
  let shownOn = false;

  const showFrame = (on: boolean, seconds: number) => {
    if (on !== shownOn) {
      shownOn = on;
      frame.classList.toggle('hidden', !on);
      frame.dataset.highAlert = on ? 'on' : 'off';
    }
    if (!on) return;
    const pulse = 0.5 + 0.5 * Math.sin((seconds / PULSE_SECONDS) * Math.PI * 2);
    // Steps of a few percent: no need to restyle every frame.
    const opacity = reducedMotion ? STEADY : Math.round((PULSE_LOW + (1 - PULSE_LOW) * pulse) * 20) / 20;
    frame.style.opacity = String(opacity);
  };

  return {
    show(escape, hacking, seconds) {
      const on = !!escape.highAlert;
      panels.forEach((panel, i) => {
        const progress = hacking?.panel === i ? hacking.progress : 0;
        const shown = escape.panelsHacked[i] ? 'hacked' : progress > 0 ? 'hacking' : on ? 'alert' : 'idle';
        panel.show(shown, progress, seconds);
      });
      showFrame(on, seconds);
    },
    dispose() {
      for (const panel of panels) panel.dispose();
      frame.remove();
    }
  };
}
