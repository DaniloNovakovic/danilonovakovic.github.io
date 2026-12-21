export const STAMPEDE_SESSION_DURATION_MS = 150_000;
export const STAMPEDE_CONTACT_LIMIT = 5;
export const STAMPEDE_BONUS_HEART_CAP = 2;
export const STAMPEDE_SHELL_RECHARGE_MS = 8_000;
export const STAMPEDE_CLUTCH_HEART_CHANCE = 0.5;

const STAMPEDE_RECENT_CONTACT_MS = 600;

export type StampedeSessionPhase = 'playing' | 'cleared' | 'failed';

export interface StampedeSession {
  phase: StampedeSessionPhase;
  elapsedMs: number;
  durationMs: number;
  /** Past a clear the run keeps going until the last peck; durationMs stays the pacing reference. */
  endless: boolean;
  contacts: number;
  lastContactAtMs: number | null;
  recentContact: boolean;
}

export interface StampedeSessionOptions {
  durationMs?: number;
  contactLimit?: number;
}

export type StampedeSessionSnapshot = Readonly<StampedeSession>;

export function createStampedeSession(options: StampedeSessionOptions = {}): StampedeSession {
  return {
    phase: 'playing',
    elapsedMs: 0,
    durationMs: Math.max(0, options.durationMs ?? STAMPEDE_SESSION_DURATION_MS),
    endless: false,
    contacts: 0,
    lastContactAtMs: null,
    recentContact: false
  };
}

/** A cleared run picks back up where it stopped and only ends on the last peck. */
export function continueStampedeSessionEndless(session: StampedeSession): StampedeSession {
  if (session.phase !== 'cleared' || session.endless) return session;
  return { ...session, phase: 'playing', endless: true, recentContact: false };
}

export function advanceStampedeSession(session: StampedeSession, deltaMs: number): StampedeSession {
  if (session.phase !== 'playing') return session;

  const elapsedMs = stampedeElapsedAfter(session, deltaMs);
  const phase: StampedeSessionPhase = !session.endless && elapsedMs >= session.durationMs ? 'cleared' : 'playing';

  return {
    ...session,
    phase,
    elapsedMs,
    recentContact: isRecentContact(session.lastContactAtMs, elapsedMs)
  };
}

/** Where the run clock lands `deltaMs` from now, capped at the end of a timed run. */
export function stampedeElapsedAfter(session: StampedeSession, deltaMs: number): number {
  return clampElapsed(session, session.elapsedMs + Math.max(0, deltaMs));
}

export function stampedeContactLimit(bonusHearts = 0): number {
  const extra = Math.max(0, Math.min(STAMPEDE_BONUS_HEART_CAP, Math.floor(bonusHearts)));
  return STAMPEDE_CONTACT_LIMIT + extra;
}

export function recoverStampedeContact(session: StampedeSession): StampedeSession {
  if (session.phase !== 'playing' || session.contacts <= 0) return session;
  return {
    ...session,
    contacts: session.contacts - 1,
    recentContact: false
  };
}

export function resolveStampedeContact(
  session: StampedeSession,
  atMs: number = session.elapsedMs,
  options: StampedeSessionOptions = {}
): StampedeSession {
  if (session.phase !== 'playing') return session;

  const contactLimit = options.contactLimit ?? STAMPEDE_CONTACT_LIMIT;
  const elapsedMs = clampElapsed(session, atMs);
  const contacts = session.contacts + 1;

  return {
    ...session,
    phase: contacts >= contactLimit ? 'failed' : 'playing',
    elapsedMs,
    contacts,
    lastContactAtMs: elapsedMs,
    recentContact: true
  };
}

export function readStampedeSessionSnapshot(session: StampedeSession): StampedeSessionSnapshot {
  return { ...session };
}

function isRecentContact(lastContactAtMs: number | null, elapsedMs: number): boolean {
  return lastContactAtMs !== null && elapsedMs - lastContactAtMs <= STAMPEDE_RECENT_CONTACT_MS;
}

function clampElapsed(session: StampedeSession, elapsedMs: number): number {
  return clamp(elapsedMs, 0, session.endless ? Number.POSITIVE_INFINITY : session.durationMs);
}

function clamp(value: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, value));
}
