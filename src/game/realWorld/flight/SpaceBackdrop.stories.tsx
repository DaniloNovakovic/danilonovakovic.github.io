import type { Meta, StoryObj } from '@storybook/react-vite';
import { SpaceBackdrop } from './SpaceBackdrop';

/**
 * Space as a place (#275): each stage's backdrop, in the flight's own camera
 * and pen, with Danilo parked for scale and no enemies. Drag `seconds` to
 * watch a stage's landmarks pass and its wreck chunks drift; `reducedMotion`
 * shows how much less far they've passed by then.
 */
const meta = {
  title: 'Real World/Flight/Space',
  component: SpaceBackdrop,
  parameters: { layout: 'fullscreen' },
  argTypes: {
    stage: { control: 'inline-radio', options: [1, 2, 3, 4] },
    seconds: { control: { type: 'range', min: 0, max: 240, step: 1 } }
  }
} satisfies Meta<typeof SpaceBackdrop>;

export default meta;
type Story = StoryObj<typeof meta>;

export const LeavingTheShip: Story = {
  name: 'Stage 1 / Leaving the ship: the mothership shrinking behind, Earth not in view yet',
  args: { stage: 1, seconds: 4 }
};

export const WreckField: Story = {
  name: 'Stage 2 / The wreck field: scrap drifting past, wreck chunks drifting down the field',
  args: { stage: 2, seconds: 22 }
};

export const RelayStation: Story = {
  name: 'Stage 3 / The relay station below, the Moon passing, Earth come into view ahead',
  args: { stage: 3, seconds: 20 }
};

export const Escorts: Story = {
  name: 'Stage 4 / The mothership’s escorts against a bigger Earth, in a light nebula',
  args: { stage: 4, seconds: 20 }
};

export const EarthReveal: Story = {
  name: 'The end / Earth come on to fill the view, as the dive begins',
  args: { stage: 4, seconds: 120, end: true }
};

export const WreckFieldReducedMotion: Story = {
  name: 'Stage 2 / Under reduced motion: the same moment, everything passed slower',
  args: { stage: 2, seconds: 22, reducedMotion: true }
};
