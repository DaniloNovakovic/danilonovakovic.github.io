import type { Point3 } from './aim';
import type { EscapePlan } from './escape';
import type { Floor } from './freightLift';

/** Something Danilo uses in the ship (#271): a terminal, a panel, a switch, a seat. */
export interface Usable {
  floor: Floor;
  /** What it is, for a check's messages. */
  id: string;
  /** What he aims at to use it: a screen or a panel's face, a button, a seat's back. */
  face: Point3;
}

/**
 * Everything on both floors that Danilo walks up to and uses (#271): the
 * terminals, the PA panel, the alarm panels, the armoury's release and its
 * blaster, the pilot seat, the lobby's call panel; upstairs, the lift's call panel, the logger, the corridor's breaker (#263) and the pages left open (#262).
 * What nothing may hide (a rib up the wall in front of it), and what has to
 * be in view on the way in.
 */
export function usablesOf(plan: EscapePlan): Usable[] {
  const deck = (id: string, face: Point3): Usable => ({ floor: 'deck', id, face });
  const upstairs = (id: string, face: Point3): Usable => ({ floor: 'upper', id, face });
  return [
    ...plan.hack.terminals.map(({ id, face }) => deck(`terminal ${id}`, face)),
    deck('PA panel', plan.breakTime.panel),
    ...plan.alarm.panels.map(({ id, face }) => deck(`alarm ${id}`, face)),
    deck('armoury release', plan.cage.button),
    deck('blaster', plan.cage.blaster),
    deck('pilot seat', { x: plan.bridge.seat.x, y: 1, z: plan.bridge.seat.z }),
    // The lobby's crew call panel: it wants a crew tag, but he walks up to it all the same.
    ...plan.room.furniture
      .filter(({ kind }) => kind === 'callPanel')
      .map(({ x, z }) => deck('lobby call panel', { x, y: 1.3, z })),
    upstairs('lift call panel', plan.lift.panel),
    upstairs('logger', plan.logger.face),
    upstairs('corridor breaker', plan.upstairs.breaker.handle),
    ...plan.upstairs.readables.map(({ id, face }) => upstairs(`page ${id}`, face))
  ];
}

/** The faces of what's used on `floor`: where its walls keep clear. */
export const usedFacesOn = (plan: EscapePlan, floor: Floor): Point3[] =>
  usablesOf(plan)
    .filter((usable) => usable.floor === floor)
    .map(({ face }) => face);
