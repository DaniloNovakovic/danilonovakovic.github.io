import type { Meta, StoryObj } from '@storybook/react-vite';
import { WeaponGallery } from './WeaponGallery';

/**
 * Danilo's weapons (#278), each at each level: the trigger held for
 * `seconds`, every shot where it is by then, drawn in its own shape. Drag
 * `seconds` to watch them fire; the lance's beam widens the longer it's
 * held. `wide` and `coffee` turn the power-ups on.
 */
const meta = {
  title: 'Real World/Flight/Weapons',
  component: WeaponGallery,
  parameters: { layout: 'fullscreen' },
  argTypes: {
    seconds: { control: { type: 'range', min: 0, max: 3, step: 0.05 } },
    wide: { control: 'boolean' },
    coffee: { control: 'boolean' }
  }
} satisfies Meta<typeof WeaponGallery>;

export default meta;
type Story = StoryObj<typeof meta>;

export const EveryWeapon: Story = {
  name: 'Every weapon at every level',
  args: { seconds: 1 }
};

export const Boosted: Story = {
  name: 'With coffee and the wide stun on',
  args: { seconds: 1, wide: true, coffee: true }
};

export const LanceHeld: Story = {
  name: 'The lance held three seconds',
  args: { seconds: 3, only: ['lance'] }
};
