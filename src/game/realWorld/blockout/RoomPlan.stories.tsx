import type { Meta, StoryObj } from '@storybook/react-vite';
import { LAB_ROOM } from '@/game/core/realWorld/labRoom';
import { DECK_ESCAPE } from '@/game/core/realWorld/shipDeck';
import { blockoutOf, type BlockoutPlan } from './blockout';
import { RoomPlan, RoomPlanLegend, type RoomPlanProps } from './RoomPlan';

/**
 * Room blockouts for the real world (#207): plans drawn from the game's own
 * room data, for designing and reviewing spaces before building them.
 * Drafts sit beside the as-built rooms they replace.
 */

const DECK_NAMES = ['researcher', 'security officer', 'desk guard', 'runner guard', 'pilot', 'navigator'];
const DECK: BlockoutPlan = {
  ...blockoutOf(DECK_ESCAPE, DECK_NAMES),
  ghosts: [{ room: LAB_ROOM, label: 'the lab (upstairs)' }]
};

function Sheet(props: RoomPlanProps & { title: string; notes?: readonly string[] }) {
  const { title, notes, ...plan } = props;
  return (
    <div style={{ padding: 16, display: 'grid', gap: 12, color: '#1a1a1a' }}>
      <h2 style={{ fontSize: 18, fontWeight: 700 }}>{title}</h2>
      {notes && (
        <ul style={{ fontSize: 13, maxWidth: 760, paddingLeft: 18, listStyle: 'disc' }}>
          {notes.map((note) => (
            <li key={note}>{note}</li>
          ))}
        </ul>
      )}
      <div style={{ overflow: 'auto', maxWidth: '100%' }}>
        <RoomPlan {...plan} />
      </div>
      <RoomPlanLegend />
    </div>
  );
}

const meta = {
  title: 'Real World/Blockout',
  component: Sheet,
  parameters: { layout: 'fullscreen' },
  args: { title: '', plan: DECK, showLight: true, showRounds: true }
} satisfies Meta<typeof Sheet>;

export default meta;
type Story = StoryObj<typeof meta>;

export const AsBuiltLab: Story = {
  name: 'As built / The lab',
  args: { title: 'The lab, as built', plan: { room: LAB_ROOM }, scale: 22 }
};

export const AsBuiltDeck: Story = {
  name: 'As built / The whole deck',
  args: {
    title: 'The ship deck, as built (the lab drawn faint, upstairs)',
    plan: DECK
  }
};

export const AsBuiltPastTheDeck: Story = {
  name: 'As built / Past the deck (#207)',
  args: {
    title: 'Past the security post, as built: the camera corridor, the antechamber, the control room',
    notes: [
      'The camera corridor and the side room under it: 30 m tubes with nothing in them.',
      'The antechamber: one desk and one bank of lockers; the terminal in the dark corner.',
      'The control room: an 18 × 21 m hall for a pilot and a navigator.'
    ],
    plan: { ...DECK, view: { x0: 0, z0: 33, x1: 72, z1: 63 } },
    scale: 18
  }
};
