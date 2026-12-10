import type { Meta, StoryObj } from '@storybook/react-vite';
import { FlightPlan } from './FlightPlan';

/**
 * Flight Home's waves drawn flat (#239, #240): the core's own flight run to a chosen
 * time, with the ship parked, so a wave's pattern and pressure can be judged
 * without WebGL. Drag `seconds` to watch it play out.
 */
const meta = {
  title: 'Real World/Flight',
  component: FlightPlan,
  parameters: { layout: 'fullscreen' },
  argTypes: {
    wave: { control: 'inline-radio', options: ['droneSweep', 'formation'] },
    seconds: { control: { type: 'range', min: 0, max: 60, step: 0.25 } },
    shipX: { control: { type: 'range', min: -7.2, max: 7.2, step: 0.1 } }
  }
} satisfies Meta<typeof FlightPlan>;

export default meta;
type Story = StoryObj<typeof meta>;

export const DroneSweep: Story = {
  name: 'Wave 1 / The drone sweep',
  args: { seconds: 4, shipX: 0 }
};

export const DroneSweepPattern: Story = {
  name: 'Wave 1 / The drone sweep, guns off (the line alone)',
  args: { seconds: 6, shipX: -7.2, quiet: true }
};

export const FormationMidDive: Story = {
  name: 'Wave 2 / The formation, one ship diving',
  args: { wave: 'formation', seconds: 3.7, shipX: 4.5 }
};

export const BubbleDriftingOff: Story = {
  name: 'Wave 2 / A knocked-out pilot drifting off in a bubble',
  args: { wave: 'formation', seconds: 2.6, shipX: 0, quiet: true }
};

export const PodsDriftingBy: Story = {
  name: 'Wave 2 / The fled crew’s pods drifting by',
  args: { wave: 'formation', seconds: 9.5, shipX: -6, quiet: true, crewFled: true }
};
