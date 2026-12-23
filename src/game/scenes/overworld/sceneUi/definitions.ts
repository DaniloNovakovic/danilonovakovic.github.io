import type { SceneUiSurfaceDefinition } from '@/game/sceneUi/registry';
import { StreetFightPanel, StreetFightTouchControls } from './StreetFightPanel';

export const OVERWORLD_SCENE_UI_DEFINITIONS: readonly SceneUiSurfaceDefinition[] = [
  {
    id: 'streetFight',
    component: StreetFightPanel,
    touchControls: StreetFightTouchControls,
    // Only the fight buttons take input; taps elsewhere still walk and the mat stays.
    panelChrome: 'docked'
  }
];
