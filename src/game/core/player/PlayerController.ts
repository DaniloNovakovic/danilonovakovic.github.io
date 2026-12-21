/**
 * PlayerController — ECS-authoritative player logic.
 *
 * Owns one EcsWorld per instance (scoped to a single scene lifetime), the
 * player entity, all component stores, and the movement systems. Exposes a
 * minimal surface that both OverworldScene and HobbiesScene consume.
 *
 * Phaser-specific types are hidden behind the `PhysicsSprite` duck-type so
 * this module stays free of direct Phaser imports (see 10-architecture.mdc).
 */
import { EcsWorld } from '../ecs/world';
import { createPlayerComponentStores } from '../ecs/components/player';
import { runPlayerInputAndMovementSystems } from '../ecs/systems/playerSystems';
import type { EntityId } from '../ecs/world';
import type { PlayerComponentStores } from '../ecs/components/player';

/** Minimal physics-sprite interface — satisfied structurally by Phaser sprites. */
export interface PhysicsSprite {
  x: number;
  y: number;
  setVelocityX(vx: number): void;
  setVelocityY(vy: number): void;
  body: {
    touching: { down: boolean };
    blocked?: { down: boolean };
  };
}

export interface PlayerControllerConfig {
  walkSpeed: number;
  sprintSpeed: number;
  /** Negative — upward impulse applied to the Phaser body on jump. */
  jumpVelocityY: number;
  /** Optional platformer forgiveness after leaving ground. Defaults to 0. */
  coyoteTimeMs?: number;
  /** Optional jump buffering before landing. Defaults to 0. */
  jumpBufferMs?: number;
}

export interface PlayerStepInput {
  left: boolean;
  right: boolean;
  sprint: boolean;
  jump: boolean;
  interact: boolean;
  analogX?: number;
  /** Optional deterministic clock for tests and frame-driven scenes. */
  nowMs?: number;
}

export interface PlayerStepResult {
  velocityX: number;
  facingLeft: boolean;
  moving: boolean;
  interactRequested: boolean;
}

const ZERO_RESULT: PlayerStepResult = {
  velocityX: 0,
  facingLeft: false,
  moving: false,
  interactRequested: false
};

export class PlayerController {
  private readonly world: EcsWorld;
  private readonly stores: PlayerComponentStores;
  private readonly entityId: EntityId;
  private readonly config: PlayerControllerConfig;
  private sprite: PhysicsSprite | null = null;
  private lastGroundedAtMs: number | null = null;
  private bufferedJumpUntilMs: number | null = null;

  constructor(config: PlayerControllerConfig) {
    this.config = config;
    this.world = new EcsWorld();
    this.stores = createPlayerComponentStores(this.world);
    this.entityId = this.world.createEntity();

    this.world.setComponent(this.stores.velocity, this.entityId, { x: 0, y: 0 });
    this.world.setComponent(this.stores.facing, this.entityId, { flipX: false });
    this.world.setComponent(this.stores.movement, this.entityId, {
      walkSpeed: config.walkSpeed,
      sprintSpeed: config.sprintSpeed,
      jumpVelocityY: config.jumpVelocityY
    });
    this.world.setComponent(this.stores.jump, this.entityId, { enabled: true, grounded: false });
    this.world.setComponent(this.stores.interaction, this.entityId, { requested: false });
    this.world.setComponent(this.stores.pause, this.entityId, { paused: false });
    this.world.setComponent(this.stores.input, this.entityId, {
      left: false,
      right: false,
      sprint: false,
      jump: false,
      interact: false
    });
    this.world.setComponent(this.stores.transform, this.entityId, { x: 0, y: 0 });
  }

  /** Attach to a sprite after it is created in the scene. */
  mount(sprite: PhysicsSprite): void {
    this.sprite = sprite;
    this.world.setComponent(this.stores.transform, this.entityId, {
      x: sprite.x,
      y: sprite.y
    });
  }

  pause(): void {
    this.world.setComponent(this.stores.pause, this.entityId, { paused: true });
  }

  resume(): void {
    this.world.setComponent(this.stores.pause, this.entityId, { paused: false });
  }

  /** Feed raw input and grounded state; apply resulting velocity to the sprite body. */
  step(input: PlayerStepInput): PlayerStepResult {
    if (!this.sprite) return ZERO_RESULT;

    const nowMs = input.nowMs ?? Date.now();
    const grounded = this.sprite.body.touching.down || this.sprite.body.blocked?.down === true;
    const hasBufferedJump = this.bufferJump(input.jump, nowMs);

    this.world.setComponent(this.stores.jump, this.entityId, {
      enabled: true,
      grounded: this.groundedOrCoyote(grounded, nowMs)
    });
    this.world.setComponent(this.stores.input, this.entityId, {
      left: input.left,
      right: input.right,
      sprint: input.sprint,
      jump: hasBufferedJump,
      interact: input.interact,
      analogX: input.analogX
    });

    const result = runPlayerInputAndMovementSystems(this.world, this.stores, this.entityId);

    this.sprite.setVelocityX(result.velocityX);
    if (result.shouldJump) {
      this.sprite.setVelocityY(this.config.jumpVelocityY);
      this.bufferedJumpUntilMs = null;
      this.lastGroundedAtMs = null;
    }

    this.world.setComponent(this.stores.transform, this.entityId, {
      x: this.sprite.x,
      y: this.sprite.y
    });

    return {
      velocityX: result.velocityX,
      facingLeft: result.facingLeft,
      moving: result.moving,
      interactRequested: result.interactRequested
    };
  }

  /** Grounded, or just off a ledge within coyote time (and remembers when it last was). */
  private groundedOrCoyote(grounded: boolean, nowMs: number): boolean {
    if (grounded) {
      this.lastGroundedAtMs = nowMs;
      return true;
    }
    const coyoteTimeMs = this.config.coyoteTimeMs ?? 0;
    return coyoteTimeMs > 0 && this.lastGroundedAtMs !== null && nowMs - this.lastGroundedAtMs <= coyoteTimeMs;
  }

  /** Whether a jump is wanted now: pressed this step, or pressed within the jump buffer. */
  private bufferJump(jump: boolean, nowMs: number): boolean {
    const jumpBufferMs = this.config.jumpBufferMs ?? 0;
    if (jump) {
      this.bufferedJumpUntilMs = nowMs + jumpBufferMs;
      return true;
    }
    if (this.bufferedJumpUntilMs !== null && this.bufferedJumpUntilMs < nowMs) {
      this.bufferedJumpUntilMs = null;
    }
    return jumpBufferMs > 0 && this.bufferedJumpUntilMs !== null;
  }

  /** Zero velocity immediately (used when paused but physics world is still running). */
  zeroVelocity(): void {
    this.sprite?.setVelocityX(0);
  }

  getPosition(): { x: number; y: number } {
    return this.world.getComponent(this.stores.transform, this.entityId) ?? { x: 0, y: 0 };
  }
}
