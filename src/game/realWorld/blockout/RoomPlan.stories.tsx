import type { Meta, StoryObj } from '@storybook/react-vite';
import { LAB_ROOM } from '@/game/core/realWorld/labRoom';
import { DECK_ESCAPE } from '@/game/core/realWorld/shipDeck';
import { blockoutOf, type ShipMap } from './blockout';
import { BRIDGE_MAP, BRIDGE_NOTES } from './drafts/bridge';
import { SPINE_MAP, SPINE_NOTES } from './drafts/spine';
import { UPPER_MAP, UPPER_NOTES } from './drafts/upperDeck';
import { ShipMapView } from './ShipMapView';

/**
 * Room blockouts for the real world (#207): the ship's floors drawn from the
 * game's own room data, for designing and reviewing spaces before building
 * them. Drafts sit beside the ship as built.
 */

const DECK_NAMES = ['researcher', 'security officer', 'desk guard', 'runner guard', 'pilot', 'navigator'];

const AS_BUILT: ShipMap = {
  floors: [
    {
      name: 'Lower deck',
      plan: { ...blockoutOf(DECK_ESCAPE, DECK_NAMES), focus: { x0: 0, z0: 33, x1: 72, z1: 63 } }
    },
    { name: 'Upper deck (the research floor)', plan: { room: LAB_ROOM } }
  ]
};

const meta = {
  title: 'Real World/Blockout',
  component: ShipMapView,
  parameters: { layout: 'fullscreen' }
} satisfies Meta<typeof ShipMapView>;

export default meta;
type Story = StoryObj<typeof meta>;

export const DraftSpine: Story = {
  name: 'Draft 1 / The spine, service passage and lift lobby',
  args: {
    title: 'Draft 1: the spine, the service passage and the lift lobby',
    notes: SPINE_NOTES,
    map: SPINE_MAP
  }
};

export const DraftBridge: Story = {
  name: 'Draft 2 / The bridge checkpoint and the bridge',
  args: {
    title: 'Draft 2: the bridge checkpoint and the bridge',
    notes: BRIDGE_NOTES,
    map: BRIDGE_MAP,
    focused: true
  }
};

export const DraftUpperDeck: Story = {
  name: 'Draft 3 / The upper deck, the research floor',
  args: {
    title: 'Draft 3: the upper deck, the research floor (#208)',
    notes: UPPER_NOTES,
    map: UPPER_MAP
  }
};

export const AsBuilt: Story = {
  name: 'As built / The ship',
  args: {
    title: 'The ship as built (focus: past the security post, the part #207 redesigns)',
    map: AS_BUILT
  }
};
