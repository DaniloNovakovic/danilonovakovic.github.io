// @vitest-environment happy-dom
import { afterEach, describe, expect, it } from 'vitest';
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { DECK_ESCAPE } from '@/game/core/realWorld/shipDeck';
import { blockoutOf, type ShipMap } from './blockout';
import { BRIDGE_MAP } from './drafts/bridge';
import { UPPER_MAP } from './drafts/upperDeck';
import { ShipMapView } from './ShipMapView';

/**
 * The blockout map (#207) is a dev tool drawn only in Storybook; these keep
 * its controls honest and every drawing path (walls, glass, light, rounds,
 * marks, draft props, other floors faint) rendering without a throw.
 */

const DECK: ShipMap = {
  floors: [
    { name: 'Lower deck', plan: blockoutOf(DECK_ESCAPE, ['researcher']) },
    ...UPPER_MAP.floors.map((floor) => ({ ...floor, name: `Upper: ${floor.name}` }))
  ]
};

const pressed = (name: string) => screen.getByRole('button', { name }).getAttribute('aria-pressed');

afterEach(cleanup);

describe('the ship map view', () => {
  it('draws the first floor, its notes and the legend', () => {
    render(<ShipMapView title="The deck" map={DECK} notes={['a note']} />);
    expect(screen.getByRole('heading', { name: 'The deck' })).toBeTruthy();
    expect(screen.getByText('a note')).toBeTruthy();
    expect(screen.getByRole('img', { name: 'Room blockout, seen from above' })).toBeTruthy();
    expect(screen.getByText('wall')).toBeTruthy();
    expect(pressed('Lower deck')).toBe('true');
  });

  it('switches floor and zoom, and toggles what it shows', () => {
    render(<ShipMapView title="The deck" map={DECK} />);
    const upper = `Upper: ${UPPER_MAP.floors[0].name}`;
    fireEvent.click(screen.getByRole('button', { name: upper }));
    expect(pressed(upper)).toBe('true');
    expect(pressed('Lower deck')).toBe('false');

    fireEvent.click(screen.getByRole('button', { name: '2×' }));
    expect(pressed('2×')).toBe('true');
    expect(pressed('fit')).toBe('false');

    for (const name of ['other floors', 'light', 'rounds']) {
      expect(pressed(name)).toBe('true');
      fireEvent.click(screen.getByRole('button', { name }));
      expect(pressed(name)).toBe('false');
    }
  });

  it('offers focus only where the draft has one, and opens on it when asked', () => {
    render(<ShipMapView title="The bridge" map={BRIDGE_MAP} focused />);
    expect(pressed('focus on the draft')).toBe('true');
    fireEvent.click(screen.getByRole('button', { name: 'focus on the draft' }));
    expect(pressed('focus on the draft')).toBe('false');
  });

  it('draws nothing for a map with no floors', () => {
    const { container } = render(<ShipMapView title="Empty" map={{ floors: [] }} />);
    expect(container.innerHTML).toBe('');
  });
});
