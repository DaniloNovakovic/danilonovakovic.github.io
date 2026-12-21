import { describe, expect, it } from 'vitest';
import { isBarkSpotClear } from './barkDirector';

describe('isBarkSpotClear', () => {
  const frame = { left: 100, right: 900, width: 800 };

  it('keeps barks to residents standing well inside the frame', () => {
    expect(isBarkSpotClear(500, frame, Number.NaN)).toBe(true);
    expect(isBarkSpotClear(140, frame, Number.NaN)).toBe(true);
    expect(isBarkSpotClear(139, frame, Number.NaN)).toBe(false);
    expect(isBarkSpotClear(861, frame, Number.NaN)).toBe(false);
    expect(isBarkSpotClear(-500, frame, Number.NaN)).toBe(false);
  });

  it('lets everyone through before the camera frame is measured', () => {
    expect(isBarkSpotClear(-500, { left: 0, right: 0, width: 0 }, Number.NaN)).toBe(true);
  });

  it('keeps residents near the focus card quiet', () => {
    expect(isBarkSpotClear(500, frame, 400)).toBe(false);
    expect(isBarkSpotClear(500, frame, 350)).toBe(true);
    expect(isBarkSpotClear(500, frame, 650)).toBe(true);
  });
});
