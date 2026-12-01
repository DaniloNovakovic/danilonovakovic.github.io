import { describe, expect, it } from 'vitest';
import { firstStop, nextStop } from './screenPicture';

// The keys' highlight on a screen (#202): its choices, then BACK (index = choices.length).
describe('moving the highlight on a screen', () => {
  it('starts on the first choice there to pick', () => {
    expect(firstStop(['ready', 'ready', 'ready'])).toBe(0);
    expect(firstStop(['done', 'ready', 'ready'])).toBe(1);
  });

  it('starts on BACK when every choice is done or locked', () => {
    expect(firstStop(['done', 'locked'])).toBe(2);
    expect(firstStop([])).toBe(0);
  });

  it('steps down and up, skipping done and locked choices', () => {
    const statuses = ['ready', 'done', 'ready'] as const;
    expect(nextStop(statuses, 0, 1)).toBe(2);
    expect(nextStop(statuses, 2, -1)).toBe(0);
  });

  it('reaches BACK after the last choice, and wraps round', () => {
    const statuses = ['ready', 'ready'] as const;
    expect(nextStop(statuses, 1, 1)).toBe(2);
    expect(nextStop(statuses, 2, 1)).toBe(0);
    expect(nextStop(statuses, 0, -1)).toBe(2);
  });

  it('stays on BACK when there is nothing else to pick', () => {
    expect(nextStop(['done'], 1, 1)).toBe(1);
    expect(nextStop(['done'], 1, -1)).toBe(1);
  });
});
