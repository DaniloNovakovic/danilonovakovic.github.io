import type { Point3 } from './aim';
import type { CameraPlan } from './cameras';

/**
 * Hacking, its second step (#188): hold the action on a terminal and a small
 * card comes up of a few big choices, `1`–`3` on desktop or a tap on touch.
 * The world doesn't pause while it's up.
 */

/** What a terminal can do: turn the cameras off for a while, open a locked door, calm the alarm. */
export type HackChoice = 'cameras' | 'door' | 'alarm';

/** A terminal on a wall: its screen (what you aim at to use it), and the choices its card offers, in order. */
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
