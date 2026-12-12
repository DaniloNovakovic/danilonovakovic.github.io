import { Group, Vector3, type Camera } from 'three';
import { bubbleSeenAt, type Flight, type FlightPlan } from '@/game/core/realWorld/flight';
import type { PropKit } from '../labProps';
import { NIGHT_LAB } from '../toon';
import { escapeBubble } from './flightMeshes';

/**
 * How an escape bubble moves (#277), named to restyle: it floats up off the
 * field as it drifts, bobs, and its pilot tumbles slowly inside, flailing;
 * as it's let go, a "!" over it for a moment. Under reduced motion it
 * neither bobs nor tumbles (the "!" still shows: it doesn't blink).
 */
const BUBBLE_MOTION = {
  /** Let go this high over the field, rising this many metres a second. */
  height: 0.8,
  rise: 0.35,
  bob: { metres: 0.1, rate: 2.2 },
  /** The pilot turns over this many radians a second, rocking `rock` either side. */
  tumble: 0.6,
  rock: 0.5,
  /** The "!" shows this long after it's let go, this far over the ball, on screen. */
  shout: { seconds: 1, lift: 0.55 }
} as const;

export interface FlightBubbles {
  root: Group;
  /** Draw the bubbles as `flight` has them; their rims turned to face `camera`. */
  show(flight: Flight, clock: number, camera: Camera): void;
  /** Put each "!" over its bubble, on screen. Call after the camera has moved. */
  project(camera: Camera, width: number, height: number): void;
  dispose(): void;
}

/**
 * The knocked-out pilots drifting off (#240, #277), drawn so they read as
 * pilots, not ships: small balls of glass, each pilot big inside, flailing
 * and tumbling, floating up and away from the fight on its own lazy path
 * (the core's `bubbleSeenAt`), a "!" as it pops out.
 */
export function createFlightBubbles(kit: PropKit, plan: FlightPlan, overlay: HTMLElement): FlightBubbles {
  const root = new Group();
  const views = Array.from({ length: plan.most.bubbles }, () => {
    const bubble = escapeBubble(kit, plan.bubble.radius);
    root.add(bubble.root);
    const shout = document.createElement('div');
    shout.setAttribute('aria-hidden', 'true');
    shout.className =
      'pointer-events-none absolute -translate-x-1/2 -translate-y-full font-(family-name:--font-ui) text-2xl font-bold leading-none [text-shadow:0_0_3px_#000,0_1px_2px_#000]';
    shout.style.color = `#${NIGHT_LAB.paper.toString(16)}`;
    shout.style.display = 'none';
    shout.textContent = '!';
    overlay.append(shout);
    return { ...bubble, shout, shouting: false };
  });
  const head = new Vector3();

  return {
    root,
    show(flight, clock, camera) {
      views.forEach((view, i) => {
        const bubble = flight.bubbles[i];
        view.root.visible = !!bubble;
        view.shouting = false;
        if (!bubble) return;
        const since = flight.t - bubble.t;
        const at = bubbleSeenAt(plan, flight, bubble);
        const bob = kit.reducedMotion
          ? 0
          : Math.sin(clock * BUBBLE_MOTION.bob.rate * Math.PI + i) * BUBBLE_MOTION.bob.metres;
        view.root.position.set(at.x, BUBBLE_MOTION.height + BUBBLE_MOTION.rise * since + bob, -at.y);
        view.face.quaternion.copy(camera.quaternion);
        view.shouting = since < BUBBLE_MOTION.shout.seconds;
        if (kit.reducedMotion) {
          view.pivot.rotation.set(0, 0, 0);
          view.pilot.pose(0, 0, 0, 'panic');
          return;
        }
        view.pivot.rotation.set(since * BUBBLE_MOTION.tumble + i, 0, Math.sin(since * 1.3 + i) * BUBBLE_MOTION.rock);
        view.pilot.pose(0, 1, clock, 'panic');
      });
    },
    project(camera, width, height) {
      for (const view of views) {
        view.shout.style.display = view.shouting ? 'block' : 'none';
        if (!view.shouting) continue;
        head.copy(view.root.position);
        head.y += plan.bubble.radius + BUBBLE_MOTION.shout.lift;
        head.project(camera);
        view.shout.style.left = `${((head.x + 1) / 2) * width}px`;
        view.shout.style.top = `${((1 - head.y) / 2) * height}px`;
      }
    },
    dispose() {
      for (const view of views) view.shout.remove();
    }
  };
}
