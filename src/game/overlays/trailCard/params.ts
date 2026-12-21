import { isSceneId } from '@/game/scenes/sceneIds';
import type { TrailCardOverlayParams } from './types';

export function isTrailCardOverlayParams(params: unknown): params is TrailCardOverlayParams {
  if (!params || typeof params !== 'object') return false;
  const candidate = params as Partial<Record<keyof TrailCardOverlayParams, unknown>>;
  return (
    typeof candidate.title === 'string' &&
    typeof candidate.mood === 'string' &&
    typeof candidate.timeEstimate === 'string' &&
    typeof candidate.rewardPreview === 'string' &&
    (candidate.unavailableReason === undefined || typeof candidate.unavailableReason === 'string') &&
    (candidate.enterSceneId === undefined ||
      (typeof candidate.enterSceneId === 'string' && isSceneId(candidate.enterSceneId)))
  );
}
