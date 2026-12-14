// @vitest-environment happy-dom
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { act, cleanup, fireEvent, render, screen } from '@testing-library/react';
import { chordAt, HOMECOMING_ENDS, HOMECOMING_TIMES, THANKS_AT } from '@/game/core/homecoming';
import { getMessages } from '@/shared/i18n';
import { Homecoming } from './Homecoming';
import { hasTrueEnding, saveTrueEnding } from './trueEnding';

const synth = vi.hoisted(() => ({
  pluck: vi.fn(),
  strumShape: vi.fn(),
  silence: vi.fn(),
  audioNow: vi.fn(() => 100)
}));
vi.mock('@/game/scenes/hobbies/overlays/music/useGuitarSynth', async (importOriginal) => ({
  ...(await importOriginal<object>()),
  useGuitarSynth: () => synth
}));

const text = getMessages().gameShell.homecoming;
const T = HOMECOMING_TIMES;

/** Let the homecoming's clock run `seconds` on. */
const wait = (seconds: number) => act(() => vi.advanceTimersByTime(seconds * 1000));
const waitUntil = (t: number) => wait(t - performance.now() / 1000);

function reducedMotion(reduced: boolean) {
  vi.stubGlobal('matchMedia', (query: string) => ({ matches: reduced && query.includes('reduced-motion') }));
}

describe('Homecoming', () => {
  beforeEach(() => {
    vi.useFakeTimers({ toFake: ['setInterval', 'clearInterval', 'setTimeout', 'clearTimeout', 'performance'] });
    localStorage.clear();
    Object.values(synth).forEach((spy) => spy.mockClear());
    reducedMotion(false);
  });
  afterEach(() => {
    cleanup();
    vi.useRealTimers();
    vi.unstubAllGlobals();
  });

  it('plays itself through: the line, the song, the dim, the thanks, the credits, then home with the flag', () => {
    const onDone = vi.fn();
    render(<Homecoming onDone={onDone} />);
    expect(screen.getByText(text.line).style.opacity).toBe('0');
    expect(screen.getByTestId('wife-looking-out')).toBeTruthy();

    waitUntil(T.line.from + 2);
    expect(screen.getByText(text.line).style.opacity).toBe('1');
    expect(screen.getByTestId('wife-turned')).toBeTruthy();

    waitUntil(T.cicka.to + 0.5);
    expect(screen.getByTestId('cicka-settled')).toBeTruthy();
    // The song is on the audio clock, a little ahead at a time.
    expect(synth.pluck).toHaveBeenCalled();
    expect(synth.pluck.mock.calls.every(([, , , at]) => typeof at === 'number')).toBe(true);

    waitUntil(THANKS_AT + 0.5);
    expect(synth.silence).toHaveBeenCalled();
    expect(screen.getByText(text.thanks)).toBeTruthy();
    expect(hasTrueEnding()).toBe(false);

    waitUntil(THANKS_AT + T.thanks + 1);
    expect(screen.getByText(text.credits[0])).toBeTruthy();
    expect(onDone).not.toHaveBeenCalled();

    waitUntil(HOMECOMING_ENDS - 1);
    expect(screen.getByText(text.dedication[0])).toBeTruthy();
    expect(hasTrueEnding()).toBe(false);

    wait(1.2);
    expect(onDone).toHaveBeenCalledTimes(1);
    expect(hasTrueEnding()).toBe(true);
  });

  it('Skip jumps to the thanks, and skipping the credits goes home with the flag', () => {
    const onDone = vi.fn();
    render(<Homecoming onDone={onDone} />);
    waitUntil(T.songStarts + 10);

    fireEvent.click(screen.getByRole('button', { name: /skip/i }));
    wait(0.2);
    expect(screen.getByText(text.thanks)).toBeTruthy();
    expect(synth.silence).toHaveBeenCalled();
    expect(onDone).not.toHaveBeenCalled();
    expect(hasTrueEnding()).toBe(false);

    fireEvent.click(screen.getByRole('button', { name: /skip/i }));
    wait(0.2);
    expect(onDone).toHaveBeenCalledTimes(1);
    expect(hasTrueEnding()).toBe(true);
  });

  it('Esc does what Skip does, all the way home', () => {
    const onDone = vi.fn();
    render(<Homecoming onDone={onDone} />);
    wait(1);
    fireEvent.keyDown(window, { key: 'Escape', code: 'Escape' });
    wait(0.2);
    expect(screen.getByText(text.thanks)).toBeTruthy();
    fireEvent.keyDown(window, { key: 'Escape', code: 'Escape' });
    wait(0.2);
    expect(onDone).toHaveBeenCalledTimes(1);
    expect(hasTrueEnding()).toBe(true);
  });

  it('strums along by key or tap, the chord playing (the home chord before the song), never on the Skip button', () => {
    render(<Homecoming onDone={vi.fn()} />);
    wait(1);
    fireEvent.keyDown(window, { key: ' ', code: 'Space' });
    expect(synth.strumShape).toHaveBeenLastCalledWith(chordAt(-1).frets, 'down', false);
    wait(0.1);
    expect(screen.getByTestId('strum-marks')).toBeTruthy();

    fireEvent.pointerDown(screen.getByTestId('homecoming'));
    expect(synth.strumShape).toHaveBeenLastCalledWith(chordAt(-1).frets, 'up', false);

    const skip = screen.getByRole('button', { name: /skip/i });
    fireEvent.keyDown(skip, { key: ' ', code: 'Space' });
    fireEvent.pointerDown(skip);
    expect(synth.strumShape).toHaveBeenCalledTimes(2);
  });

  it('under reduced motion, nothing sways and the credits fade in one at a time instead of rolling', () => {
    reducedMotion(true);
    const { container } = render(<Homecoming onDone={vi.fn()} />);
    expect(container.querySelector('.homecoming-sway')).toBeNull();
    waitUntil(THANKS_AT + T.thanks + 1);
    expect(screen.getByText(text.credits[0])).toBeTruthy();
    expect(screen.queryByText(text.credits[1])).toBeNull();
    expect(container.querySelector('ul')).toBeNull();
  });

  it('rolls the credits otherwise, the porch swaying a little', () => {
    const { container } = render(<Homecoming onDone={vi.fn()} />);
    expect(container.querySelector('.homecoming-sway')).toBeTruthy();
    waitUntil(THANKS_AT + T.thanks + 1);
    expect(container.querySelector('ul')?.textContent).toContain(text.credits[1]);
  });
});

describe('the true-ending flag', () => {
  it('is kept on the device, and a blocked store just forgets it', () => {
    const store = new Map<string, string>();
    const storage = {
      getItem: (key: string) => store.get(key) ?? null,
      setItem: (k: string, v: string) => void store.set(k, v)
    };
    expect(hasTrueEnding(storage)).toBe(false);
    saveTrueEnding(storage);
    expect(hasTrueEnding(storage)).toBe(true);
    const blocked = {
      getItem: () => {
        throw new Error('blocked');
      },
      setItem: () => {
        throw new Error('blocked');
      }
    };
    expect(() => saveTrueEnding(blocked)).not.toThrow();
    expect(hasTrueEnding(blocked)).toBe(false);
  });
});
