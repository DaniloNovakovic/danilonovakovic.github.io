import { describe, expect, it } from 'vitest';
import { firstStop, nextStop } from './screenPicture';

// The keys' highlight on a screen (#202): its choices, then BACK (index = choices.length).
describe('moving the highlight on a screen', () => {
  it('starts on the first choice there to pick', () => {
    expect(firstStop([true, true, true])).toBe(0);
    expect(firstStop([false, true, true])).toBe(1);
  });

  it('starts on BACK when no choice has anything to pick', () => {
    expect(firstStop([false, false])).toBe(2);
    expect(firstStop([])).toBe(0);
  });

  it('steps down and up, skipping choices with nothing to pick', () => {
    const pickable = [true, false, true];
    expect(nextStop(pickable, 0, 1)).toBe(2);
    expect(nextStop(pickable, 2, -1)).toBe(0);
  });

  it('reaches BACK after the last choice, and wraps round', () => {
    const pickable = [true, true];
    expect(nextStop(pickable, 1, 1)).toBe(2);
    expect(nextStop(pickable, 2, 1)).toBe(0);
    expect(nextStop(pickable, 0, -1)).toBe(2);
  });

  it('stays on BACK when there is nothing else to pick', () => {
    expect(nextStop([false], 1, 1)).toBe(1);
    expect(nextStop([false], 1, -1)).toBe(1);
  });
});
