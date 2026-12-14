import { Group, type Object3D } from 'three';
import {
  owned,
  powerUpSeenAt,
  WEAPONS,
  type Flight,
  type FlightPlan,
  type WeaponName
} from '@/game/core/realWorld/flight';
import { HUD_INK } from './flightLook';
import { coffeeDrip, lanceBeam, mopSwipe, shotMesh, weaponFrame } from './flightMeshes';

/** Each weapon's name on its chip, and its slot's key. */
export const WEAPON_LABEL: Record<WeaponName, string> = {
  stun: 'Stun blaster',
  mop: 'Mop sweep',
  drip: 'Coffee drip',
  lance: 'Searchlight lance'
};
/** Each weapon's own shot, drawn inside a drop's frame, sized to fit it. */
const GLYPH: Record<WeaponName, { mesh: () => Object3D; scale: number }> = {
  stun: { mesh: shotMesh, scale: 0.55 },
  mop: { mesh: mopSwipe, scale: 0.9 },
  drip: { mesh: coffeeDrip, scale: 1.5 },
  lance: { mesh: lanceBeam, scale: 0.3 }
};
/** Drops float a little over the field and turn slowly (still under reduced motion). */
const DROP_HEIGHT = 0.5;
const DROP_SPIN = 1.2;

export interface FlightWeapons {
  /** The weapon drops: add it to the playfield. */
  root: Group;
  /** Draw the drops and the weapon chips, as `flight` has them. */
  show(flight: Flight, clock: number): void;
  dispose(): void;
}

/** One drop: a square frame (a power-up's is round) round each weapon's shot, the one it is shown. */
function dropSlot(plan: FlightPlan) {
  const root = new Group();
  root.add(weaponFrame(plan.powerUps.radius));
  const glyphs = {} as Record<WeaponName, Object3D>;
  for (const weapon of WEAPONS) {
    const glyph = new Group().add(GLYPH[weapon].mesh());
    glyph.scale.setScalar(GLYPH[weapon].scale);
    root.add(glyph);
    glyphs[weapon] = glyph;
  }
  return { root, glyphs };
}

/**
 * The weapon chips (#278), down the bottom-left: one for each weapon he has,
 * its key, its name and its level as pips (filled, of three); the one in his
 * hands boxed in solid ink. Tapping one picks it (on touch, the only way).
 */
function chips(overlay: HTMLElement, pick: (weapon: WeaponName) => void) {
  const row = document.createElement('div');
  row.className =
    'absolute bottom-3 left-3 flex flex-col items-start gap-2 font-(family-name:--font-ui) text-sm font-bold';
  row.style.color = HUD_INK.text;
  row.style.transition = 'opacity 1.2s';
  const each = {} as Record<WeaponName, { chip: HTMLButtonElement; pips: HTMLElement }>;
  WEAPONS.forEach((weapon, i) => {
    const chip = document.createElement('button');
    chip.type = 'button';
    chip.tabIndex = -1;
    chip.className = `pointer-events-auto flex items-center gap-2 px-2 py-1 ${HUD_INK.box}`;
    chip.style.display = 'none';
    const key = document.createElement('span');
    key.className = 'opacity-70';
    key.textContent = String(i + 1);
    const pips = document.createElement('span');
    pips.className = 'flex gap-1';
    for (let k = 0; k < 3; k++) {
      const pip = document.createElement('span');
      pip.className = 'inline-block h-2.5 w-2.5 border-2 border-current';
      pips.append(pip);
    }
    chip.append(key, WEAPON_LABEL[weapon], pips);
    // A tap on a chip isn't a drag or a press of the fire button on the field under it.
    chip.addEventListener('pointerdown', (event) => event.stopPropagation());
    chip.addEventListener('click', () => pick(weapon));
    row.append(chip);
    each[weapon] = { chip, pips };
  });
  overlay.append(row);
  return { row, each };
}

/**
 * Danilo's weapons (#278), drawn: each drop drifting down as the weapon's own
 * shot in a square frame, and a chip for each weapon he has. Their rules are
 * the core's `weapons.ts`; their shots are drawn with everything else that
 * flies (`flightProjectiles.ts`).
 */
export function createFlightWeapons(
  plan: FlightPlan,
  overlay: HTMLElement,
  reducedMotion: boolean,
  pick: (weapon: WeaponName) => void
): FlightWeapons {
  const root = new Group();
  const slots = Array.from({ length: plan.most.drops }, () => dropSlot(plan));
  for (const slot of slots) root.add(slot.root);
  const hud = chips(overlay, pick);
  let shown = '';

  return {
    root,
    show(flight, clock) {
      const { arsenal } = flight;
      // Past the last wave (#244), nothing to switch to: the chips fade out of Earth's way.
      hud.row.style.opacity = flight.phase === 'cleared' ? '0' : '';
      slots.forEach((slot, i) => {
        const drop = arsenal.drops[i];
        slot.root.visible = !!drop;
        if (!drop) return;
        const at = powerUpSeenAt(plan, drop);
        slot.root.position.set(at.x, DROP_HEIGHT, -at.y);
        slot.root.rotation.y = reducedMotion ? 0 : clock * DROP_SPIN + i;
        for (const weapon of WEAPONS) slot.glyphs[weapon].visible = weapon === drop.weapon;
      });
      const has = owned(arsenal);
      const now = `${arsenal.held}:${WEAPONS.map((w) => arsenal.levels[w]).join()}`;
      if (now === shown) return;
      shown = now;
      for (const weapon of WEAPONS) {
        const { chip, pips } = hud.each[weapon];
        const level = arsenal.levels[weapon];
        const most = plan.weapons[weapon].levels.length;
        chip.style.display = has.includes(weapon) ? 'flex' : 'none';
        // Filled pips for the level, open ones for the rest, as many as it has.
        [...pips.children].forEach((pip, k) => {
          (pip as HTMLElement).style.display = k < most ? '' : 'none';
          (pip as HTMLElement).style.background = k < level ? 'currentColor' : 'transparent';
        });
        const held = weapon === arsenal.held;
        chip.style.background = held ? HUD_INK.text : '';
        chip.style.color = held ? '#000' : '';
        chip.setAttribute('aria-pressed', String(held));
        chip.setAttribute('aria-label', `${WEAPON_LABEL[weapon]}, level ${level} of ${most}`);
      }
    },
    dispose() {
      hud.row.remove();
    }
  };
}
