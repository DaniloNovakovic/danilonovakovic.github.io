import { describe, expect, it } from 'vitest';
import { STAMPEDE_SKETCH_RIDGE_STAMP_ID } from '@/game/bridge/ridgeProgressIds';
import { readDevBootParams } from './devBootParams';
import { DEV_RIDGE_STAMP_QUERY_PARAM } from './devRidgeProgressParams';

const base = 'https://example.test/portfolio/';

describe('readDevBootParams', () => {
  it('leaves an address without dev params alone', () => {
    expect(readDevBootParams(`${base}?lang=en#top`)).toEqual({ stampIds: [], startScene: null, cleanedUrl: null });
  });

  it('starts a known scene and strips only that param', () => {
    expect(readDevBootParams(`${base}?startScene=ridge&lang=en#top`)).toEqual({
      stampIds: [],
      startScene: 'ridge',
      cleanedUrl: '/portfolio/?lang=en#top'
    });
  });

  it('keeps an unknown scene in the address', () => {
    expect(readDevBootParams(`${base}?startScene=moon`)).toEqual({ stampIds: [], startScene: null, cleanedUrl: null });
  });

  it('seeds a Ridge stamp and starts the scene together', () => {
    expect(
      readDevBootParams(`${base}?${DEV_RIDGE_STAMP_QUERY_PARAM}=${STAMPEDE_SKETCH_RIDGE_STAMP_ID}&startScene=ridge`)
    ).toEqual({
      stampIds: [STAMPEDE_SKETCH_RIDGE_STAMP_ID],
      startScene: 'ridge',
      cleanedUrl: '/portfolio/'
    });
  });

  it('seeds a Ridge stamp without a scene', () => {
    expect(readDevBootParams(`${base}?${DEV_RIDGE_STAMP_QUERY_PARAM}=${STAMPEDE_SKETCH_RIDGE_STAMP_ID}`)).toEqual({
      stampIds: [STAMPEDE_SKETCH_RIDGE_STAMP_ID],
      startScene: null,
      cleanedUrl: '/portfolio/'
    });
  });
});
