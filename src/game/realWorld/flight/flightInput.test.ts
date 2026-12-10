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

  it('behind a card, nothing steers', () => {
    const { host, controls } = setup(true);
    key('keydown', 'KeyD');
    pointer(host, 'pointerdown', 0, 0);
    pointer(host, 'pointermove', 100, 0);
    expect(controls.take(0.05)).toEqual({ keys: { x: 0, y: 0 }, drag: { x: 0, y: 0 } });
  });
});
