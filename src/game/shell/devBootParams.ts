import { isSceneId, type SceneId } from '@/game/scenes/sceneIds';
import { getDevRidgeProgressSeed, type DevRidgeStampId } from './devRidgeProgressParams';

const DEV_START_SCENE_QUERY_PARAM = 'startScene';

export interface DevBootParams {
  stampIds: readonly DevRidgeStampId[];
  startScene: SceneId | null;
  /** The address with the consumed params stripped, or null when nothing was consumed. */
  cleanedUrl: string | null;
}

/** Reads the dev-only boot params (seeded Ridge stamps, a scene to start in) from a page address. */
export function readDevBootParams(href: string): DevBootParams {
  const url = new URL(href);
  const ridgeProgressSeed = getDevRidgeProgressSeed(url.searchParams);
  ridgeProgressSeed.consumedParams.forEach((param) => url.searchParams.delete(param));

  const requestedScene = url.searchParams.get(DEV_START_SCENE_QUERY_PARAM);
  const startScene = requestedScene && isSceneId(requestedScene) ? requestedScene : null;
  if (startScene) url.searchParams.delete(DEV_START_SCENE_QUERY_PARAM);

  const consumedAny = ridgeProgressSeed.consumedParams.length > 0 || startScene !== null;
  return {
    stampIds: ridgeProgressSeed.stampIds,
    startScene,
    cleanedUrl: consumedAny ? `${url.pathname}${url.search}${url.hash}` : null
  };
}
