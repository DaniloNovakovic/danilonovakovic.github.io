import { describe, expect, it } from 'vitest';
import {
  aimedUpstairs,
  operate,
  retry,
  screenOf,
  shoot,
  startArmed,
  startEscape,
  stepEscape,
  LOGGER_SCREEN,
  type Escape
} from './escape';
import { escapeLog, type LogLine } from './escapeLog';
import { REAL_WORLD_EYE_HEIGHT } from './labRoom';
import { DECK_ESCAPE as PLAN } from './shipDeck';
import { CALM, isRaised, SHIP_ALERT } from './shipAlert';

const DT = 1 / 30;
const NORTH = 0;

/** Armed, in the break room, aiming north at the researcher at its drinks machine. */
const atResearcher = { x: 16.2, y: REAL_WORLD_EYE_HEIGHT, z: 8.6, yaw: NORTH, pitch: -0.1 };
const armed = (): Escape => ({ ...startEscape(PLAN), armed: true });
/** Inside the security post's corridor door, aiming at the officer at its desk. */
function atOfficer(escape: Escape) {
  const [x, z] = [13.5, 36.5];
  const { patrol } = escape.guards[1];
  const dx = patrol.x - x;
  const dz = patrol.z - z;
  const pitch = Math.atan2(1.25 - REAL_WORLD_EYE_HEIGHT, Math.hypot(dx, dz));
  return { x, y: REAL_WORLD_EYE_HEIGHT, z, yaw: Math.atan2(-dx, -dz), pitch };
}

/** The log as text, one string a line: `stunned researcher 1`, `shots 3`. */
const read = (escape: Escape) =>
  escapeLog(PLAN, escape).map((each: LogLine) => {
    if ('who' in each) return `${each.line} ${each.who.kind} ${each.who.n}`;
    if ('count' in each) return `${each.line} ${each.count}`;
    if ('camera' in each) return `${each.line} ${each.camera}`;
    return each.line;
  });

const HOW_IT_BEGAN = ['header', 'woke', 'vent', 'deck'];
const LEFT_ALONE = [
  'letBe researcher 1',
  'letBe officer 1',
  'letBe officer 2',
  'letBe officer 3',
  'letBe officer 4',
  'letBe researcher 2'
];

