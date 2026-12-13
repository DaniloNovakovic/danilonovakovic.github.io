import { ARMOURY_CAMERA, ARMOURY_DOOR, type AlertLevel, type Escape, type EscapePlan } from '@/game/core/realWorld';
import { deadCamera, workOrder } from './armouryProps';
import type { BuiltRoom } from './buildRoom';
import { blaster, releaseButton } from './deckProps';

/** Words the armoury's switches show and say, from the i18n messages. */
export interface ArmouryText {
  /** The PA, as a caption: calling break time, and the chime that ends it. */
  announceBreak: string;
  announceBack: string;
  /** The PA, as a caption (#265): the ship's alert going to alarm, coming down to a search, back to calm. */
  announceAlarm: string;
  announceSearch: string;
  announceStandDown: string;
  /** The PA, as a caption (#189): the hull breach faked from the checkpoint's damage-control panel. */
  announceBreach: string;
}

/** How long a PA caption stays up. */
const CAPTION_SECONDS = 4;
/** Where the desk's top is, for the release button to sit on. */
const DESK_TOP = 0.96;
/** The work order on the desk: on the pile of papers at the officer's right hand. */
const WORK_ORDER = { x: 16.55, y: 0.985, z: 41.35, turn: 0.2 - Math.PI / 2 };

/** Break time as the PA tells it: not on, called (until the chime), or chimed (on their way back). */
type BreakPhase = 'none' | 'called' | 'chimed';
const breakPhase = ({ breakTime }: Escape): BreakPhase =>
  !breakTime ? 'none' : breakTime.left > 0 ? 'called' : 'chimed';

export interface Armoury {
  /** Show the armoury and the release button as the escape has them, and the PA's announcements. */
  show(escape: Escape, dt: number): void;
  dispose(): void;
}

/**
 * The two ways into the armoury (#184, #212), drawn: its door sliding open and
 * its light coming on, the blaster gone from its pegs, the release button on
 * the officer's desk, the armoury's dead camera and the work order to fix it,
 * and the PA's announcements as captions (break time, the ship's alert
 * changing level, a hull breach). The PA panel itself is a screen (`deckScreens`, #202).
 * Rendered from the core's `Escape`; no rules here.
 */
export function createArmoury(deck: BuiltRoom, plan: EscapePlan, overlay: HTMLElement, text: ArmouryText): Armoury {
  const { kit } = deck;
  const button = releaseButton(kit);
  button.root.position.set(plan.cage.button.x, DESK_TOP, plan.cage.button.z);
  const gun = blaster(kit);
  gun.position.set(plan.cage.blaster.x, plan.cage.blaster.y, plan.cage.blaster.z);
  gun.rotation.z = 0.08;
  const { lens, look } = ARMOURY_CAMERA;
  const camera = deadCamera(kit, look + Math.PI, look);
  camera.root.position.set(lens.x, lens.y, lens.z);
  const order = workOrder(kit);
  order.position.set(WORK_ORDER.x, WORK_ORDER.y, WORK_ORDER.z);
  order.rotation.y = WORK_ORDER.turn;
  deck.root.add(button.root, gun, camera.root, order);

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

  /** The ship's alert level last frame: each change is announced. */
  let wasLevel: AlertLevel = 'calm';
  const alertWords: Readonly<Record<AlertLevel, string>> = {
    alarm: text.announceAlarm,
    alert: text.announceSearch,
    calm: text.announceStandDown
  };
  const announceAlert = (level: AlertLevel) => {
    if (level === wasLevel) return;
    say(alertWords[level]);
    wasLevel = level;
  };

  /** Whether a hull breach was sounding last frame: its going off is announced. */
  let wasBreached = false;

  return {
    show(escape, dt) {
      deck.armouryDoor?.setOpen(escape.cageOpen);
      deck.setStripsOn(ARMOURY_DOOR, escape.cageOpen);
      gun.visible = !escape.armed;
      button.setPressed(escape.cageOpen);
      const phase = breakPhase(escape);
      announce(phase);
      announceAlert(escape.shipAlert.level);
      if (escape.breach && !wasBreached) say(text.announceBreach);
      wasBreached = !!escape.breach;
      fadeCaption(dt);
    },
    dispose() {
      camera.dispose();
      caption.remove();
    }
  };
}
