import { bridgeActions, useBridgeState } from '@/game/bridge/store';
import { getSceneUiSurfaceDefinition } from './registry';
import type { SceneUiActionId } from './types';
import { cn } from '@/shared/ui/utils';

interface SceneUiHostProps {
  placement: 'status' | 'panel';
}

/**
 * The panel's touch buttons, off the game frame: a row of the shell's grid under
 * it, or the right-hand margin on a short (sideways) phone, which has no height
 * to spare. With no such buttons, or a mouse on a wide screen, the row isn't there.
 */
export function SceneUiTouchControls() {
  const { panel } = useBridgeState().sceneUi;
  const Controls = panel && getSceneUiSurfaceDefinition(panel.id).touchControls;
  if (!Controls) return null;

  return (
    <div
      data-testid="scene-ui-touch-controls"
      className="pointer-events-none relative z-30 col-start-2 row-start-3 min-w-0 short:fixed short:bottom-[max(0.75rem,env(safe-area-inset-bottom,0px))] short:right-[max(0.75rem,env(safe-area-inset-right,0px))] md:pointer-fine:hidden"
    >
      <Controls
        ownerSceneId={panel.ownerSceneId}
        params={panel.params}
        dispatchAction={(action, params) => bridgeActions.dispatchSceneUiAction(panel.ownerSceneId, action, params)}
      />
    </div>
  );
}

export function SceneUiHost({ placement }: SceneUiHostProps) {
  const { sceneUi } = useBridgeState();
  const request = placement === 'status' ? sceneUi.status : sceneUi.panel;
  if (!request) return null;

  const surface = getSceneUiSurfaceDefinition(request.id);
  const Surface = surface.component;
  const dispatchAction = (action: SceneUiActionId, params?: unknown) => {
    bridgeActions.dispatchSceneUiAction(request.ownerSceneId, action, params);
  };

  if (placement === 'status') {
    return <Surface ownerSceneId={request.ownerSceneId} params={request.params} dispatchAction={dispatchAction} />;
  }

  if (surface.panelChrome === 'docked') {
    // Sits exactly over the frame (inside the 4px shell border) and clips to its
    // rounded corners; the surface decides where inside the frame it draws.
    return (
      <div
        data-testid="scene-ui-panel-docked"
        className="pointer-events-none absolute inset-[4px] z-30 overflow-hidden rounded-[4px]"
      >
        <Surface ownerSceneId={request.ownerSceneId} params={request.params} dispatchAction={dispatchAction} />
      </div>
    );
  }

  const isOverlayPanel = surface.panelChrome === 'overlay';

  return (
    <div
      data-testid={isOverlayPanel ? 'scene-ui-panel-overlay' : 'scene-ui-panel-default'}
      className={cn(
        'absolute z-30 flex justify-center overflow-visible',
        isOverlayPanel
          ? 'pointer-events-none left-1/2 top-1/2 max-h-[min(82dvh,calc(100dvh-7rem))] w-[min(46rem,calc(100vw-1rem))] -translate-x-1/2 -translate-y-1/2 overflow-y-auto overflow-x-visible p-1 sm:p-2'
          : 'inset-0 items-center p-2 sm:p-3'
      )}
    >
      <div className="pointer-events-auto flex w-full justify-center">
        <Surface ownerSceneId={request.ownerSceneId} params={request.params} dispatchAction={dispatchAction} />
      </div>
    </div>
  );
}