describe('the logger’s log of this escape (#233)', () => {
  it('names every alien the plan has, by kind and in order', () => {
    expect(PLAN.guards.map(({ kind }) => kind)).toEqual([
      'researcher',
      'officer',
      'officer',
      'officer',
      'officer',
      'researcher'
    ]);
  });

  it('a playthrough that stunned nobody: every alien left alone, no shots, nobody incapacitated', () => {
    expect(read(startEscape(PLAN))).toEqual([...HOW_IT_BEGAN, ...LEFT_ALONE, 'noStuns', 'continues']);
  });

  it('records the blaster taken, even never fired', () => {
    expect(read(armed())).toEqual([...HOW_IT_BEGAN, 'armed', ...LEFT_ALONE, 'noStuns', 'continues']);
  });

  it('records a stun: the shot, the alien stunned, no longer left alone', () => {
    const escape = shoot(PLAN, armed(), atResearcher).escape;
    expect(read(escape)).toEqual([
      ...HOW_IT_BEGAN,
      'armed',
      'shots 1',
      'stunned researcher 1',
      ...LEFT_ALONE.slice(1),
      'continues'
    ]);
  });

  it('records an officer hit once as struck, then stunned on the second hit', () => {
    let escape = shoot(PLAN, armed(), atOfficer(armed())).escape;
    expect(read(escape)).toContain('struck officer 1');
    expect(read(escape)).toContain('noStuns');
    expect(read(escape)).not.toContain('letBe officer 1');
    escape = stepEscape(PLAN, escape, null, 2);
    escape = shoot(PLAN, escape, atOfficer(escape)).escape;
    expect(read(escape)).toContain('stunned officer 1');
    expect(read(escape)).not.toContain('struck officer 1');
    expect(read(escape)).toContain('shots 2');
  });

  it('counts every shot, missed ones too', () => {
    let escape = armed();
    for (let i = 0; i < 3; i++) {
      escape = shoot(PLAN, escape, { ...atResearcher, yaw: Math.PI }).escape;
      escape = stepEscape(PLAN, escape, null, 2);
    }
    expect(escape.record.shots).toBe(3);
    expect(read(escape)).toContain('shots 3');
    expect(read(escape)).toContain('letBe researcher 1');
  });

  it('keeps a stun on record once the alien is shaken awake', () => {
    const escape = shoot(PLAN, armed(), atResearcher).escape;
    const revived: Escape = { ...escape, guards: startEscape(PLAN).guards };
    expect(read(revived)).toContain('stunned researcher 1');
  });

  it('records a camera shot dead', () => {
    const [west] = PLAN.hack.cameras;
    const from = { x: west.lens.x - 7, y: REAL_WORLD_EYE_HEIGHT, z: 49.5 };
    const view = {
      ...from,
      yaw: Math.atan2(-(west.lens.x - from.x), -(west.lens.z - from.z)),
      pitch: Math.atan2(west.lens.y - from.y, Math.hypot(west.lens.x - from.x, west.lens.z - from.z))
    };
    const escape = shoot(PLAN, startArmed(PLAN), view).escape;
    expect(read(escape)).toContain(`cameraDead ${west.id}`);
    expect(read(escape)).toContain('letBe researcher 1');
  });

  it('records a research floor camera shot dead, after the deck’s (#234)', () => {
    const [west] = PLAN.hack.cameras;
    const dead = { state: 'dead' as const, phase: 0 };
    const escape: Escape = {
      ...startArmed(PLAN),
      cameras: [dead, startArmed(PLAN).cameras[1]],
      upstairsCameras: [startArmed(PLAN).upstairsCameras[0], dead]
    };
    const lines = escapeLog(PLAN, escape).filter(({ line }) => line === 'cameraDead');
    expect(lines).toEqual([
      { line: 'cameraDead', camera: west.id },
      { line: 'cameraDead', camera: PLAN.upstairs.cameras[1].id }
    ]);
  });

  it('counts each time the ship went to high alert, not each frame it stayed on', () => {
    const [west] = PLAN.hack.cameras;
    const underWest = { x: west.lens.x, z: west.lens.z + 1.6 };
    let escape = startArmed(PLAN);
    for (let t = 0; t < west.period && !isRaised(escape.shipAlert); t += DT)
      escape = stepEscape(PLAN, escape, underWest, DT);
    expect(escape.shipAlert.level).toBe('alarm');
    for (let t = 0; t < 3; t += DT) escape = stepEscape(PLAN, escape, underWest, DT);
    expect(escape.record.alarms).toBe(1);
    expect(read(escape)).toContain('alarms 1');
    // Died down, then raised again: a second alarm.
    escape = { ...escape, shipAlert: CALM };
    for (let t = 0; t < west.period && !isRaised(escape.shipAlert); t += DT)
      escape = stepEscape(PLAN, escape, underWest, DT);
    expect(escape.record.alarms).toBe(2);
  });

  it('logs the ship coming down after an alarm: each search and each stand-down (#265)', () => {
    const raised = { ...startEscape(PLAN), shipAlert: { ...CALM, level: 'alarm' as const } };
    let escape: Escape = { ...raised, record: { ...raised.record, alarms: 1 } };
    for (let t = 0; t < SHIP_ALERT.alarmQuietSeconds + SHIP_ALERT.alertQuietSeconds + 1; t += DT)
      escape = stepEscape(PLAN, escape, null, DT);
    expect(escape.shipAlert).toEqual(CALM);
    expect(escape.record).toMatchObject({ alarms: 1, searches: 1, standDowns: 1 });
    expect(read(escape)).toEqual(expect.arrayContaining(['alarms 1', 'searches 1', 'standDowns 1']));
  });

  it('stands across a Try again: the logger saw it happen', () => {
    const escape = shoot(PLAN, armed(), atResearcher).escape;
    const again = retry(PLAN, { ...escape, caught: true }).escape;
    expect(again.record).toEqual(escape.record);
  });
});

describe('reading the logger (#233)', () => {
  const { face } = PLAN.logger;
  /** Upstairs, in front of the logger. */
  const atLogger = { x: face.x - 1.3, z: face.z };
  const lookingAt = (at: { x: number; z: number }) => {
    const dx = face.x - at.x;
    const dz = face.z - at.z;
    return {
      x: at.x,
      y: REAL_WORLD_EYE_HEIGHT,
      z: at.z,
      yaw: Math.atan2(-dx, -dz),
      pitch: Math.atan2(face.y - REAL_WORLD_EYE_HEIGHT, Math.hypot(dx, dz))
    };
  };

  it('is under the crosshair close up, and steps Danilo up to its screen: nothing to pick, only the log', () => {
    const escape = startEscape(PLAN);
    expect(aimedUpstairs(PLAN, escape, lookingAt(atLogger))).toBe('logger');
    expect(aimedUpstairs(PLAN, escape, lookingAt({ x: face.x - 6, z: face.z }))).toBeNull();
    const reading = operate(PLAN, escape, 'logger');
    expect(reading.screen).toBe(LOGGER_SCREEN);
    expect(screenOf(PLAN, reading.screen)?.choices).toEqual([]);
    // At it already: not offered again.
    expect(aimedUpstairs(PLAN, reading, lookingAt(atLogger))).toBeNull();
  });

  it('keeps him at it while he stands there, upstairs, and lets him go once he walks off', () => {
    let escape = operate(PLAN, startEscape(PLAN), 'logger');
    for (let t = 0; t < 2; t += DT) escape = stepEscape(PLAN, escape, null, DT, [], atLogger);
    expect(escape.screen).toBe(LOGGER_SCREEN);
    escape = stepEscape(PLAN, escape, null, DT, [], { x: face.x - 4, z: face.z });
    expect(escape.screen).toBeNull();
  });
});
