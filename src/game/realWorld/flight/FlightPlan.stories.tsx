import type { Meta, StoryObj } from '@storybook/react-vite';
import { FlightPlan } from './FlightPlan';

/**
 * Flight Home's waves and power-ups drawn flat (#239, #240, #241, #242): the core's own flight run to a chosen
 * time, with the ship parked, so a wave's pattern and pressure can be judged
 * without WebGL. Drag `seconds` to watch it play out.
 */
const meta = {
  title: 'Real World/Flight',
  component: FlightPlan,
  parameters: { layout: 'fullscreen' },
  argTypes: {
    wave: { control: 'inline-radio', options: ['droneSweep', 'formation', 'searchlight', 'mothership'] },
    seconds: { control: { type: 'range', min: 0, max: 60, step: 0.25 } },
    stage: { control: 'inline-radio', options: [1, 2, 3, 4] },
    shipX: { control: { type: 'range', min: -7.2, max: 7.2, step: 0.1 } },
    on: { control: 'inline-check', options: ['coffee', 'buddy', 'wide', 'patch'] }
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

export const SearchlightMidSweep: Story = {
  name: 'Wave 3 / The searchlights mid-sweep, one cone staring, its "?" half full',
  args: { wave: 'searchlight', seconds: 3.6, shipX: -3 }
};

export const SearchlightBeam: Story = {
  name: 'Wave 3 / A full "?": the tractor beam pulls Danilo up',
  args: { wave: 'searchlight', seconds: 4.7, shipX: -3 }
};

export const PowerUpsDrifting: Story = {
  name: 'Power-ups / One of each drifting down: coffee, drone buddy, wide stun, hull patch',
  args: { wave: 'formation', seconds: 1.2, shipX: -6, quiet: true, drops: true }
};

export const PowerUpsAllOn: Story = {
  name: 'Power-ups / All four on: coffee’s rapid fire, three abreast, the buddy circling',
  args: { wave: 'formation', seconds: 3, shipX: 0, on: ['coffee', 'buddy', 'wide', 'patch'] }
};

export const PowerUpCoffee: Story = {
  name: 'Power-ups / Coffee: rapid fire',
  args: { wave: 'formation', seconds: 1.5, shipX: 0, quiet: true, on: ['coffee'] }
};

export const PowerUpBuddy: Story = {
  name: 'Power-ups / The drone buddy sweeping up shots beside Danilo',
  args: { wave: 'formation', seconds: 6, shipX: 2, on: ['buddy'] }
};

export const PowerUpWide: Story = {
  name: 'Power-ups / The wide stun: three shots abreast',
  args: { wave: 'formation', seconds: 1.5, shipX: 0, quiet: true, on: ['wide'] }
};

export const PowerUpPatch: Story = {
  name: 'Power-ups / The hull patch halfway through mending one of two hits',
  args: { wave: 'formation', seconds: 0.6, shipX: 0, quiet: true, on: ['patch'], hits: 2 }
};

export const WreckChunks: Story = {
  name: 'Stage 2 / Wreck chunks drifting down: they stop shots both ways',
  args: { stage: 2, seconds: 6.5, shipX: -2.5 }
};

export const NebulaCones: Story = {
  name: 'Stage 4 / The nebula: the searchlights’ cones fall short, and Danilo sees less far',
  args: { wave: 'searchlight', stage: 4, seconds: 3.6, shipX: -2 }
};

export const MothershipBeams: Story = {
  name: 'Stage 4 / The mothership, side-on: every other emitter beams, a resting one over each lane',
  args: { wave: 'mothership', stage: 4, seconds: 7.6, shipX: -1.65, side: true }
};

export const MothershipBeamsShowing: Story = {
  name: 'Stage 4 / The mothership, side-on: its beams show where they’ll come',
  args: { wave: 'mothership', stage: 4, seconds: 4.8, shipX: -1.65, side: true }
};

export const MothershipResting: Story = {
  name: 'Stage 4 / The mothership, side-on, between beams: a small wave out of the hangar, the pods scooped in',
  args: { wave: 'mothership', stage: 4, seconds: 12.2, shipX: 3.3, side: true, crewFled: true }
};
