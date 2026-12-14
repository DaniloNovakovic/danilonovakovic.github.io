// @vitest-environment happy-dom
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { act, cleanup, render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import type { RealWorldCallbacks } from '@/game/realWorld';
import type { FlightCallbacks, ShipOutcome } from '@/game/realWorld/flight';
import { RealWorldTakeover } from './RealWorldTakeover';
import { devFlightOptions, devOptions, devStage } from './realWorldBrowser';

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
const flight = vi.hoisted(() => {
  const handle = { resume: vi.fn(), retry: vi.fn(), nextStage: vi.fn(), dispose: vi.fn() };
  let callbacks: FlightCallbacks | undefined;
  return {
    handle,
    callbacks: () => callbacks!,
    boot: vi.fn((_host: HTMLElement, given: FlightCallbacks, _options?: { outcome?: ShipOutcome }) => {
      callbacks = given;
      return handle;
    })
  };
});
vi.mock('@/game/realWorld/flight', () => ({ bootFlightHome: flight.boot }));

const HANDED_OVER: ShipOutcome = {
  stuns: 2,
  crewFled: true,
  record: { shots: 5, struck: [true], stunned: [true], alarms: 1, searches: 1, standDowns: 0, powerFaults: 0 }
};

/** Booted on the ship, sit in the pilot seat: the beat, then the story stop hands over to the flight. */
async function sitInThePilotSeat() {
  await waitFor(() => expect(realWorld.boot).toHaveBeenCalled());
  act(() => realWorld.callbacks().onReachingStoryStop('pilotSeat'));
  act(() => realWorld.callbacks().onStoryStop('pilotSeat', HANDED_OVER));
  await waitFor(() => expect(flight.boot).toHaveBeenCalledTimes(1));
}

function withWebGL(available: boolean) {
  vi.spyOn(HTMLCanvasElement.prototype, 'getContext').mockReturnValue((available ? {} : null) as never);
}

describe('RealWorldTakeover', () => {
  beforeEach(() => {
    realWorld.boot.mockClear();
    realWorld.handle.resume.mockClear();
    realWorld.handle.dispose.mockClear();
    flight.boot.mockClear();
    flight.handle.retry.mockClear();
    flight.handle.nextStage.mockClear();
    flight.handle.dispose.mockClear();
  });
  afterEach(() => {
    cleanup();
    vi.restoreAllMocks();
  });

  it('loads the real world into the page and frees it on unmount', async () => {
    withWebGL(true);
    const { unmount } = render(<RealWorldTakeover onGiveUp={vi.fn()} onHomecoming={vi.fn()} />);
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
    render(<RealWorldTakeover onGiveUp={vi.fn()} onHomecoming={vi.fn()} />);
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
  it('once caught, the card offers a way on', async () => {
    withWebGL(true);
    render(<RealWorldTakeover onGiveUp={vi.fn()} onHomecoming={vi.fn()} />);
    await waitFor(() => expect(realWorld.boot).toHaveBeenCalled());

    act(() => realWorld.callbacks().onCaught());
    expect(screen.getByRole('button', { name: /^try again$/i })).toBeTruthy();
  });

  describe('the pilot seat swaps the ship for the flight home', () => {
    it('disposes the ship before the flight boots, and hands the flight what the ship passed on', async () => {
      withWebGL(true);
      render(<RealWorldTakeover onGiveUp={vi.fn()} onHomecoming={vi.fn()} />);
      await sitInThePilotSeat();

      // One boot owns the GPU at a time: the ship's WebGL context is gone before the flight makes its own.
      expect(realWorld.handle.dispose).toHaveBeenCalledTimes(1);
      expect(realWorld.handle.dispose.mock.invocationCallOrder[0]).toBeLessThan(
        flight.boot.mock.invocationCallOrder[0]
      );
      expect(realWorld.boot).toHaveBeenCalledTimes(1);
      const [host, , options] = flight.boot.mock.calls[0];
      expect(screen.getByTestId('real-world').contains(host)).toBe(true);
      expect(options).toEqual({ outcome: HANDED_OVER });
    });

    it('holds the loading card over the swap, not the ship’s hint over an empty view', async () => {
      withWebGL(true);
      render(<RealWorldTakeover onGiveUp={vi.fn()} onHomecoming={vi.fn()} />);
      await waitFor(() => expect(screen.getByText(/wasd to walk/i)).toBeTruthy());

      act(() => realWorld.callbacks().onStoryStop('pilotSeat', HANDED_OVER));
      expect(screen.getByText(/opening your eyes/i)).toBeTruthy();
      expect(screen.queryByText(/wasd to walk/i)).toBeNull();

      await waitFor(() => expect(flight.boot).toHaveBeenCalledTimes(1));
      await waitFor(() => expect(screen.queryByText(/opening your eyes/i)).toBeNull());
    });

    it('steers by drag or keys in the flight, with no crosshair, and frees it on unmount', async () => {
      withWebGL(true);
      const { unmount } = render(<RealWorldTakeover onGiveUp={vi.fn()} onHomecoming={vi.fn()} />);
      await sitInThePilotSeat();

      expect(screen.getByText(/to steer/i)).toBeTruthy();
      unmount();
      expect(flight.handle.dispose).toHaveBeenCalledTimes(1);
    });

    it('downed in the flight, Try again restarts the stage (its checkpoint, #280)', async () => {
      withWebGL(true);
      render(<RealWorldTakeover onGiveUp={vi.fn()} onHomecoming={vi.fn()} />);
      await sitInThePilotSeat();

      act(() => flight.callbacks().onDowned());
      expect(screen.getByRole('alert').textContent).toMatch(/back where this stretch began/i);
      await userEvent.click(screen.getByRole('button', { name: /^try again$/i }));
      expect(flight.handle.retry).toHaveBeenCalledTimes(1);
      expect(screen.queryByRole('alert')).toBeNull();
    });

    it('downed in the flight, the gentler fire is offered once, and stays on (#279)', async () => {
      withWebGL(true);
      render(<RealWorldTakeover onGiveUp={vi.fn()} onHomecoming={vi.fn()} />);
      await sitInThePilotSeat();

      act(() => flight.callbacks().onDowned());
      await userEvent.click(screen.getByRole('button', { name: /gentler/i }));
      expect(flight.handle.retry).toHaveBeenCalledWith(true);
      act(() => flight.callbacks().onDowned());
      expect(screen.queryByRole('button', { name: /gentler/i })).toBeNull();
    });

    it('a stage done, its results card shows stats only (no score), and flies on to the next (#280)', async () => {
      withWebGL(true);
      render(<RealWorldTakeover onGiveUp={vi.fn()} onHomecoming={vi.fn()} />);
      await sitInThePilotSeat();

      act(() =>
        flight.callbacks().onStageCleared({
          stage: 'wreckField',
          stats: { knockOuts: 31, hits: 2, weaponsFound: 1 },
          next: 'relayStation'
        })
      );
      expect(screen.getByText(/the wreck field: clear/i)).toBeTruthy();
      expect(screen.getByText('Knock-outs: 31')).toBeTruthy();
      expect(screen.getByText('Hits taken: 2')).toBeTruthy();
      expect(screen.getByText('Weapons found: 1')).toBeTruthy();
      expect(screen.queryByText(/score/i)).toBeNull();
      await userEvent.click(screen.getByRole('button', { name: /fly on: the relay station/i }));
      expect(flight.handle.nextStage).toHaveBeenCalledTimes(1);
      expect(screen.queryByText(/clear\./i)).toBeNull();
    });

    it('Earth in view (#244) fades to warm white and hands over to the homecoming (#318)', async () => {
      withWebGL(true);
      const onGiveUp = vi.fn();
      const onHomecoming = vi.fn();
      render(<RealWorldTakeover onGiveUp={onGiveUp} onHomecoming={onHomecoming} />);
      await sitInThePilotSeat();

      act(() => flight.callbacks().onStoryStop('earthInView'));
      expect(screen.getByTestId('fade-to-white')).toBeTruthy();
      // No card and no way back: it's going home. A pause on the way doesn't stop it.
      expect(screen.queryByRole('alert')).toBeNull();
      act(() => flight.callbacks().onPausedChange(true));
      expect(screen.queryByText(/click to keep going/i)).toBeNull();
      expect(onHomecoming).not.toHaveBeenCalled();
      await waitFor(() => expect(onHomecoming).toHaveBeenCalledTimes(1), { timeout: 3000 });
      expect(onGiveUp).not.toHaveBeenCalled();
    });
  });

  it('without WebGL, says so and offers the only way back', async () => {
    withWebGL(false);
    const onGiveUp = vi.fn();
    render(<RealWorldTakeover onGiveUp={onGiveUp} onHomecoming={vi.fn()} />);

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
    render(<RealWorldTakeover onGiveUp={vi.fn()} onHomecoming={vi.fn()} />);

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

  it('draws the watchers’ sight cones only with &cones=1 (#270)', () => {
    expect(devOptions('?rw=deck&cones=1', false)).toEqual({ start: 'deck', cones: true });
    expect(devOptions('?rw=deck', false).cones).toBeUndefined();
  });

  it('wakes straight into the flight home with ?rw=flight', () => {
    expect(devStage('?mode=interactive&rw=flight')).toBe('flight');
    expect(devStage('?rw=deck')).toBe('ship');
    expect(devStage('')).toBe('ship');
  });

  it('flies as if the crew fled by pod with &fled=1', () => {
    expect(devFlightOptions('?rw=flight&fled=1')).toEqual({ crewFled: true });
    expect(devFlightOptions('?rw=flight')).toEqual({});
    expect(devFlightOptions('?rw=flight&gentle=1')).toEqual({ gentle: true });
    expect(devFlightOptions('?rw=flight&stage=3')).toEqual({ stage: 2 });
    expect(devFlightOptions('?rw=flight&stage=0')).toEqual({});
  });
});
