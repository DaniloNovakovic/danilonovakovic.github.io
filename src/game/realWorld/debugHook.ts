import {
  DECK_ESCAPE,
  SHIP_DECK,
  type Escape,
  type Explorer,
  type GuardKind,
  type GuardState,
  type StoryStopId
} from '@/game/core/realWorld';

/**
 * Dev-only window hook for agents and Playwright in the real world (ADR-0007):
 * read where Danilo and the aliens are, move him, and freeze or step the game
 * clock, instead of steering by timed key holds and judging screenshots.
 * Installed by bootRealWorld behind `import.meta.env.DEV`; never shipped.
 *
 *   await page.evaluate(() => window.__realWorldDebug?.state())
 */
export const REAL_WORLD_DEBUG_GLOBAL = '__realWorldDebug';

/** What the hook reads from, and drives, in the booted real world. */
export interface RealWorldDebugTarget {
  explorer(): Explorer;
  escape(): Escape;
  /** Which way the view faces, in radians. */
  yaw(): number;
  /** Put Danilo here, turning the view to `yaw` when given. */
  place(explorer: Explorer, yaw?: number): void;
  /** Stop (or restart) the frame loop's game clock; the view keeps rendering. */
  setFrozen(frozen: boolean): void;
  /** Run one frame of the game, `dt` seconds long. */
  advance(dt: number): void;
}

/** `step()` runs the game in frames no longer than this, as the frame loop would. */
const STEP_FRAME = 1 / 60;

export interface RealWorldDebugGuard {
  kind: GuardKind;
  x: number;
  z: number;
  yaw: number;
  /** 0..1; full is caught. */
  alert: number;
  state: GuardState;
  /** Called over the PA: on its way to the break room, or back. */
  onBreak: 'going' | 'back' | null;
}

export interface RealWorldDebugState {
  /** Room-local metres (the same as `?at=`), yaw in radians. */
  danilo: { room: 'lab' | 'deck'; x: number; z: number; yaw: number };
  /** The latest checkpoint reached on the deck. */
  checkpoint: string | null;
  /** In the plan's order. */
  guards: RealWorldDebugGuard[];
  doorOpen: boolean;
  cageOpen: boolean;
  armed: boolean;
  /** Seconds to the chime; at or under 0, they're on their way back. */
  breakTime: { left: number } | null;
  caught: boolean;
  storyStop: StoryStopId | null;
  /** The game clock is frozen by `pause()`. */
  paused: boolean;
}

export interface RealWorldDebugHook {
  state(): RealWorldDebugState;
  /** Move Danilo in the room he's in (room-local metres), standing still; keeps his facing when `yaw` is omitted. */
  teleport(x: number, z: number, yaw?: number): void;
  /** Freeze the game clock: nothing moves until `step()` or `resume()`. No pause card. */
  pause(): void;
  resume(): void;
  /** Run the game `seconds` on, frame by frame, right now (paused or not); returns the state after. */
  step(seconds: number): RealWorldDebugState;
}

export function createRealWorldDebugHook(target: RealWorldDebugTarget): RealWorldDebugHook {
  const plan = DECK_ESCAPE;
  let paused = false;
  const setPaused = (next: boolean) => {
    paused = next;
    target.setFrozen(next);
  };
  const hook: RealWorldDebugHook = {
    pause: () => setPaused(true),
    resume: () => setPaused(false),
    step(seconds) {
      const frames = Math.ceil(seconds / STEP_FRAME - 1e-9);
      for (let i = 0; i < frames; i++) target.advance(seconds / frames);
      return hook.state();
    },
    state() {
      const { room, walker } = target.explorer();
      const escape = target.escape();
      return {
        danilo: { room: room === SHIP_DECK ? 'deck' : 'lab', x: walker.x, z: walker.z, yaw: target.yaw() },
        checkpoint: plan.checkpoints[escape.checkpoint]?.id ?? null,
        guards: escape.guards.map((guard, i) => ({
          kind: plan.guards[i].kind,
          x: guard.patrol.x,
          z: guard.patrol.z,
          yaw: guard.patrol.yaw,
          alert: guard.alert,
          state: guard.state,
          onBreak: escape.breakTime?.errands[i]?.phase ?? null
        })),
        doorOpen: escape.doorOpen,
        cageOpen: escape.cageOpen,
        armed: escape.armed,
        breakTime: escape.breakTime ? { left: escape.breakTime.left } : null,
        caught: escape.caught,
        storyStop: escape.storyStop,
        paused
      };
    },
    teleport(x, z, yaw) {
      const explorer = target.explorer();
      target.place({ ...explorer, walker: { x, z, vx: 0, vz: 0 }, fall: null }, yaw);
    }
  };
  return hook;
}

/** Installs the hook on `target` and returns the uninstall function, which also lets the clock run again. */
export function installRealWorldDebugHook(target: Record<string, unknown>, world: RealWorldDebugTarget): () => void {
  const hook = createRealWorldDebugHook(world);
  target[REAL_WORLD_DEBUG_GLOBAL] = hook;
  return () => {
    hook.resume();
    if (target[REAL_WORLD_DEBUG_GLOBAL] === hook) delete target[REAL_WORLD_DEBUG_GLOBAL];
  };
}
