import type { Point3 } from './aim';
import type { CameraPlan } from './cameras';

/**
 * Hacking, its second step (#188, #202): hold the action on a terminal (or the
 * PA panel) and Danilo steps up to its screen, a few big choices on it, as
 * many as he likes in one visit. The world doesn't pause while he's at it.
 */

/**
 * What a screen can do: turn the cameras off for a while, open a locked door,
 * turn off the alarm system (a terminal's); call break time (the PA panel's).
 */
export type HackChoice = 'cameras' | 'door' | 'alarm' | 'break';

/** A choice on a screen as the deck stands: there to pick, done already, or locked (break time, on high alert). */
export type ChoiceStatus = 'ready' | 'done' | 'locked';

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
