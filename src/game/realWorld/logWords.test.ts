import { describe, expect, it } from 'vitest';
import { gameShellMessages } from '@/shared/i18n/messages/en/gameShell';
import { wordLog } from './logWords';

const WORDS = gameShellMessages.realWorld.log;

describe('the logger’s words (#233)', () => {
  it('fills in counts, aliens by kind and number, and cameras', () => {
    expect(
      wordLog(
        [
          { line: 'header' },
          { line: 'shots', count: 7 },
          { line: 'stunned', who: { kind: 'officer', n: 2 } },
          { line: 'cameraDead', camera: 'west' },
          { line: 'letBe', who: { kind: 'researcher', n: 1 } },
          { line: 'continues' }
        ],
        WORDS
      )
    ).toEqual([
      'SUBJECT 3 — UNSCHEDULED WAKE',
      'discharges: 7.',
      'officer 2: stunned.',
      'camera west: destroyed.',
      'researcher 1: not engaged.',
      'logging continues.'
    ]);
  });
});
