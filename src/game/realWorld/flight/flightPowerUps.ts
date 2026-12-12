import { Box3, Group, Vector3, type Object3D } from 'three';
import {
  buddySeenAt,
  POWER_UP_KINDS,
  powerUpSeenAt,
  type Flight,
  type FlightPlan,
  type PowerUpKind
} from '@/game/core/realWorld/flight';
import type { PropKit } from '../labProps';
import { droneBody } from '../storeProps';
import { HUD_INK } from './flightLook';
import { coffeeCup, dropHalo, hullPatch, POWER_UP_COLOURS, wideStun } from './flightMeshes';

/** Drops float a little over the field; the buddy flies as low as the ship. */
const DROP_HEIGHT = 0.5;
const BUDDY_HEIGHT = 0.3;
/** Drops turn slowly and bob (both still under reduced motion: nothing flashes or shimmers). */
const DROP_SPIN = 1.6;
const DROP_BOB = 0.08;
/** A drop's shape fills this share of its halo. */
const FILL = 0.85;
/** The freight lift's drone was the second: its seed in `droneBody`. */
const SECOND_DRONE = 2;

const LABEL: Record<PowerUpKind, string> = {
  coffee: 'Coffee',
  buddy: 'Drone buddy',
  wide: 'Wide stun',
  patch: 'Hull patch'
};
const css = (colour: number) => `#${colour.toString(16).padStart(6, '0')}`;

export interface FlightPowerUps {
  /** Everything in the field: add it to the playfield. */
  root: Group;
  /** Draw the drops, the buddy and the chips for what's on, as `flight` has them. */
  show(flight: Flight, clock: number): void;
  dispose(): void;
}

/** One of each power-up, for a drop to show the one it is, over a halo as wide as a drop is. */
function dropSlot(kit: PropKit, plan: FlightPlan) {
  const root = new Group();
  const { radius } = plan.powerUps;
  const shapes: Record<PowerUpKind, Object3D> = {
    coffee: fitTo(coffeeCup(kit.toon), radius * FILL),
    buddy: tuckedDrone(kit, radius * FILL),
    wide: fitTo(wideStun(kit.toon), radius * FILL),
    patch: fitTo(hullPatch(kit.toon), radius * FILL)
  };
  for (const kind of POWER_UP_KINDS) root.add(shapes[kind]);
  const halo = dropHalo(plan.powerUps.radius, POWER_UP_COLOURS.coffee);
  root.add(halo);
  return { root, shapes, halo };
}

/** `object` scaled to `radius` out from its middle, across the field (whichever way it's widest). */
function fitTo<T extends Object3D>(object: T, radius: number): T {
  const size = new Box3().setFromObject(object).getSize(new Vector3());
  object.scale.multiplyScalar((2 * radius) / Math.max(size.x, size.z));
  return object;
}

/** The second drone, woken and sized to `radius` (its legs included). */
function tuckedDrone(kit: PropKit, radius: number) {
  const drone = droneBody(kit, SECOND_DRONE);
  drone.wake();
  return Object.assign(fitTo(drone.root, radius), { drone });
}

/** The chips down the top-left of the view, clear of the ship's band: each power-up on, its name, and a bar of how long it has left. */
function chips(overlay: HTMLElement) {
  const row = document.createElement('div');
  row.className =
    'pointer-events-none absolute left-3 top-10 flex flex-col items-start gap-3 font-(family-name:--font-ui) text-sm font-bold';
  row.style.color = HUD_INK.text;
  const each = {} as Record<PowerUpKind, { chip: HTMLElement; fill: HTMLElement }>;
  for (const kind of POWER_UP_KINDS) {
    const chip = document.createElement('div');
    chip.className = `flex flex-col items-center px-2 py-1 ${HUD_INK.box}`;
    chip.style.display = 'none';
    chip.append(LABEL[kind]);
    const bar = document.createElement('div');
    bar.className = 'mt-1 h-1.5 w-14 overflow-hidden border border-current';
    const fill = document.createElement('div');
    fill.className = 'h-full origin-left';
    fill.style.background = css(POWER_UP_COLOURS[kind]);
    bar.append(fill);
    chip.append(bar);
    row.append(chip);
    each[kind] = { chip, fill };
  }
  overlay.append(row);
  return { row, each };
}

/**
 * The power-ups (#242), drawn: each drop drifting down as its own shape (a
 * mug, the second drone, three shots abreast, a riveted plate), over a
 * halo as wide as it really is; the drone buddy circling Danilo; and a chip
 * for each one he has on. Their rules are the core's `powerUps.ts`.
 */
export function createFlightPowerUps(kit: PropKit, plan: FlightPlan, overlay: HTMLElement): FlightPowerUps {
  const root = new Group();
  const slots = Array.from({ length: plan.most.drops }, () => dropSlot(kit, plan));
  for (const slot of slots) root.add(slot.root);
  const buddy = tuckedDrone(kit, plan.powerUps.buddy.radius);
  // Facing up the field, with Danilo.
  buddy.rotation.y = Math.PI;
  root.add(buddy);
  const hud = chips(overlay);

  return {
    root,
    show(flight, clock) {
      slots.forEach((slot, i) => {
        const drop = flight.powerUps.drops[i];
        slot.root.visible = !!drop;
        if (!drop) return;
        const at = powerUpSeenAt(plan, drop);
        const bob = kit.reducedMotion ? 0 : Math.sin(clock * 3 + i) * DROP_BOB;
        slot.root.position.set(at.x, DROP_HEIGHT + bob, -at.y);
        for (const kind of POWER_UP_KINDS) {
          const shape = slot.shapes[kind];
          shape.visible = kind === drop.kind;
          shape.rotation.y = kit.reducedMotion ? 0 : clock * DROP_SPIN + i;
        }
        // The halo lies flat on the field under it, never bobbing.
        slot.halo.position.y = -DROP_HEIGHT - bob + 0.02;
        slot.halo.material.color.setHex(POWER_UP_COLOURS[drop.kind]);
      });
      const at = buddySeenAt(plan, flight);
      buddy.visible = !!at;
      if (at) buddy.position.set(at.x, BUDDY_HEIGHT, -at.y);
      buddy.drone.pose(clock, !!at);
      for (const kind of POWER_UP_KINDS) {
        const left = flight.powerUps.left[kind];
        const { chip, fill } = hud.each[kind];
        chip.style.display = left > 0 ? 'flex' : 'none';
        // The patch can stack: the bar shows the one being fitted.
        fill.style.transform = `scaleX(${Math.min(1, left / plan.powerUps[kind].seconds)})`;
      }
    },
    dispose() {
      hud.row.remove();
    }
  };
}
