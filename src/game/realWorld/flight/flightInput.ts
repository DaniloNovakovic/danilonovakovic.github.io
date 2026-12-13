import { WEAPONS, type FlightInput, type WeaponName } from '@/game/core/realWorld/flight';
import { createDomListeners } from '../domListeners';

const UP = ['KeyW', 'ArrowUp'];
const DOWN = ['KeyS', 'ArrowDown'];
const RIGHT = ['KeyD', 'ArrowRight'];
const LEFT = ['KeyA', 'ArrowLeft'];
const FIRE = ['Space'];
/** The weapon slots (#278): 1 to 4 pick one; Q and E (or the wheel) the last or next he has. */
const SLOTS = ['Digit1', 'Digit2', 'Digit3', 'Digit4'];
const CYCLE: Record<string, number> = { KeyQ: -1, KeyE: 1 };
/** The ship follows a drag a little further than the thumb went, so a short drag crosses the field. */
const DRAG_GAIN = 1.3;
/** A screen with no hover and a coarse pointer is a touch screen: the blaster fires by itself from the start. */
const TOUCH_FIRST = '(hover: none) and (pointer: coarse)';

/** What the input asks of the flight it drives. */
export interface FlightInputHooks {
  /** Paused, downed, or past the wave: holding still behind a card. */
  isBlocked(): boolean;
  /** `Esc`, the window losing focus, the tab hidden. */
  pause(): void;
}

export interface FlightControls {
  /**
   * This frame's controls: the keys held, how far a drag has moved since
   * last asked, in metres at `metresPerPixel`, and the trigger. Read it before the next call (reused each frame).
   */
  take(metresPerPixel: number): Readonly<FlightInput>;
  /** Pick `weapon` (a weapon chip tapped): the next frame switches to it, if he has it. */
  pick(weapon: WeaponName): void;
  /** Let go of every key, the fire button and any drag. */
  release(): void;
  dispose(): void;
}

const touchFirst = () => typeof matchMedia === 'function' && matchMedia(TOUCH_FIRST).matches;

/**
 * The flight's own controls (#239, #276): WASD or the arrow keys, and a drag
 * anywhere to steer, relative, so the thumb never covers the ship (any
 * pointer: touch, pen or mouse). On a desktop the blaster fires while Space
 * or the left mouse button is held; on a touch screen it fires by itself
 * (`auto`). Which one follows the last thing used: a touch turns auto-fire
 * on, the fire button turns it off. While flying, Space never presses a
 * focused button (#251): it's the fire button. The number keys 1 to 4 pick a
 * weapon, Q and E or the mouse wheel step through those he has (#278). It
 * reads; the flight decides.
 */
export function createFlightInput(host: HTMLElement, hooks: FlightInputHooks): FlightControls {
  const keys = new Set<string>();
  const drag = { id: -1, x: 0, y: 0, dx: 0, dy: 0 };
  /** The left mouse button, held over the field. */
  let mouseFire = false;
  const input: FlightInput = {
    keys: { x: 0, y: 0 },
    drag: { x: 0, y: 0 },
    fire: false,
    auto: touchFirst(),
    pick: null,
    cycle: 0
  };
  /** A weapon asked for since the last frame: picked by slot, or stepped to. */
  let pick: WeaponName | null = null;
  let cycle = 0;

  const listeners = createDomListeners();
  const { on } = listeners;
  const release = () => {
    keys.clear();
    mouseFire = false;
    pick = null;
    cycle = 0;
    drag.id = -1;
    drag.dx = drag.dy = 0;
  };

  /** 1 to 4 pick a weapon; Q and E step through them (once a press). */
  const switchKey = (event: KeyboardEvent) => {
    const slot = SLOTS.indexOf(event.code);
    if (slot >= 0) pick = WEAPONS[slot];
    if (CYCLE[event.code] && !event.repeat) cycle += CYCLE[event.code];
  };
  on<KeyboardEvent>(window, 'keydown', (event) => {
    if (event.key === 'Escape' || event.code === 'Escape') return hooks.pause();
    if (hooks.isBlocked()) return;
    if (FIRE.includes(event.code)) {
      // Space would press whatever button has focus (a header button, after a click): drop that focus first.
      const focused = document.activeElement;
      if (focused instanceof HTMLElement && focused !== document.body && !host.contains(focused)) focused.blur();
      input.auto = false;
    }
    switchKey(event);
    if ([...UP, ...DOWN, ...LEFT, ...RIGHT, ...FIRE].includes(event.code)) {
      keys.add(event.code);
      event.preventDefault();
    }
  });
  on<KeyboardEvent>(window, 'keyup', (event) => {
    keys.delete(event.code);
    if (FIRE.includes(event.code)) event.preventDefault();
  });
  on(window, 'blur', () => hooks.pause());
  on(document, 'visibilitychange', () => {
    if (document.hidden) hooks.pause();
  });

  on<WheelEvent>(
    host,
    'wheel',
    (event) => {
      if (hooks.isBlocked() || !event.deltaY) return;
      event.preventDefault();
      cycle += Math.sign(event.deltaY);
    },
    { passive: false }
  );

  on<PointerEvent>(host, 'pointerdown', (event) => {
    if (hooks.isBlocked()) return;
    if (event.pointerType === 'mouse') {
      if (event.button === 0) {
        mouseFire = true;
        input.auto = false;
      }
    } else if (event.pointerType === 'touch') input.auto = true;
    if (drag.id !== -1) return;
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
    if (event.pointerType === 'mouse' && event.button === 0) mouseFire = false;
    if (event.pointerId === drag.id) drag.id = -1;
  };
  on(host, 'pointerup', letGo);
  on(host, 'pointercancel', letGo);

  const held = (codes: string[]) => (codes.some((code) => keys.has(code)) ? 1 : 0);
  return {
    take(metresPerPixel) {
      input.keys.x = held(RIGHT) - held(LEFT);
      input.keys.y = held(UP) - held(DOWN);
      input.fire = !hooks.isBlocked() && (held(FIRE) === 1 || mouseFire);
      // Up the screen is up the field.
      input.drag.x = drag.dx * metresPerPixel * DRAG_GAIN;
      input.drag.y = drag.dy ? -drag.dy * metresPerPixel * DRAG_GAIN : 0;
      drag.dx = drag.dy = 0;
      input.pick = pick;
      input.cycle = cycle;
      pick = null;
      cycle = 0;
      return input;
    },
    pick(weapon) {
      if (!hooks.isBlocked()) pick = weapon;
    },
    release,
    dispose() {
      listeners.removeAll();
      release();
    }
  };
}
