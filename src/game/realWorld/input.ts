import { createDomListeners } from './domListeners';

const MOUSE_LOOK = 0.0022;
const TOUCH_LOOK = 0.006;
const STICK_REACH_PX = 50;
/** On touch, pressing the button this long puts a held thing down instead of throwing it. */
const PUT_DOWN_PRESS_MS = 400;
const FORWARD = ['KeyW', 'ArrowUp'];
const BACK = ['KeyS', 'ArrowDown'];
const RIGHT = ['KeyD', 'ArrowRight'];
const LEFT = ['KeyA', 'ArrowLeft'];
/** Crouch, or stand up again (#304): a toggle, so sneaking doesn't tie up a finger. */
const CROUCH = 'KeyC';

/** The touch crouch button's words, from the i18n messages: as it stands, and crouched. */
export interface CrouchText {
  crouch: string;
  stand: string;
}

/** What the input asks of the game it drives. */
export interface InputHooks {
  isPaused(): boolean;
  /** Caught, or at a story stop: holding still behind a card. */
  isStopped(): boolean;
  /** Lost pointer lock, `Esc` on touch, tab hidden. */
  pause(): void;
  /** The action: `gentle` puts a held thing down instead of throwing it. */
  press(gentle: boolean): void;
  letGo(): void;
  /** Whether the touch button acts on release (a tap throws, a long press puts down) instead of on press. */
  actsOnRelease(): boolean;
  /** A number key, `1`–`3`: the choice by that number on the screen Danilo's at, if he's at one (#188, #202). */
  choose(choice: number): void;
  /** At a screen (#202): the mouse is his, for its pointer, not locked for looking. */
  atScreen(): boolean;
  /** At a screen: the pointer to (`x`, `y`) on the page. */
  pointAt(x: number, y: number): void;
  /** At a screen: a click or tap at (`x`, `y`) on the page; true if it was on the screen. */
  pickAt(x: number, y: number): boolean;
  /** At a screen: `Esc`, or a click off it, steps back. */
  stepBack(): void;
  /** At a screen: `↑`/`↓` move its highlight. */
  moveSelection(by: 1 | -1): void;
  /** At a screen: `Enter`/`Space` pick what's highlighted. */
  pickSelected(): void;
  /** `C`, or the touch crouch button: crouch, or stand up again (#304). */
  toggleCrouch(): void;
}

/** At a screen, these keys work its highlight instead of walking (WASD still walks, and steps back). */
const SCREEN_KEYS: Readonly<Record<string, 1 | -1 | 'pick' | 'none'>> = {
  ArrowUp: -1,
  ArrowDown: 1,
  ArrowLeft: 'none',
  ArrowRight: 'none',
  Enter: 'pick',
  NumpadEnter: 'pick',
  Space: 'pick'
};

/** The number keys, top row or keypad: their number. */
const NUMBER_KEY = /^(?:Digit|Numpad)([1-9])$/;

export interface Input {
  /** Walking, from the keys and the touch stick: forward and strafe, each -1..1. Read it before the next call (reused each frame). */
  move(): Readonly<{ forward: number; strafe: number }>;
  /** How far to turn since last asked, in radians. Read it before the next call (reused each frame). */
  takeLook(): Readonly<{ dx: number; dy: number }>;
  /** Desktop: take the mouse (does nothing on touch or under a browser test). */
  lockPointer(): void;
  /** Hand the pointer back, for a card's button. */
  unlockPointer(): void;
  /** Let go of every key, the stick, and the look thumb. */
  release(): void;
  /** Touch: the crouch button, reading how Danilo stands; hidden (null) where crouching does nothing. */
  showCrouch(crouched: boolean | null): void;
  dispose(): void;
}

/**
 * Keyboard, mouse and pointer lock on desktop; the left-thumb stick, the
 * right-thumb look, the action button and the crouch button on touch. It
 * reads; `hooks` decide.
 */
