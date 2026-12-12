import type { Meta, StoryObj } from '@storybook/react-vite';
import { PatternGallery } from './PatternGallery';

/**
 * The enemies' bullet patterns (#279), one card each: fired once from where
 * its shooter fires it, every path drawn, the wind-up, and the lanes the
 * gap-checker finds open along Danilo's row. Drag `seconds` to watch a
 * volley play out, `volleyKey` to see another wall's gap, `wave` and `gentle`
 * for the difficulty.
 */
const meta = {
  title: 'Real World/Flight/Bullet patterns',
  component: PatternGallery,
  parameters: { layout: 'fullscreen' },
  argTypes: {
    wave: { control: 'inline-radio', options: [0, 1, 2] },
    gentle: { control: 'boolean' },
    shipX: { control: { type: 'range', min: -7.2, max: 7.2, step: 0.1 } },
    seconds: { control: { type: 'range', min: 0, max: 6, step: 0.1 } },
    volleyKey: { control: { type: 'number', min: 0, step: 1 } }
  }
} satisfies Meta<typeof PatternGallery>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Gallery: Story = {
  name: 'Every pattern, wave 1',
  args: { wave: 0, shipX: 2, seconds: 1.2 }
};

export const Gentle: Story = {
  name: 'Every pattern, wave 3, the gentler fire',
  args: { wave: 2, gentle: true, shipX: 2, seconds: 1.2 }
};

export const Walls: Story = {
  name: 'The wall with a gap, another volley',
  args: { shipX: -4, seconds: 2, volleyKey: 7, only: ['softWall'] }
};
