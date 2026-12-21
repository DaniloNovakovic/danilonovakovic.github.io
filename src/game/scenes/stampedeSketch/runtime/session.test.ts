import { describe, expect, it } from 'vitest';
import {
  STAMPEDE_CONTACT_LIMIT,
  STAMPEDE_SESSION_DURATION_MS,
  advanceStampedeSession,
  continueStampedeSessionEndless,
  createStampedeSession,
  readStampedeSessionSnapshot,
  recoverStampedeContact,
  resolveStampedeContact,
  stampedeContactLimit,
  stampedeElapsedAfter
} from './session';

describe('stampede session', () => {
  it('clears when the run timer reaches the duration', () => {
    const session = advanceStampedeSession(createStampedeSession(), STAMPEDE_SESSION_DURATION_MS);

    expect(session.phase).toBe('cleared');
    expect(session.elapsedMs).toBe(STAMPEDE_SESSION_DURATION_MS);
  });

  it('clamps timer advance at the duration', () => {
    const session = advanceStampedeSession(createStampedeSession({ durationMs: 1_000 }), 1_500);

    expect(session).toMatchObject({
      phase: 'cleared',
      elapsedMs: 1_000
    });
  });

  it("looks ahead on the run clock, capped at a timed run's end but not an endless one", () => {
    const timed = { ...createStampedeSession({ durationMs: 1_000 }), elapsedMs: 900 };

    expect(stampedeElapsedAfter(timed, 50)).toBe(950);
    expect(stampedeElapsedAfter(timed, 500)).toBe(1_000);
    expect(stampedeElapsedAfter(timed, -50)).toBe(900);
    expect(stampedeElapsedAfter({ ...timed, endless: true }, 500)).toBe(1_400);
  });

  it('keeps a cleared run going without a time cap once continued endlessly', () => {
    const cleared = advanceStampedeSession(createStampedeSession({ durationMs: 1_000 }), 1_000);
    const endless = continueStampedeSessionEndless(cleared);

    expect(endless).toMatchObject({ phase: 'playing', endless: true });
    expect(advanceStampedeSession(endless, 5_000)).toMatchObject({
      phase: 'playing',
      elapsedMs: 6_000
    });
  });

  it('only continues endlessly from a fresh clear', () => {
    const playing = createStampedeSession();
    expect(continueStampedeSessionEndless(playing)).toBe(playing);
  });

  it('ends an endless run on the last peck', () => {
    let session = continueStampedeSessionEndless(
      advanceStampedeSession(createStampedeSession({ durationMs: 1_000 }), 1_000)
    );
    for (let index = 0; index < STAMPEDE_CONTACT_LIMIT; index += 1) {
      session = resolveStampedeContact(session, 10_000 + index * 2_000);
    }

    expect(session).toMatchObject({ phase: 'failed', endless: true });
    expect(session.elapsedMs).toBeGreaterThan(1_000);
  });

  it('fails at the contact limit', () => {
    let session = createStampedeSession();

    for (let index = 0; index < STAMPEDE_CONTACT_LIMIT; index += 1) {
      session = resolveStampedeContact(session, index * 100);
    }

    expect(session.phase).toBe('failed');
    expect(session.contacts).toBe(STAMPEDE_CONTACT_LIMIT);
  });

  it('ignores contacts and timer advance after a terminal state', () => {
    const cleared = advanceStampedeSession(createStampedeSession({ durationMs: 100 }), 100);
    const contacted = resolveStampedeContact(cleared, 100);
    const advanced = advanceStampedeSession(contacted, 500);

    expect(advanced).toEqual(cleared);
  });

  it('tracks recent contact as a short-lived marker', () => {
    const contacted = resolveStampedeContact(createStampedeSession(), 250);
    const recent = advanceStampedeSession(contacted, 600);
    const stale = advanceStampedeSession(contacted, 601);

    expect(recent.recentContact).toBe(true);
    expect(stale.recentContact).toBe(false);
  });

  it('returns a defensive read snapshot', () => {
    const session = createStampedeSession();

    expect(readStampedeSessionSnapshot(session)).toEqual(session);
    expect(readStampedeSessionSnapshot(session)).not.toBe(session);
  });

  it('heals one peck and caps spare hearts at two', () => {
    const pecked = resolveStampedeContact(createStampedeSession(), 100);
    expect(recoverStampedeContact(pecked).contacts).toBe(0);
    expect(stampedeContactLimit(2)).toBe(STAMPEDE_CONTACT_LIMIT + 2);
    expect(stampedeContactLimit(9)).toBe(STAMPEDE_CONTACT_LIMIT + 2);
  });
});
