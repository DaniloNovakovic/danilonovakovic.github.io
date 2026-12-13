import type { ReactNode } from 'react';
import {
  FLIGHT_HOME,
  flyProjectiles,
  volley,
  WEAPONS,
  type Arsenal,
  type DanilosShot,
  type Projectile,
  type WeaponName
} from '@/game/core/realWorld/flight';
import { WEAPON_LABEL } from './flightWeapons';

/**
 * Danilo's weapons side by side (#278), drawn flat from the core's own
 * numbers: each weapon at each level, its trigger held for `seconds` from
 * the ship at the bottom of the field, every shot where it is by then, in
 * each shot's own shape (so they read apart without colour, as in the
 * game). Each card says what the level does: shots a volley, volleys a
 * second, damage, and damage a second. Dev only: rendered by its Storybook
 * story, never by the game.
 */

const PEN = '#f1ead8';
const CARD = '#000';
const SCALE = 14;
const DT = 1 / 60;
/** How much of the field the cards show: across, and up from Danilo's end. */
const VIEW = { width: 16, depth: 14 };
const SHIP = { x: 0, y: 1.5 };
const NOSE = 0.6;

/** Each of Danilo's shots, in its shape, along the way it flies: a pen stroke, a curved swipe, a teardrop, a double rule. */
const SHAPES: Record<DanilosShot, (p: Projectile) => ReactNode> = {
  stroke: () => <line x1={0} y1={-6} x2={0} y2={6} stroke={PEN} strokeWidth={2.5} strokeLinecap="round" />,
  swipe: () => <path d="M -5 2 Q 0 -5 5 2" fill="none" stroke={PEN} strokeWidth={2.5} strokeLinecap="round" />,
  drip: () => (
    <>
      <circle r={1.6} fill={PEN} />
      <path d="M -1.5 0.5 L 0 4.5 L 1.5 0.5 Z" fill={PEN} />
    </>
  ),
  beam: (p) => {
    const wide = 1 + Math.min(2, (p.damage ?? 0) / FLIGHT_HOME.weapons.lance.levels[0].damage - 1);
    return (
      <>
        <line x1={-wide} y1={-12} x2={-wide} y2={12} stroke={PEN} strokeWidth={1} />
        <line x1={wide} y1={-12} x2={wide} y2={12} stroke={PEN} strokeWidth={1} />
      </>
    );
  }
};

/** The trigger held `seconds` with `weapon` at `level`: everything it fired, flown to where it is. */
function held(weapon: WeaponName, level: number, seconds: number, muzzles: readonly number[], pace: number) {
  const plan = FLIGHT_HOME;
  let arsenal: Arsenal = {
    held: weapon,
    levels: { stun: 1, mop: 0, drip: 0, lance: 0, [weapon]: level },
    volleys: 0,
    steady: 0,
    knockOuts: 0,
    dealt: 0,
    drops: []
  };
  const each = plan.weapons[weapon].levels[level - 1];
  let shots: Projectile[] = [];
  let reload = 0;
  for (let t = 0; t < seconds; t += DT) {
    shots = flyProjectiles(plan, shots, SHIP, DT);
    reload -= DT;
    if (reload <= 1e-9) {
      shots.push(...volley(plan, arsenal, { x: SHIP.x, y: SHIP.y + NOSE }, muzzles));
      arsenal = { ...arsenal, volleys: arsenal.volleys + 1 };
      reload = Math.max(reload, 0) + plan.blaster.every * each.pace * pace;
    }
    arsenal = { ...arsenal, steady: arsenal.steady + DT };
  }
  return shots;
}

function Card({ weapon, level, seconds, wide, coffee }: { weapon: WeaponName; level: number } & GalleryProps) {
  const plan = FLIGHT_HOME;
  const each = plan.weapons[weapon].levels[level - 1];
  const muzzles = wide ? [-plan.powerUps.wide.spread, 0, plan.powerUps.wide.spread] : [0];
  const pace = coffee ? plan.powerUps.coffee.pace : 1;
  const shots = held(weapon, level, seconds, muzzles, pace);
  const perSecond = 1 / (plan.blaster.every * each.pace * pace);
  const ramp = plan.weapons[weapon].ramp;
  const sx = (x: number) => (x + VIEW.width / 2) * SCALE;
  const sy = (y: number) => (VIEW.depth - y) * SCALE;
  return (
    <figure className="m-0 flex flex-col gap-1" style={{ color: PEN }}>
      <figcaption className="text-sm font-bold">
        {WEAPON_LABEL[weapon]} · level {level}
      </figcaption>
      <svg
        width={VIEW.width * SCALE}
        height={VIEW.depth * SCALE}
        style={{ background: CARD, border: `2px solid ${PEN}` }}
      >
        <title>{`${WEAPON_LABEL[weapon]} at level ${level}, held ${seconds} s`}</title>
        <polygon
          points={`${sx(SHIP.x)},${sy(SHIP.y + 0.6)} ${sx(SHIP.x - 0.5)},${sy(SHIP.y - 0.4)} ${sx(SHIP.x + 0.5)},${sy(SHIP.y - 0.4)}`}
          fill={PEN}
        />
        {shots.map((p, i) => (
          <g key={i} transform={`translate(${sx(p.x)} ${sy(p.y)}) rotate(${(Math.atan2(p.vx, p.vy) * 180) / Math.PI})`}>
            {SHAPES[p.kind as DanilosShot](p)}
          </g>
        ))}
      </svg>
      <div className="text-xs">
        {each.shots.length * muzzles.length} a volley · {perSecond.toFixed(1)} a second · damage {each.damage}
        {ramp ? ` (to ×${1 + ramp.most} held)` : ''} · {(each.damage * each.shots.length * perSecond).toFixed(1)}/s all
        landing
      </div>
    </figure>
  );
}

export interface GalleryProps {
  /** How long the trigger's been held. */
  seconds: number;
  /** The wide stun power-up on: three volleys abreast. */
  wide?: boolean;
  /** The coffee power-up on: faster. */
  coffee?: boolean;
  /** Only these weapons (all, if unset). */
  only?: readonly WeaponName[];
}

export function WeaponGallery({ seconds, wide = false, coffee = false, only }: GalleryProps) {
  const weapons = only ?? WEAPONS;
  return (
    <div className="flex flex-col gap-6 p-4" style={{ background: '#111' }}>
      {weapons.map((weapon) => (
        <div key={weapon} className="flex flex-wrap gap-4">
          {[1, 2, 3].map((level) => (
            <Card key={level} weapon={weapon} level={level} seconds={seconds} wide={wide} coffee={coffee} />
          ))}
        </div>
      ))}
    </div>
  );
}
