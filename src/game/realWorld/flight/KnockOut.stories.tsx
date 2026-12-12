import type { Meta, StoryObj } from '@storybook/react-vite';
import { BubbleBesideSaucer, KnockOutFrames } from './KnockOutFrames';

/**
 * Knock-outs (#277), drawn flat from the same numbers the game uses: a
 * saucer knocked out, frame by frame (the hit-stop, the spark and ring, the
 * inked debris, the score pop, the pilot's bubble popping out), and a bubble
 * beside a live saucer, to judge that it reads as a pilot, not a ship.
 */
const meta = {
  title: 'Real World/Flight/Knock-outs',
  component: KnockOutFrames,
  parameters: { layout: 'fullscreen' }
} satisfies Meta<typeof KnockOutFrames>;

export default meta;
type Story = StoryObj<typeof meta>;

const FRAMES = [0, 0.05, 0.1, 0.2, 0.35, 0.6, 1];

export const FrameByFrame: Story = {
  name: 'A saucer knocked out, frame by frame',
  args: { frames: FRAMES }
};

export const FrameByFrameReduced: Story = {
  name: 'The same, under reduced motion: no flash or spark, a short hit-stop',
  args: { frames: FRAMES, reducedMotion: true }
};

export const BubbleAndSaucer: Story = {
  name: 'A pilot’s bubble beside a live saucer',
  args: { frames: [] },
  render: () => <BubbleBesideSaucer />
};
