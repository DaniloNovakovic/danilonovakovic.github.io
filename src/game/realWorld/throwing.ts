import {
  BoxGeometry,
  CylinderGeometry,
  Group,
  Euler,
  Mesh,
  MeshToonMaterial,
  Quaternion,
  SphereGeometry,
  TorusGeometry,
  Vector3,
  type Camera,
  type Object3D
} from 'three';
import {
  aimedThrowable,
  clatter,
  stepThrowable,
  throwableRadius,
  throwThrowable,
  type Noise,
  type Point3,
  type RealWorldRoom,
  type Throwable,
  type ThrowableKind,
  type View
} from '@/game/core/realWorld';
import { lumpyGeometry } from './labProps';
import { NIGHT_LAB, type Toon } from './toon';

/** Where a held thing sits, in camera space: low and to the right, like a hand. */
const HOLD_OFFSET = new Vector3(0.3, -0.28, -0.7);
/** How a held thing sits in the hand, in camera space: turned to point ahead, tipped to show its face. */
const HOLD_TURN = new Quaternion().setFromEuler(new Euler(0.35, 0.7, 0.2));
/** What's under the crosshair, in reach, glows a little: that's the one you'd pick up. */
const AIMED_GLOW = 0x3a3550;
/** A soft drop when Danilo lets go without throwing. */
const DROP_VIEW_PITCH = -0.6;
const SQUASH_SECONDS = 0.18;

function throwableMesh(kind: ThrowableKind, toon: Toon): Object3D {
  const r = throwableRadius(kind);
  if (kind === 'ball') {
    const ball = new Group();
    ball.add(new Mesh(new SphereGeometry(r, 12, 9), toon(NIGHT_LAB.alert)));
    const band = new Mesh(new TorusGeometry(r * 0.98, r * 0.18, 5, 16), toon(0xffffff));
    band.rotation.x = Math.PI / 2;
    ball.add(band);
    return ball;
  }
  if (kind === 'paper') return new Mesh(lumpyGeometry(r, 0.3, 0, 3), toon(NIGHT_LAB.paper));
  if (kind === 'can') {
    // A dented drinks can, the machine's pink.
    const can = new Mesh(new CylinderGeometry(r * 0.75, r * 0.75, r * 2.4, 10), toon(NIGHT_LAB.brain));
    can.rotation.z = 0.3;
    return can;
  }
  if (kind === 'spanner') {
    // Lying flat: a ring at one end, an open jaw at the other, its gap facing out. It's
    // round to the physics, so the steel sits low in that ball: flat on whatever it's on.
    const spanner = new Group();
    spanner.position.y = -r * 0.85;
    const steel = toon(NIGHT_LAB.steel);
    spanner.add(new Mesh(new BoxGeometry(r * 2.6, r * 0.22, r * 0.5), steel));
    const ring = new Mesh(new TorusGeometry(r * 0.42, r * 0.16, 6, 14), steel);
    ring.position.x = -r * 1.72;
    ring.rotation.x = Math.PI / 2;
    const jaw = new Mesh(new TorusGeometry(r * 0.45, r * 0.18, 6, 12, Math.PI * 1.45), steel);
    jaw.rotation.z = Math.PI * 0.275;
    const jawEnd = new Group();
    jawEnd.position.x = r * 1.75;
    jawEnd.rotation.x = Math.PI / 2;
    jawEnd.add(jaw);
    spanner.add(ring, jawEnd);
    const resting = new Group();
    resting.add(spanner);
    // Lengthways along its x, as it lies on the cleaners' cart.
    resting.rotation.y = Math.PI / 2;
    return resting;
  }
  const brain = new Mesh(lumpyGeometry(r, 0.12, 1, 5), toon(NIGHT_LAB.brain));
  brain.userData.shape = { x: 1.15, y: 0.85, z: 1.3 };
  return brain;
}

export type LoosePrompt = 'pickUp' | 'throw' | null;

export interface Throwing {
  /**
   * Step every loose thing and keep the held one in hand; `view` is in the
   * room's coordinates. Returns the noises things made landing.
   */
  update(dt: number, view: View, camera: Camera): Noise[];
  /** Click, E or the touch button: pick up what's aimed at, or throw what's held. */
  act(view: View): void;
  /** `E` while holding: put it down gently. */
  drop(view: View): void;
  /** Let go of what's held at `at`, at rest (it settles from there). */
  putDown(at: Point3): void;
  readonly holding: boolean;
  readonly prompt: LoosePrompt;
}

/**
 * The loose things in `room`, starting as `start`. They live under `parent`
 * (the room's root, so they're freed with it), in the room's coordinates.
 */
