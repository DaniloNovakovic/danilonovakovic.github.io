import { describe, expect, it } from 'vitest';
import type { Spot } from './freightLift';
import {
  alertEffect,
  CALM,
  isRaised,
  quietLeft,
  raiseShipAlert,
  SHIP_ALERT,
  stepShipAlert,
  stirShipAlert,
  type AlertSource,
  type ShipAlert
} from './shipAlert';

const DT = 1 / 30;
const CAMERA: AlertSource = { cause: 'camera', id: 'office', spot: { floor: 'upper', at: { x: 52, z: 25 } } };
const PANEL: AlertSource = { cause: 'panel', id: 'post', spot: { floor: 'deck', at: { x: 13, z: 38 } } };
const SEEN: Spot = { floor: 'upper', at: { x: 52.5, z: 23.4 } };
const { alarmQuietSeconds, alertQuietSeconds } = SHIP_ALERT;

/** `seconds` on with nobody seeing Danilo (or seen at `seen` every frame). */
function quiet(alert: ShipAlert, seconds: number, seen: Spot | null = null): ShipAlert {
  let now = alert;
  for (let t = 0; t < seconds - 1e-9; t += DT) now = stepShipAlert(now, seen, DT);
  return now;
}

describe('the ship’s alert (#265)', () => {
  it('starts calm, and calm stays calm however long nothing happens', () => {
    expect(CALM).toEqual({ level: 'calm', quiet: 0, source: null, lastSeen: null });
    expect(quiet(CALM, 300)).toBe(CALM);
    expect(isRaised(CALM)).toBe(false);
    expect(quietLeft(CALM)).toBeNull();
  });

  it('is raised to alarm by a source, remembering what raised it and where Danilo was', () => {
    const raised = raiseShipAlert(CALM, 'alarm', CAMERA, SEEN);
    expect(raised).toEqual({ level: 'alarm', quiet: 0, source: CAMERA, lastSeen: SEEN });
    expect(isRaised(raised)).toBe(true);
  });

  it('re-raised, starts its quiet spell over, takes the new source, and never comes down', () => {
    const halfway = quiet(raiseShipAlert(CALM, 'alarm', CAMERA, SEEN), alarmQuietSeconds / 2);
    expect(halfway.quiet).toBeGreaterThan(0);
    const again = raiseShipAlert(halfway, 'alarm', PANEL);
    expect(again).toMatchObject({ level: 'alarm', quiet: 0, source: PANEL, lastSeen: SEEN });
    // Raising a search on alarm keeps it on alarm.
    expect(raiseShipAlert(again, 'alert', CAMERA).level).toBe('alarm');
    // A search raised to alarm goes up.
    expect(raiseShipAlert({ ...CALM, level: 'alert' }, 'alarm', PANEL).level).toBe('alarm');
  });

  it('comes down through alert to calm, never straight from alarm to calm', () => {
    let now = raiseShipAlert(CALM, 'alarm', CAMERA, SEEN);
    const levels = new Set<string>();
    for (let t = 0; t < alarmQuietSeconds + alertQuietSeconds + 1; t += DT) {
      const next = stepShipAlert(now, null, DT);
      if (now.level === 'alarm') expect(next.level).not.toBe('calm');
      levels.add(next.level);
      now = next;
    }
    expect([...levels]).toEqual(['alarm', 'alert', 'calm']);
    expect(now).toBe(CALM);
  });

  it('takes its quiet spells from SHIP_ALERT: alarm to alert, then a longer one to calm', () => {
    const raised = raiseShipAlert(CALM, 'alarm', CAMERA, SEEN);
    expect(quiet(raised, alarmQuietSeconds - 0.5).level).toBe('alarm');
    const searching = quiet(raised, alarmQuietSeconds);
    expect(searching).toMatchObject({ level: 'alert', quiet: 0, source: CAMERA, lastSeen: SEEN });
    expect(quiet(searching, alertQuietSeconds - 0.5).level).toBe('alert');
    expect(quiet(searching, alertQuietSeconds)).toBe(CALM);
    expect(alertQuietSeconds).toBeGreaterThan(alarmQuietSeconds);
  });

  it('holds while anyone can see Danilo, following where he is', () => {
    const raised = raiseShipAlert(CALM, 'alarm', CAMERA, SEEN);
    const moved: Spot = { floor: 'deck', at: { x: 16, z: 13 } };
    const watched = quiet(raised, alarmQuietSeconds * 3, moved);
    expect(watched).toMatchObject({ level: 'alarm', quiet: 0, lastSeen: moved });
    // Out of sight, the spell starts from when he was last seen.
    expect(quiet(watched, alarmQuietSeconds - 0.5).level).toBe('alarm');
  });

  it('is stirred by a shot while raised (the quiet spell starts over), and not while calm', () => {
    const halfway = quiet(raiseShipAlert(CALM, 'alarm', CAMERA), alarmQuietSeconds / 2);
    expect(stirShipAlert(halfway)).toMatchObject({ level: 'alarm', quiet: 0 });
    expect(stirShipAlert(CALM)).toBe(CALM);
  });

  it('counts down to the next level for the HUD', () => {
    const raised = quiet(raiseShipAlert(CALM, 'alarm', CAMERA), 10);
    expect(quietLeft(raised)).toBeCloseTo(alarmQuietSeconds - 10, 3);
    expect(quietLeft({ ...CALM, level: 'alert' })).toBe(alertQuietSeconds);
  });

  it('quickens rounds and lengthens sight the higher it goes', () => {
    const [calm, alert, alarm] = (['calm', 'alert', 'alarm'] as const).map((level) => alertEffect({ ...CALM, level }));
    expect(calm).toEqual({ pace: 1, sight: 1 });
    expect(alert.pace).toBeGreaterThan(calm.pace);
    expect(alarm.pace).toBeGreaterThan(alert.pace);
    expect(alert.sight).toBeGreaterThan(calm.sight);
    expect(alarm.sight).toBeGreaterThan(alert.sight);
  });
});
