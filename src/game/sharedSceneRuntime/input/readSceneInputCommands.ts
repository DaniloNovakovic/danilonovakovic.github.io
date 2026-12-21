import * as Phaser from 'phaser';
import type { TouchBridgeState } from '@/game/bridge/store';
import type { InputCommandFrame } from '../../core/input/commands';
import { resetInputCommandFrame } from '../../core/input/commands';

export interface SceneInputKeys {
  cursors: Phaser.Types.Input.Keyboard.CursorKeys;
  wasd: {
    a: Phaser.Input.Keyboard.Key;
    d: Phaser.Input.Keyboard.Key;
    w: Phaser.Input.Keyboard.Key;
    s: Phaser.Input.Keyboard.Key;
  };
  interactKey: Phaser.Input.Keyboard.Key;
  hKey?: Phaser.Input.Keyboard.Key;
  escapeKey?: Phaser.Input.Keyboard.Key;
}

interface ReadSceneInputOptions extends SceneInputKeys {
  frame: InputCommandFrame;
  touch: TouchBridgeState;
  oneShots: { jumpQueued: boolean; interactTap: boolean };
  allowJump: boolean;
  allowSprint: boolean;
}

/** -1 for the negative key, else 1 for the positive one, else 0 (negative wins when both are held). */
const keyAxis = (negative: boolean, positive: boolean) => (negative ? -1 : positive ? 1 : 0);

/** The touch pad's axis when it's pushed, otherwise the keyboard's. */
const touchOrKeys = (touchAxis: number, keyboardAxis: number) => (touchAxis !== 0 ? touchAxis : keyboardAxis);

const justDown = (key: Phaser.Input.Keyboard.Key | undefined) => (key ? Phaser.Input.Keyboard.JustDown(key) : false);

export function readSceneInputCommands(options: ReadSceneInputOptions): InputCommandFrame {
  const { frame, cursors, wasd, interactKey, hKey, escapeKey, touch, oneShots } = options;
  resetInputCommandFrame(frame);

  const digitalAxis = keyAxis(cursors.left.isDown || wasd.a.isDown, cursors.right.isDown || wasd.d.isDown);
  const digitalVerticalAxis = keyAxis(cursors.up.isDown || wasd.w.isDown, cursors.down.isDown || wasd.s.isDown);
  frame.moveAxis = touchOrKeys(touch.right - touch.left, digitalAxis);
  frame.verticalAxis = touchOrKeys(touch.down - touch.up, digitalVerticalAxis);
  frame.sprint = options.allowSprint && cursors.shift.isDown;
  frame.jump = options.allowJump && (cursors.space.isDown || oneShots.jumpQueued);
  frame.interact = Phaser.Input.Keyboard.JustDown(interactKey) || oneShots.interactTap;
  frame.exitContext = justDown(hKey) || justDown(escapeKey);

  return frame;
}
