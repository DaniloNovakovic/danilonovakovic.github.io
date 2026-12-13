import { Group } from 'three';
import {
  bossSeenAt,
  launchAt,
  mostOf,
  type BossName,
  type Flight,
  type FlightPlan
} from '@/game/core/realWorld/flight';
import { IMPACT_STYLE } from './flightImpacts';
import { carrierHull, lostTo, saucerLightOn, saucerLightOut, stationCore, sweepDrone } from './flightMeshes';
import type { Toon } from '../toon';

/** How high the big ships fly over the field, and their drones. */
export const BOSS_HEIGHT = 0.9;
const LAUNCH_HEIGHT = 0.5;
/** A knocked-out big ship sinks and tilts away over its sputter. */
const SPUTTER = { sink: 0.8, tilt: 0.25, wobble: 0.15 };
const ROTOR_SPIN = 30;

export interface FlightBosses {
  /** Everything: add it to the playfield. */
  root: Group;
  /** Draw the wave's big ship and its drones as `flight` has them; `white`, how white a hit has left it (#277). */
  show(flight: Flight, clock: number, white: number): void;
}

/**
 * The big ships (#280): the carrier, its drones diving out of the hangar,
 * and the relay station's core. Armour plates come off and rim lights go
 * dark hit by hit, so how worn one is reads on the ship itself; it flashes
 * white as it's hit, and knocked out, it sinks and tilts away. Their rules
 * are the core's `boss.ts`.
 */
export function createFlightBosses(plan: FlightPlan, toon: Toon, reducedMotion: boolean): FlightBosses {
  const root = new Group();
  const ships: Record<BossName, ReturnType<typeof carrierHull>> = {
    carrier: carrierHull(toon, plan.bosses.carrier.radius),
    core: stationCore(toon, plan.bosses.core.radius)
  };
  const drones = Array.from({ length: mostOf(plan).launches }, () => sweepDrone(toon));
  root.add(ships.carrier.root, ships.core.root, ...drones.map(({ root: drone }) => drone));
  const lightOn = saucerLightOn();
  const lightOut = saucerLightOut();

  /** The big ship worn as far as its hits, flashing `white`; knocked out, sinking and tilting away. */
  const showShip = (flight: Flight, boss: NonNullable<Flight['boss']>, clock: number, white: number) => {
    const rules = plan.bosses[boss.name];
    const { root: ship, body, lights, plates, flash } = ships[boss.name];
    lights.forEach((light, k) => {
      light.material = lostTo(k, lights.length, boss.hits, rules.toughness) ? lightOut : lightOn;
    });
    plates.forEach((plate, k) => (plate.visible = !lostTo(k, plates.length, boss.hits, rules.toughness)));
    flash.visible = white > 0;
    flash.material.opacity = white * IMPACT_STYLE.flash.opacity;
    const since = boss.out ? flight.t - boss.out.t : 0;
    const at = bossSeenAt(plan, flight);
    ship.visible = !!at && since < rules.sputter;
    if (at) ship.position.set(at.x, BOSS_HEIGHT - SPUTTER.sink * since * since, -at.y);
    const wobble = reducedMotion || !boss.out ? 0 : Math.sin(since * 20) * SPUTTER.wobble;
    body.rotation.set(
      boss.out ? SPUTTER.tilt * since : 0,
      boss.name === 'core' && !reducedMotion ? clock * 0.4 : 0,
      wobble
    );
  };

  return {
    root,
    show(flight, clock, white) {
      const { boss } = flight;
      for (const [name, ship] of Object.entries(ships)) ship.root.visible = boss?.name === name;
      drones.forEach(({ root: drone }) => (drone.visible = false));
      if (!boss) return;
      showShip(flight, boss, clock, white);
      const rules = plan.bosses[boss.name];
      boss.launched.forEach((launch, i) => {
        const view = drones[i];
        const where = view && launchAt(plan, rules, launch, flight.t);
        if (!view || !where) return;
        view.root.visible = true;
        view.root.position.set(where.x, LAUNCH_HEIGHT, -where.y);
        if (!reducedMotion) for (const rotor of view.rotors) rotor.rotation.y = clock * ROTOR_SPIN;
      });
    }
  };
}
