import type { Point3 } from './aim';
import type { CameraPlan } from './cameras';

/**
 * Hacking, its second step (#188, #202): hold the action on a terminal (or the
 * PA panel) and Danilo steps up to its screen, a few big choices on it, as
 * many as he likes in one visit. The world doesn't pause while he's at it.
 */

/**
 * What a screen switches (#202): the cameras (off for a while), the side
 * room's locked door, the alarm system (a terminal's); a hull breach (the
 * bridge checkpoint's damage-control panel, #189, or the bridge's abandon-ship panel, #271); break time (the PA panel's). Break time and
 * the breach are called but never called off.
 */
export type HackChoice = 'cameras' | 'door' | 'alarm' | 'breach' | 'break';

/**
 * A screen's switch as the deck stands: `on` (cameras watching, the side door
 * locked, the alarm system live, a hull breach or break time called) or `off`.
 */
export type ChoiceStatus = 'on' | 'off';

/** A terminal on a wall: its screen (what you aim at to use it), and the choices on it, in order. */
export interface Terminal {
  id: string;
  face: Point3;
  choices: readonly HackChoice[];
}

/** The deck's terminals, and the cameras they turn off. */
export interface HackPlan {
  terminals: readonly Terminal[];
  cameras: readonly CameraPlan[];
}
