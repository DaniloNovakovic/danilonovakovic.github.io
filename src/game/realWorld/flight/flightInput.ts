import type { FlightInput } from '@/game/core/realWorld/flight';
import { createDomListeners } from '../domListeners';

const UP = ['KeyW', 'ArrowUp'];
const DOWN = ['KeyS', 'ArrowDown'];
const RIGHT = ['KeyD', 'ArrowRight'];
const LEFT = ['KeyA', 'ArrowLeft'];
/** The ship follows a drag a little further than the thumb went, so a short drag crosses the field. */
const DRAG_GAIN = 1.3;

/** What the input asks of the flight it drives. */
export interface FlightInputHooks {
  /** Paused, downed, or past the wave: holding still behind a card. */
  isBlocked(): boolean;
  /** `Esc`, the window losing focus, the tab hidden. */
  pause(): void;
}

export interface FlightControls {
  /**
   * This frame's steering: the keys held, and how far a drag has moved since
   * last asked, in metres at `metresPerPixel`. Read it before the next call (reused each frame).
   */
  take(metresPerPixel: number): Readonly<FlightInput>;
  /** Let go of every key and any drag. */
  release(): void;
  dispose(): void;
}

/**
 * The flight's own controls (#239): WASD or the arrow keys, and a drag
 * anywhere to steer, relative, so the thumb never covers the ship (any
 * pointer: touch, pen or mouse). No aiming and no fire button: the blaster
 * fires by itself. It reads; the flight decides.
 */
export function createFlightInput(host: HTMLElement, hooks: FlightInputHooks): FlightControls {
  const keys = new Set<string>();
  const drag = { id: -1, x: 0, y: 0, dx: 0, dy: 0 };
  const input: FlightInput = { keys: { x: 0, y: 0 }, drag: { x: 0, y: 0 } };

  const listeners = createDomListeners();
  const { on } = listeners;
  const release = () => {
    keys.clear();
    drag.id = -1;
    drag.dx = drag.dy = 0;
  };

  on<KeyboardEvent>(window, 'keydown', (event) => {
    if (event.key === 'Escape' || event.code === 'Escape') return hooks.pause();
    if (hooks.isBlocked()) return;
    if ([...UP, ...DOWN, ...LEFT, ...RIGHT].includes(event.code)) {
      keys.add(event.code);
      event.preventDefault();
    }
  });
  on<KeyboardEvent>(window, 'keyup', (event) => keys.delete(event.code));
  on(window, 'blur', () => hooks.pause());
  on(document, 'visibilitychange', () => {
    if (document.hidden) hooks.pause();
  });

  on<PointerEvent>(host, 'pointerdown', (event) => {
    if (hooks.isBlocked() || drag.id !== -1) return;
    drag.id = event.pointerId;
    drag.x = event.clientX;
    drag.y = event.clientY;
    // Keep the drag when the thumb slides off the field; a pointer the browser doesn't track can't be captured.
    try {
      host.setPointerCapture?.(event.pointerId);
    } catch {
      // Steering still works while it stays over the host.
    }
  });
  on<PointerEvent>(host, 'pointermove', (event) => {
    if (event.pointerId !== drag.id) return;
    if (!hooks.isBlocked()) {
      drag.dx += event.clientX - drag.x;
      drag.dy += event.clientY - drag.y;
    }
    drag.x = event.clientX;
    drag.y = event.clientY;
  });
  const letGo = (event: PointerEvent) => {
    if (event.pointerId === drag.id) drag.id = -1;
  };
  on(host, 'pointerup', letGo);
  on(host, 'pointercancel', letGo);

  const held = (codes: string[]) => (codes.some((code) => keys.has(code)) ? 1 : 0);
  return {
    take(metresPerPixel) {
      input.keys.x = held(RIGHT) - held(LEFT);
      input.keys.y = held(UP) - held(DOWN);
      // Up the screen is up the field.
      input.drag.x = drag.dx * metresPerPixel * DRAG_GAIN;
      input.drag.y = drag.dy ? -drag.dy * metresPerPixel * DRAG_GAIN : 0;
      drag.dx = drag.dy = 0;
      return input;
    },
    release,
    dispose() {
      listeners.removeAll();
      release();
    }
  };
}
