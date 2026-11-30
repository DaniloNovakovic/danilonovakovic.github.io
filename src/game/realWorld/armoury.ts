import type { Escape, EscapePlan } from '@/game/core/realWorld';
import type { BuiltRoom } from './buildRoom';
import { paPanel, releaseButton, type PaWords } from './deckProps';

/** Words the armoury's switches show and say, from the i18n messages. */
export interface ArmouryText {
  paScreen: PaWords;
  /** The PA, as a caption: calling break time, and the chime that ends it. */
  announceBreak: string;
  announceBack: string;
  /** The PA, as a caption (#187): an alarm raised, and high alert dying down. */
  announceHighAlert: string;
  announceStandDown: string;
}

/** How long a PA caption stays up. */
const CAPTION_SECONDS = 4;
/** Where the desk's top is, for the release button to sit on. */
const DESK_TOP = 0.96;
/** How far the PA panel stands out from its wall: the plan's point is its face. */
const PANEL_DEPTH = 0.05;

/** Break time as the PA tells it: not on, called (until the chime), or chimed (on their way back). */
type BreakPhase = 'none' | 'called' | 'chimed';
const breakPhase = ({ breakTime }: Escape): BreakPhase =>
  !breakTime ? 'none' : breakTime.left > 0 ? 'called' : 'chimed';

export interface Armoury {
  /** Show the cage, the release button and the PA panel as the escape has them; `hacking` is how far the PA's hijack has got. */
  show(escape: Escape, hacking: number, dt: number): void;
  dispose(): void;
}

/**
 * The two ways into the armoury cage (#184), drawn: the cage door swinging
 * open and the blaster gone from it, the release button on the officer's
 * desk, the PA panel by the galley sink with its "hijacking…" screen, and the
 * PA's announcements as captions (break time, and high alert going on and off).
 * Rendered from the core's `Escape`; no rules here.
 */
export function createArmoury(deck: BuiltRoom, plan: EscapePlan, overlay: HTMLElement, text: ArmouryText): Armoury {
  const button = releaseButton(deck.kit);
  button.root.position.set(plan.cage.button.x, DESK_TOP, plan.cage.button.z);
  const panel = paPanel(deck.kit, text.paScreen);
  const { x, y, z } = plan.breakTime.panel;
  // On the break room's north wall, facing into the room (+z).
  panel.root.position.set(x, y, z - PANEL_DEPTH);
  deck.root.add(button.root, panel.root);

  const caption = document.createElement('p');
  caption.setAttribute('role', 'status');
  caption.className =
    'pointer-events-none absolute left-1/2 top-[max(2.5rem,calc(env(safe-area-inset-top)+1.5rem))] hidden max-w-[90vw] -translate-x-1/2 text-center text-sm italic text-[#ffd36e] [text-shadow:0_1px_2px_#000]';
  overlay.append(caption);
  let captionLeft = 0;
  const say = (words: string) => {
    caption.textContent = words;
    caption.classList.remove('hidden');
    captionLeft = CAPTION_SECONDS;
  };

  const fadeCaption = (dt: number) => {
    if (captionLeft <= 0) return;
    captionLeft -= dt;
    if (captionLeft <= 0) caption.classList.add('hidden');
  };

  /** Where break time was last frame: what changed is announced. */
  let was: BreakPhase = 'none';
  const announce = (now: BreakPhase) => {
    if (now === was) return;
    if (now === 'called') say(text.announceBreak);
    else if (now === 'chimed') say(text.announceBack);
    was = now;
  };

  /** Whether high alert was on last frame: going on or off is announced. */
  let wasOnAlert = false;
  const announceAlert = (on: boolean) => {
    if (on === wasOnAlert) return;
    say(on ? text.announceHighAlert : text.announceStandDown);
    wasOnAlert = on;
  };

  return {
    show(escape, hacking, dt) {
      deck.cage?.setOpen(escape.cageOpen);
      deck.cage?.setTaken(escape.armed);
      button.setPressed(escape.cageOpen);
      const phase = breakPhase(escape);
      announce(phase);
      announceAlert(!!escape.highAlert);
      panel.show(phase === 'called' ? 'break' : hacking > 0 ? 'hijacking' : 'idle', hacking);
      fadeCaption(dt);
    },
    dispose() {
      caption.remove();
    }
  };
}
