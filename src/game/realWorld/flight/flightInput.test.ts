// @vitest-environment happy-dom
import { afterEach, describe, expect, it, vi } from 'vitest';
import { createFlightInput, type FlightControls } from './flightInput';

const key = (type: 'keydown' | 'keyup', code: string) =>
  window.dispatchEvent(new KeyboardEvent(type, { code, key: code === 'Escape' ? 'Escape' : code }));
const pointer = (host: HTMLElement, type: string, x: number, y: number, pointerId = 1) =>
  host.dispatchEvent(new PointerEvent(type, { pointerId, clientX: x, clientY: y, bubbles: true }));

describe('the flight’s controls', () => {
  let controls: FlightControls | undefined;
  const setup = (blocked = false) => {
    const host = document.createElement('div');
    document.body.append(host);
    const hooks = { isBlocked: () => blocked, pause: vi.fn() };
    controls = createFlightInput(host, hooks);
    return { host, hooks, controls };
  };
  afterEach(() => {
    controls?.dispose();
    document.body.innerHTML = '';
  });

  it('WASD and the arrows steer, up the field is up', () => {
    const { controls } = setup();
    key('keydown', 'KeyW');
    key('keydown', 'ArrowLeft');
    expect(controls.take(0.01).keys).toEqual({ x: -1, y: 1 });
    key('keyup', 'KeyW');
    key('keyup', 'ArrowLeft');
    key('keydown', 'KeyD');
    key('keydown', 'ArrowDown');
    expect(controls.take(0.01).keys).toEqual({ x: 1, y: -1 });
  });

  it('a drag anywhere steers by how far it moved, once', () => {
    const { host, controls } = setup();
    pointer(host, 'pointerdown', 300, 300);
    pointer(host, 'pointermove', 340, 280);
    const { drag } = controls.take(0.05);
    expect(drag.x).toBeGreaterThan(0);
    expect(drag.y).toBeGreaterThan(0);
    expect(drag.x / drag.y).toBeCloseTo(2);
    expect(controls.take(0.05).drag).toEqual({ x: 0, y: 0 });
    pointer(host, 'pointerup', 340, 280);
    pointer(host, 'pointermove', 400, 280);
    expect(controls.take(0.05).drag).toEqual({ x: 0, y: 0 });
  });

  it('Esc pauses', () => {
    const { hooks } = setup();
    key('keydown', 'Escape');
    expect(hooks.pause).toHaveBeenCalledTimes(1);
  });

  it('behind a card, nothing steers or fires', () => {
    const { host, controls } = setup(true);
    key('keydown', 'KeyD');
    key('keydown', 'Space');
    key('keydown', 'Digit2');
    key('keydown', 'KeyE');
    controls.pick('mop');
    pointer(host, 'pointerdown', 0, 0);
    pointer(host, 'pointermove', 100, 0);
    expect(controls.take(0.05)).toEqual({
      keys: { x: 0, y: 0 },
      drag: { x: 0, y: 0 },
      fire: false,
      auto: false,
      pick: null,
      cycle: 0
    });
  });
});

describe('switching weapons (#278)', () => {
  let controls: FlightControls | undefined;
  afterEach(() => {
    controls?.dispose();
    document.body.innerHTML = '';
  });
  const setup = () => {
    const host = document.createElement('div');
    document.body.append(host);
    controls = createFlightInput(host, { isBlocked: () => false, pause: vi.fn() });
    return { host, controls };
  };

  it('1 to 4 pick a slot, once', () => {
    const { controls } = setup();
    key('keydown', 'Digit3');
    expect(controls.take(0.05).pick).toBe('drip');
    expect(controls.take(0.05).pick).toBeNull();
    key('keydown', 'Digit4');
    expect(controls.take(0.05).pick).toBe('lance');
  });

  it('Q and E, or the wheel, step to the last or next weapon', () => {
    const { host, controls } = setup();
    key('keydown', 'KeyE');
    expect(controls.take(0.05).cycle).toBe(1);
    key('keydown', 'KeyQ');
    expect(controls.take(0.05).cycle).toBe(-1);
    host.dispatchEvent(new WheelEvent('wheel', { deltaY: 120, bubbles: true, cancelable: true }));
    expect(controls.take(0.05).cycle).toBe(1);
    expect(controls.take(0.05).cycle).toBe(0);
  });

  it('a weapon chip tapped picks it', () => {
    const { controls } = setup();
    controls.pick('lance');
    expect(controls.take(0.05).pick).toBe('lance');
  });
});

describe('the fire button (#276)', () => {
  let controls: FlightControls | undefined;
  const setup = () => {
    const host = document.createElement('div');
    document.body.append(host);
    controls = createFlightInput(host, { isBlocked: () => false, pause: vi.fn() });
    return { host, controls };
  };
  const press = (host: HTMLElement, type: string, pointerType: string, button = 0) =>
    host.dispatchEvent(new PointerEvent(type, { pointerId: 3, pointerType, button, bubbles: true }));
  afterEach(() => {
    controls?.dispose();
    document.body.innerHTML = '';
  });

  it('on a desktop nothing fires by itself', () => {
    const { controls } = setup();
    expect(controls.take(0.01)).toMatchObject({ fire: false, auto: false });
  });

  it('Space fires while it’s held', () => {
    const { controls } = setup();
    key('keydown', 'Space');
    expect(controls.take(0.01).fire).toBe(true);
    key('keyup', 'Space');
    expect(controls.take(0.01).fire).toBe(false);
  });

  it('the left mouse button fires while it’s held; the right one doesn’t', () => {
    const { host, controls } = setup();
    press(host, 'pointerdown', 'mouse');
    expect(controls.take(0.01).fire).toBe(true);
    press(host, 'pointerup', 'mouse');
    expect(controls.take(0.01).fire).toBe(false);
    press(host, 'pointerdown', 'mouse', 2);
    expect(controls.take(0.01).fire).toBe(false);
  });

  it('a touch turns auto-fire on; the fire button turns it back off', () => {
    const { host, controls } = setup();
    press(host, 'pointerdown', 'touch');
    press(host, 'pointerup', 'touch');
    expect(controls.take(0.01)).toMatchObject({ fire: false, auto: true });
    key('keydown', 'Space');
    expect(controls.take(0.01)).toMatchObject({ fire: true, auto: false });
  });

  it('a touch-first screen auto-fires from the start', () => {
    const real = window.matchMedia;
    window.matchMedia = ((query: string) => ({ ...real(query), matches: query.includes('coarse') })) as typeof real;
    try {
      expect(setup().controls.take(0.01).auto).toBe(true);
    } finally {
      window.matchMedia = real;
    }
  });

  it('Space never presses a focused header button while flying (#251)', () => {
    setup();
    const onPress = vi.fn();
    const button = document.createElement('button');
    button.addEventListener('click', onPress);
    document.body.append(button);
    button.focus();
    const down = new KeyboardEvent('keydown', { code: 'Space', key: ' ', cancelable: true });
    window.dispatchEvent(down);
    expect(document.activeElement).not.toBe(button);
    expect(down.defaultPrevented).toBe(true);
    const up = new KeyboardEvent('keyup', { code: 'Space', key: ' ', cancelable: true });
    window.dispatchEvent(up);
    expect(up.defaultPrevented).toBe(true);
    expect(onPress).not.toHaveBeenCalled();
  });
});
