import type { Point3 } from './aim';
import type { Escape, EscapePlan } from './escape';
import type { AlertLevel } from './shipAlert';
import type { GuardPlan } from './guardBehaviour';
import type { GuardKind } from './stealth';

/**
 * The logger in the research floor's analysis room (#233): it takes in what
 * the ship's sensors see and prints it. Tonight that's this escape. The log
 * is built from the escape's own state, so it's true to the playthrough, and
 * worded the way the aliens record: clinically, never judging.
 *
 * `EscapeRecord` is what the escape keeps for it, past what it needs for its
 * own rules: a Try again doesn't undo any of it (the logger saw it happen).
 */
export interface EscapeRecord {
  /** Shots Danilo has fired. */
  shots: number;
  /** In `guards` order: hit by a shot at least once. */
  struck: readonly boolean[];
  /** In `guards` order: stunned at least once (a revived one stays recorded). */
  stunned: readonly boolean[];
  /** Times the ship's alert went up to `alarm` (#265). */
  alarms: number;
  /** Times it went to `alert` (down from `alarm`, or up on a body found): the crew searching. */
  searches: number;
  /** Times it went back to `calm`, coming down on its own or called off from a terminal. */
  standDowns: number;
  /** Times the corridor's breaker upstairs was pulled (#263): to the ship, a power fault. */
  powerFaults: number;
}

/** The logger, upstairs (#233): its screen, in the research floor's own coordinates. */
export interface LoggerPlan {
  face: Point3;
}

export const startRecord = (guards: readonly GuardPlan[]): EscapeRecord => ({
  shots: 0,
  struck: guards.map(() => false),
  stunned: guards.map(() => false),
  alarms: 0,
  searches: 0,
  standDowns: 0,
  powerFaults: 0
});

/** The corridor's breaker pulled (#263): the ship's sensors log a power fault. */
export const recordPowerFault = (record: EscapeRecord): EscapeRecord => ({
  ...record,
  powerFaults: record.powerFaults + 1
});

/** A shot fired: `target` the alien it hit (null for none), `stunned` whether that left it stunned. */
export function recordShot(record: EscapeRecord, target: number | null, stunned: boolean): EscapeRecord {
  const mark = (list: readonly boolean[], on: boolean) =>
    on && target !== null && !list[target] ? list.map((each, i) => each || i === target) : list;
  return {
    ...record,
    shots: record.shots + 1,
    struck: mark(record.struck, true),
    stunned: mark(record.stunned, stunned)
  };
}

/**
 * The ship's alert going from `before` to `after` (#265): up to `alarm`, to
 * `alert` (down from `alarm`, or up from `calm` when a body is found, #267),
 * back to `calm` each count.
 */
export function recordAlert(record: EscapeRecord, before: AlertLevel, after: AlertLevel): EscapeRecord {
  if (before === after) return record;
  if (after === 'alarm') return { ...record, alarms: record.alarms + 1 };
  if (after === 'calm') return { ...record, standDowns: record.standDowns + 1 };
  return { ...record, searches: record.searches + 1 };
}

/** An alien as the log names it: its kind, and which of that kind (from 1, in the plan's order). */
export interface Subject {
  kind: GuardKind;
  n: number;
}

/** Lines that read the same in every playthrough that reaches the logger. */
type FixedLine = 'header' | 'woke' | 'vent' | 'deck' | 'armed' | 'noStuns' | 'continues';

/** One line of the log, as data: the runtime words it. */
export type LogLine =
  | { line: FixedLine }
  | { line: 'shots' | 'alarms' | 'searches' | 'standDowns' | 'powerFaults'; count: number }
  | { line: 'stunned' | 'struck' | 'letBe'; who: Subject }
  | { line: 'cameraDead'; camera: string };

/** Each alien's name in the log: researcher 1, officer 3. */
function subjectsOf(guards: readonly GuardPlan[]): Subject[] {
  const seen = new Map<GuardKind, number>();
  return guards.map(({ kind }) => {
    const n = (seen.get(kind) ?? 0) + 1;
    seen.set(kind, n);
    return { kind, n };
  });
}

/** How the log files an alien: stunned, hit but still standing, or left alone. */
type AlienLine = 'stunned' | 'struck' | 'letBe';
const alienLine = (record: EscapeRecord, i: number): AlienLine =>
  record.stunned[i] ? 'stunned' : record.struck[i] ? 'struck' : 'letBe';

/**
 * The log of this escape, in order: how it began (always, since the logger
 * is reached only after it), the blaster taken, the shots, the aliens
 * stunned and those hit but standing, the cameras shot dead, the corridor's power faults (#263), the alarms (and
 * the searches and stand-downs after them), the aliens left alone, a line when nobody was stunned, and that it goes on.
 */
export function escapeLog(plan: EscapePlan, { armed, record, cameras, upstairsCameras }: Escape): LogLine[] {
  const subjects = subjectsOf(plan.guards);
  const byLine = (line: AlienLine): LogLine[] =>
    subjects.filter((_, i) => alienLine(record, i) === line).map((who) => ({ line, who }));
  const lines: LogLine[] = [{ line: 'header' }, { line: 'woke' }, { line: 'vent' }, { line: 'deck' }];
  if (armed) lines.push({ line: 'armed' });
  if (record.shots) lines.push({ line: 'shots', count: record.shots });
  lines.push(...byLine('stunned'), ...byLine('struck'));
  // The deck's, then the research floor's (#234).
  const dead = (plans: EscapePlan['hack']['cameras'], states: Escape['cameras']): LogLine[] =>
    plans.filter((_, i) => states[i].state === 'dead').map(({ id }) => ({ line: 'cameraDead', camera: id }));
  lines.push(...dead(plan.hack.cameras, cameras), ...dead(plan.upstairs.cameras, upstairsCameras));
  if (record.powerFaults) lines.push({ line: 'powerFaults', count: record.powerFaults });
  for (const line of ['alarms', 'searches', 'standDowns'] as const)
    if (record[line]) lines.push({ line, count: record[line] });
  lines.push(...byLine('letBe'));
  if (!record.stunned.some(Boolean)) lines.push({ line: 'noStuns' });
  lines.push({ line: 'continues' });
  return lines;
}
