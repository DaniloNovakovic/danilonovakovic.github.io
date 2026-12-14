import { describe, expect, it } from 'vitest';
import { getGameHelpText } from './commands';
import { answerHelloHook, isHelloReply, openHelloHook } from './helloHook';

describe('the console hello? hook (#319)', () => {
  it('stays quiet without the true-ending flag', () => {
    expect(openHelloHook({ hasTrueEnding: false, greeted: false })).toBe('quiet');
    expect(answerHelloHook('quiet', 'hello')).toEqual({ state: 'quiet', answered: false });
  });

  it('asks hello? once the flag is set', () => {
    expect(openHelloHook({ hasTrueEnding: true, greeted: false })).toBe('asking');
  });

  it.each(['hello', 'Hi', 'hey!', 'who are you?', "Who's there?", 'hello world', '  is anyone   there '])(
    'hears %j as the reply',
    (raw) => {
      expect(isHelloReply(raw)).toBe(true);
      expect(answerHelloHook('asking', raw)).toEqual({ state: 'quiet', answered: true });
    }
  );

  it('lets anything else through and keeps asking', () => {
    for (const raw of ['help', 'ls', 'whoami', 'hello there friend', '']) {
      expect(answerHelloHook('asking', raw)).toEqual({ state: 'asking', answered: false });
    }
  });

  it('goes quiet after the answer and never asks again', () => {
    const answer = answerHelloHook('asking', 'hello');
    expect(answerHelloHook(answer.state, 'hello')).toEqual({ state: 'quiet', answered: false });
    expect(openHelloHook({ hasTrueEnding: true, greeted: true })).toBe('quiet');
  });

  it('keeps the replies out of help', () => {
    expect(getGameHelpText()).not.toMatch(/hello|who are you/i);
  });
});
