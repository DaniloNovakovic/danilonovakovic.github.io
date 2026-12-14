/**
 * OB6's cliffhanger (#319): after the true ending, the next time the player
 * opens the console, someone else types `> hello?` first. One hidden command
 * answers it, then the console goes quiet and works as normal.
 *
 * Pure: the shell reads the true-ending flag and the "greeted" marker and
 * passes them in, and saves the marker when this says the greeting was answered.
 * The words themselves live in the i18n messages.
 */

export interface HelloHookInputs {
  /** The true-ending flag is set on this device. */
  hasTrueEnding: boolean;
  /** The player already answered `hello?` once. */
  greeted: boolean;
}

/** `asking`: `hello?` is waiting for an answer. `quiet`: a normal console. */
export type HelloHookState = 'asking' | 'quiet';

export interface HelloHookAnswer {
  state: HelloHookState;
  /** The input was the hidden reply: show the answer and save the marker. */
  answered: boolean;
}

/**
 * The obvious replies to `hello?`. Never listed in `help`, and only heard while
 * `hello?` is waiting; otherwise they fall through to the normal console.
 */
const HELLO_REPLIES = new Set([
  'hello',
  'hello world',
  'hi',
  'hey',
  'hiya',
  'yo',
  'who are you',
  'who is this',
  'whos there',
  'who is there',
  'who is it',
  'is someone there',
  'is anyone there',
  'anyone there',
  'someone there'
]);

/** Lowercase, drop punctuation (`who's there?` → `whos there`), collapse spaces. */
function normalizeReply(raw: string): string {
  return raw
    .toLowerCase()
    .replace(/[^a-z0-9\s]/g, '')
    .trim()
    .replace(/\s+/g, ' ');
}

/** Whether `raw` is one of the hidden replies, as typed. */
export function isHelloReply(raw: string): boolean {
  return HELLO_REPLIES.has(normalizeReply(raw));
}

/** What the console does as it opens: ask `hello?`, or stay quiet. */
export function openHelloHook(inputs: HelloHookInputs): HelloHookState {
  return inputs.hasTrueEnding && !inputs.greeted ? 'asking' : 'quiet';
}

/** Run one typed command past the hook, before the normal console sees it. */
export function answerHelloHook(state: HelloHookState, raw: string): HelloHookAnswer {
  if (state === 'asking' && isHelloReply(raw)) return { state: 'quiet', answered: true };
  return { state, answered: false };
}
