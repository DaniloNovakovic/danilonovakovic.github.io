import { describe, expect, it } from 'vitest';
import { isTrailCardOverlayParams } from './params';

const card = { title: 'Ridge', mood: 'windy', timeEstimate: '5 min', rewardPreview: 'a view' };

describe('isTrailCardOverlayParams', () => {
  it('accepts a card with or without its optional fields', () => {
    expect(isTrailCardOverlayParams(card)).toBe(true);
    expect(isTrailCardOverlayParams({ ...card, unavailableReason: 'closed', enterSceneId: 'ridge' })).toBe(true);
  });

  it.each([
    ['nothing', undefined],
    ['a string', 'ridge'],
    ['a missing title', { ...card, title: undefined }],
    ['a numeric mood', { ...card, mood: 3 }],
    ['a missing time estimate', { ...card, timeEstimate: undefined }],
    ['a missing reward preview', { ...card, rewardPreview: undefined }],
    ['a non-string unavailable reason', { ...card, unavailableReason: true }],
    ['an unknown scene', { ...card, enterSceneId: 'moon' }],
    ['a non-string scene', { ...card, enterSceneId: 1 }]
  ])('rejects %s', (_label, params) => {
    expect(isTrailCardOverlayParams(params)).toBe(false);
  });
});