export function createInput(
  host: HTMLElement,
  canvas: HTMLCanvasElement,
  action: HTMLButtonElement,
  { isTouch, automated, text }: { isTouch: boolean; automated: boolean; text: CrouchText },
  hooks: InputHooks
): Input {
  const stick = document.createElement('div');
  stick.className =
    'pointer-events-none fixed hidden h-[110px] w-[110px] -translate-x-1/2 -translate-y-1/2 rounded-full border-2 border-white/70';
  const knob = document.createElement('div');
  knob.className = 'absolute left-[35px] top-[35px] h-10 w-10 rounded-full bg-white/70';
  stick.append(knob);
  // Beside the action button, smaller: pressed now and then, not in a hurry.
  const crouch = document.createElement('button');
  crouch.type = 'button';
  crouch.className =
    'absolute bottom-[max(5.75rem,env(safe-area-inset-bottom))] right-[7.75rem] hidden h-14 w-14 rounded-full border-[3px] border-[#0b0e1c] bg-white/80 text-[0.65rem] font-bold uppercase text-[#0b0e1c] aria-pressed:bg-[#ffd36e]';
  host.append(stick, crouch);

  const keys = new Set<string>();
  const look = { dx: 0, dy: 0 };
  const touchStick = { id: -1, ox: 0, oy: 0, x: 0, y: 0 };
  let lookId = -1;
  let lastLook = { x: 0, y: 0 };
  const blocked = () => hooks.isPaused() || hooks.isStopped();

  const releaseStick = () => {
    touchStick.id = -1;
    touchStick.x = touchStick.y = 0;
    stick.classList.add('hidden');
    knob.style.transform = '';
  };
  const lockPointer = () => {
    if (isTouch || automated || document.pointerLockElement === canvas) return;
    try {
      const pending = canvas.requestPointerLock() as unknown as Promise<void> | undefined;
      pending?.catch?.(() => hooks.pause());
    } catch {
      hooks.pause();
    }
  };

  const listeners = createDomListeners();
  const { on } = listeners;

  /** `Esc`: at a screen the mouse is free, so it's a key like any other and steps back; on touch it pauses. */
  const onEscape = () => {
    if (hooks.atScreen() && !blocked()) hooks.stepBack();
    else if (isTouch) hooks.pause();
  };
  /** A key that works the screen's highlight: true if it was one. */
  const onScreenKey = (event: KeyboardEvent) => {
    const does = SCREEN_KEYS[event.code];
    if (!does) return false;
    event.preventDefault();
    if (does === 'pick') {
      if (!event.repeat) hooks.pickSelected();
    } else if (does !== 'none') hooks.moveSelection(does);
    return true;
  };
  /** A key just pressed (not held): `E` acts gently, `C` crouches, a number picks. */
  const onKeyPressed = (code: string) => {
    if (code === 'KeyE') hooks.press(true);
    if (code === CROUCH) hooks.toggleCrouch();
    const number = NUMBER_KEY.exec(code);
    if (number) hooks.choose(Number(number[1]));
  };
  on<KeyboardEvent>(window, 'keydown', (event) => {
    if (event.key === 'Escape') return onEscape();
    if (blocked()) return;
    if (hooks.atScreen() && onScreenKey(event)) return;
    keys.add(event.code);
    if (!event.repeat) onKeyPressed(event.code);
  });
  on<KeyboardEvent>(window, 'keyup', (event) => {
    keys.delete(event.code);
    if (event.code === 'KeyE') hooks.letGo();
  });
  on(window, 'blur', () => {
    keys.clear();
    hooks.letGo();
  });
  on(document, 'visibilitychange', () => {
    if (document.hidden) hooks.pause();
  });
  on(document, 'pointerlockchange', () => {
    // Let go of on purpose at a screen: not a pause.
    if (!isTouch && !automated && document.pointerLockElement !== canvas && !hooks.atScreen()) hooks.pause();
  });
  on(document, 'pointerlockerror', () => {
    if (!automated) hooks.pause();
  });
  on<MouseEvent>(document, 'mousemove', (event) => {
    if (!isTouch && hooks.atScreen() && !blocked()) return hooks.pointAt(event.clientX, event.clientY);
    if (document.pointerLockElement !== canvas) return;
    look.dx += event.movementX * MOUSE_LOOK;
    look.dy += event.movementY * MOUSE_LOOK;
  });
  on<MouseEvent>(canvas, 'mousedown', (event) => {
    if (isTouch || blocked() || event.button !== 0) return;
    // At a screen a click picks what's under the pointer; off the screen, it steps back (and takes the mouse back).
    if (hooks.atScreen()) {
      if (hooks.pickAt(event.clientX, event.clientY)) return;
      hooks.stepBack();
      return lockPointer();
    }
    // A browser test never gets pointer lock: its clicks act (fire, throw) as a locked mouse's would.
    if (automated || document.pointerLockElement === canvas) hooks.press(false);
    else lockPointer();
  });
  on<MouseEvent>(window, 'mouseup', (event) => {
    if (event.button === 0) hooks.letGo();
  });

  /** Holding something, the touch button acts on release: a tap throws it, a long press puts it down. */
  let pressedAt = -1;
  on<PointerEvent>(action, 'pointerdown', (event) => {
    event.preventDefault();
    event.stopPropagation();
    if (hooks.isPaused()) return;
    if (hooks.actsOnRelease()) pressedAt = performance.now();
    else hooks.press(false);
  });
  on(action, 'pointerup', () => {
    if (pressedAt >= 0 && !hooks.isPaused()) hooks.press(performance.now() - pressedAt >= PUT_DOWN_PRESS_MS);
    pressedAt = -1;
    hooks.letGo();
  });
  const cancelPress = () => {
    pressedAt = -1;
    hooks.letGo();
  };
  on<PointerEvent>(crouch, 'pointerdown', (event) => {
    event.preventDefault();
    event.stopPropagation();
    if (!blocked()) hooks.toggleCrouch();
  });
  on(action, 'pointercancel', cancelPress);
  on(action, 'pointerleave', cancelPress);

  on<PointerEvent>(canvas, 'pointerdown', (event) => {
    if (blocked() || event.pointerType !== 'touch') return;
    // At a screen, a tap on it picks; anywhere else the thumbs walk (stepping back) and look as ever.
    if (hooks.atScreen() && hooks.pickAt(event.clientX, event.clientY)) return;
    if (event.clientX < host.clientWidth / 2 && touchStick.id === -1) {
      Object.assign(touchStick, { id: event.pointerId, ox: event.clientX, oy: event.clientY, x: 0, y: 0 });
      stick.style.left = `${event.clientX}px`;
      stick.style.top = `${event.clientY}px`;
      stick.classList.remove('hidden');
    } else if (lookId === -1) {
      lookId = event.pointerId;
      lastLook = { x: event.clientX, y: event.clientY };
    }
  });
  on<PointerEvent>(canvas, 'pointermove', (event) => {
    if (event.pointerId === touchStick.id) {
      let x = event.clientX - touchStick.ox;
      let y = event.clientY - touchStick.oy;
      const length = Math.hypot(x, y);
      if (length > STICK_REACH_PX) {
        x = (x / length) * STICK_REACH_PX;
        y = (y / length) * STICK_REACH_PX;
      }
      touchStick.x = x / STICK_REACH_PX;
      touchStick.y = y / STICK_REACH_PX;
      knob.style.transform = `translate(${x}px, ${y}px)`;
    } else if (event.pointerId === lookId) {
      look.dx += (event.clientX - lastLook.x) * TOUCH_LOOK;
      look.dy += (event.clientY - lastLook.y) * TOUCH_LOOK;
      lastLook = { x: event.clientX, y: event.clientY };
    }
  });
  const onPointerUp = (event: PointerEvent) => {
    if (event.pointerId === touchStick.id) releaseStick();
    if (event.pointerId === lookId) lookId = -1;
  };
  on(canvas, 'pointerup', onPointerUp);
  on(canvas, 'pointercancel', onPointerUp);

  const held = (codes: readonly string[]) => {
    for (const code of codes) if (keys.has(code)) return 1;
    return 0;
  };
  // Asked every frame: filled in place, never a new object.
  const walk = { forward: 0, strafe: 0 };
  const taken = { dx: 0, dy: 0 };

  return {
    move() {
      walk.forward = held(FORWARD) - held(BACK) - touchStick.y;
      walk.strafe = held(RIGHT) - held(LEFT) + touchStick.x;
      return walk;
    },
    takeLook() {
      taken.dx = look.dx;
      taken.dy = look.dy;
      look.dx = look.dy = 0;
      return taken;
    },
    lockPointer,
    unlockPointer() {
      if (document.pointerLockElement === canvas) document.exitPointerLock();
    },
    release() {
      keys.clear();
      releaseStick();
      lookId = -1;
    },
    showCrouch(crouched) {
      crouch.classList.toggle('hidden', !isTouch || crouched === null);
      if (crouched === null) return;
      const label = crouched ? text.stand : text.crouch;
      if (crouch.textContent !== label) crouch.textContent = label;
      crouch.setAttribute('aria-pressed', String(crouched));
    },
    dispose() {
      listeners.removeAll();
      if (document.pointerLockElement === canvas) document.exitPointerLock();
      stick.remove();
      crouch.remove();
    }
  };
}