export function createThrowing(
  parent: Object3D,
  room: RealWorldRoom,
  toon: Toon,
  start: readonly Throwable[]
): Throwing {
  let things: Throwable[] = start.map((thing) => ({ ...thing }));
  // Each thing its own materials, so the one under the crosshair can glow on its own.
  const ownToon: Toon = (color, extra) => toon(color, { ...extra });
  const meshes = new Map(things.map((thing) => [thing.id, throwableMesh(thing.kind, ownToon)]));
  const glow = (mesh: Object3D, on: boolean) =>
    mesh.traverse((part) => {
      if (part instanceof Mesh && part.material instanceof MeshToonMaterial)
        part.material.emissive.setHex(on ? AIMED_GLOW : 0);
    });
  let glowing: string | null = null;
  /** Only the aimed-at thing glows. */
  const glowAimed = () => {
    if (aimedId === glowing) return;
    if (glowing) glow(meshes.get(glowing)!, false);
    if (aimedId) glow(meshes.get(aimedId)!, true);
    glowing = aimedId;
  };
  /** Put a thing's mesh where it is: in the hand turned `held`, or rolling and squashing as it lands. */
  const pose = (thing: Throwable, held: Quaternion | null, dt: number) => {
    const mesh = meshes.get(thing.id)!;
    mesh.position.set(thing.x, thing.y, thing.z);
    const left = Math.max(0, (squash.get(thing.id) ?? 0) - dt);
    squash.set(thing.id, left);
    const flat = (left / SQUASH_SECONDS) * 0.35;
    const shape = (mesh.userData.shape as { x: number; y: number; z: number } | undefined) ?? { x: 1, y: 1, z: 1 };
    mesh.scale.set(shape.x * (1 + flat), shape.y * (1 - flat), shape.z * (1 + flat));
    if (held) {
      mesh.quaternion.copy(held);
      return;
    }
    // Rolling: spin with horizontal speed.
    mesh.rotation.x += thing.vz * dt * 3;
    mesh.rotation.z -= thing.vx * dt * 3;
  };
  const cameraTurn = new Quaternion();
  const parentTurn = new Quaternion();
  const squash = new Map<string, number>();
  for (const mesh of meshes.values()) parent.add(mesh);
  let heldId: string | null = null;
  let aimedId: string | null = null;
  /** Put down, not thrown: silent until it settles, so a gentle drop never brings anyone running. */
  const settling = new Set<string>();
  const handPosition = new Vector3();

  const release = (view: View, pitchOverride?: number) => {
    const held = things.find((thing) => thing.id === heldId);
    if (!held) return;
    const start = { x: handPosition.x, y: handPosition.y, z: handPosition.z };
    const thrown = throwThrowable(held, start, pitchOverride === undefined ? view : { ...view, pitch: pitchOverride });
    if (pitchOverride !== undefined) {
      thrown.vx *= 0.15;
      thrown.vy = 0;
      thrown.vz *= 0.15;
    }
    things = things.map((thing) => (thing.id === heldId ? thrown : thing));
    heldId = null;
  };

  return {
    get holding() {
      return heldId !== null;
    },
    putDown(at) {
      things = things.map((thing) => (thing.id === heldId ? { ...thing, ...at, vx: 0, vy: 0, vz: 0 } : thing));
      heldId = null;
    },
    get prompt(): LoosePrompt {
      if (heldId) return 'throw';
      return aimedId ? 'pickUp' : null;
    },
    act(view) {
      if (heldId) {
        settling.delete(heldId);
        release(view);
      } else if (aimedId) heldId = aimedId;
    },
    drop(view) {
      if (heldId) {
        settling.add(heldId);
        release(view, DROP_VIEW_PITCH);
      } else if (aimedId) heldId = aimedId;
    },
    update(dt, view, camera) {
      handPosition.copy(HOLD_OFFSET).applyMatrix4(camera.matrixWorld);
      parent.worldToLocal(handPosition);
      const noises: Noise[] = [];
      things = things.map((thing) => {
        if (thing.id === heldId)
          return { ...thing, x: handPosition.x, y: handPosition.y, z: handPosition.z, vx: 0, vy: 0, vz: 0 };
        const next = stepThrowable(room, thing, dt);
        if (thing.vy < -2 && next.vy >= 0) squash.set(thing.id, SQUASH_SECONDS);
        const noise = clatter(thing, next, dt);
        if (settling.has(thing.id)) {
          if (Math.hypot(next.vx, next.vy, next.vz) < 0.05) settling.delete(thing.id);
        } else if (noise) noises.push(noise);
        return next;
      });
      aimedId = heldId ? null : (aimedThrowable(things, view)?.id ?? null);
      glowAimed();
      // Held, it turns with the view, as it would in a hand.
      camera.getWorldQuaternion(cameraTurn);
      parent.getWorldQuaternion(parentTurn);
      const heldTurn = parentTurn.invert().multiply(cameraTurn).multiply(HOLD_TURN);
      for (const thing of things) pose(thing, thing.id === heldId ? heldTurn : null, dt);
      return noises;
    }
  };
}
