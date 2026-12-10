// @vitest-environment happy-dom
import { afterEach, describe, expect, it, vi } from 'vitest';
import { useRef } from 'react';
import { cleanup, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { useHeaderJumpGuard } from './useHeaderJumpGuard';

function Harness({ live, onPress }: { live: boolean; onPress: () => void }) {
  const headerRef = useRef<HTMLElement>(null);
  useHeaderJumpGuard(headerRef, live);
  return (
    <header ref={headerRef}>
      <button onClick={onPress}>Dev</button>
    </header>
  );
}

describe('useHeaderJumpGuard', () => {
  afterEach(cleanup);

  it('keeps Space from pressing a focused header button during gameplay', async () => {
    const onPress = vi.fn();
    render(<Harness live onPress={onPress} />);
    screen.getByRole('button', { name: 'Dev' }).focus();

    await userEvent.keyboard(' ');

    expect(onPress).not.toHaveBeenCalled();
    expect(document.activeElement).toBe(document.body);
  });

  it('still lets Enter press the button', async () => {
    const onPress = vi.fn();
    render(<Harness live onPress={onPress} />);
    screen.getByRole('button', { name: 'Dev' }).focus();

    await userEvent.keyboard('{Enter}');

    expect(onPress).toHaveBeenCalledOnce();
  });

  it('leaves Space alone while gameplay is paused', async () => {
    const onPress = vi.fn();
    render(<Harness live={false} onPress={onPress} />);
    screen.getByRole('button', { name: 'Dev' }).focus();

    await userEvent.keyboard(' ');

    expect(onPress).toHaveBeenCalledOnce();
  });
});
