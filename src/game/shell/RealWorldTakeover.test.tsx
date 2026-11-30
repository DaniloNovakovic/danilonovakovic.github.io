// @vitest-environment happy-dom
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { act, cleanup, render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import type { RealWorldCallbacks } from '@/game/realWorld';
import { RealWorldTakeover } from './RealWorldTakeover';
import { devOptions } from './realWorldBrowser';

const realWorld = vi.hoisted(() => {
  const handle = { resume: vi.fn(), dispose: vi.fn() };
  let callbacks: RealWorldCallbacks | undefined;
  return {
    handle,
    callbacks: () => callbacks!,
    boot: vi.fn((_host: HTMLElement, given: RealWorldCallbacks) => {
      callbacks = given;
      return handle;
    })
  };
});
vi.mock('@/game/realWorld', () => ({ bootRealWorld: realWorld.boot }));

function withWebGL(available: boolean) {
  vi.spyOn(HTMLCanvasElement.prototype, 'getContext').mockReturnValue((available ? {} : null) as never);
}

describe('RealWorldTakeover', () => {
  beforeEach(() => {
    realWorld.boot.mockClear();
    realWorld.handle.resume.mockClear();
    realWorld.handle.dispose.mockClear();
  });
  afterEach(() => {
    cleanup();
    vi.restoreAllMocks();
  });

  it('loads the real world into the page and frees it on unmount', async () => {
    withWebGL(true);
    const { unmount } = render(<RealWorldTakeover onGiveUp={vi.fn()} />);
    expect(screen.getByText(/opening your eyes/i)).toBeTruthy();

    await waitFor(() => expect(realWorld.boot).toHaveBeenCalledTimes(1));
    expect(screen.getByTestId('real-world').contains(realWorld.boot.mock.calls[0][0])).toBe(true);
    await waitFor(() => expect(screen.queryByText(/opening your eyes/i)).toBeNull());
    expect(screen.getByText(/wasd to walk/i)).toBeTruthy();
    expect(screen.queryByRole('button')).toBeNull();

    unmount();
    expect(realWorld.handle.dispose).toHaveBeenCalledTimes(1);
  });

  it('pauses behind a card, and the click keeps going', async () => {
    withWebGL(true);
    render(<RealWorldTakeover onGiveUp={vi.fn()} />);
    await waitFor(() => expect(realWorld.boot).toHaveBeenCalled());

    act(() => realWorld.callbacks().onPausedChange(true));
    const keepGoing = screen.getByRole('button', { name: /click to keep going/i });
    expect(document.activeElement).toBe(keepGoing);

    await userEvent.click(keepGoing);
    expect(realWorld.handle.resume).toHaveBeenCalledTimes(1);
    act(() => realWorld.callbacks().onPausedChange(false));
    expect(screen.queryByRole('button', { name: /click to keep going/i })).toBeNull();
  });

  // Every card that stops the game needs its own button: pause is off once it has stopped, and touch has no other way on.
  it.each([
    ['caught', /try again/i],
    ['at a story stop', /back to the portfolio/i]
  ] as const)('once %s, the card offers a way on', async (end, button) => {
    withWebGL(true);
    render(<RealWorldTakeover onGiveUp={vi.fn()} />);
    await waitFor(() => expect(realWorld.boot).toHaveBeenCalled());

    act(() => (end === 'caught' ? realWorld.callbacks().onCaught() : realWorld.callbacks().onStoryStop('antechamber')));
    expect(screen.getByRole('button', { name: button })).toBeTruthy();
  });

  it('shows the story stop’s own cliffhanger', async () => {
    withWebGL(true);
    render(<RealWorldTakeover onGiveUp={vi.fn()} />);
    await waitFor(() => expect(realWorld.boot).toHaveBeenCalled());

    act(() => realWorld.callbacks().onStoryStop('antechamber'));
    expect(screen.getByRole('alert').textContent).toMatch(/antechamber door.*to be continued/i);
  });

  it('without WebGL, says so and offers the only way back', async () => {
    withWebGL(false);
    const onGiveUp = vi.fn();
    render(<RealWorldTakeover onGiveUp={onGiveUp} />);

    expect(screen.getByRole('alert').textContent).toMatch(/webgl/i);
    expect(realWorld.boot).not.toHaveBeenCalled();
    await userEvent.click(screen.getByRole('button', { name: /back to the portfolio/i }));
    expect(onGiveUp).toHaveBeenCalledTimes(1);
  });

  it('leaves fullscreen on the way back, since Wake up entered it', async () => {
    withWebGL(false);
    const exitFullscreen = vi.fn(() => Promise.resolve());
    Object.defineProperty(document, 'fullscreenElement', { value: document.documentElement, configurable: true });
    Object.defineProperty(document, 'exitFullscreen', { value: exitFullscreen, configurable: true });
    render(<RealWorldTakeover onGiveUp={vi.fn()} />);

    await userEvent.click(screen.getByRole('button', { name: /back to the portfolio/i }));
    expect(exitFullscreen).toHaveBeenCalledTimes(1);
    Reflect.deleteProperty(document, 'fullscreenElement');
    Reflect.deleteProperty(document, 'exitFullscreen');
  });
});

describe('dev start options', () => {
  it('wakes in the lab by default, on the deck with ?rw=deck', () => {
    expect(devOptions('', false)).toEqual({ start: 'lab' });
    expect(devOptions('?rw=deck', false)).toEqual({ start: 'deck' });
  });

  it('wakes at ?at=x,z,yaw, and stays unpaused under a browser test', () => {
    expect(devOptions('?rw=deck&at=16,30,3.14', true)).toEqual({
      start: 'deck',
      at: { x: 16, z: 30, yaw: 3.14 },
      automated: true
    });
    expect(devOptions('?at=4,5', false).at).toEqual({ x: 4, z: 5, yaw: 0 });
    expect(devOptions('?at=nonsense', false).at).toBeUndefined();
  });

  it('wakes on the deck already armed with ?armed=1', () => {
    expect(devOptions('?armed=1', false)).toEqual({ start: 'deck', armed: true });
  });
});
