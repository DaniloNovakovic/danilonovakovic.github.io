import {
  AdditiveBlending,
  CylinderGeometry,
  DoubleSide,
  Group,
  Mesh,
  MeshBasicMaterial,
  PlaneGeometry,
  SphereGeometry,
  type Object3D
} from 'three';
import {
  BEACON,
  beaconsOf,
  REAL_WORLD_WALL_HEIGHT as H,
  stripLight,
  type AlertLevel,
  type AutoDoor,
  type RealWorldRoom
} from '@/game/core/realWorld';
import { glowTexture } from './buildRoom';
import type { BuiltRoom } from './buildRoom';
import { mesh, noInk } from './labProps';

/**
 * How often a beacon's beam sweeps past, and its pool brightens: well under
 * the 3 Hz photosensitivity limit. Two beams on a lamp turning at half this.
 */
export const BEACON_FLASH_HZ = 1.2;

/** Each level's light: the lamps' colour, and how far the room's light shifts towards it. */
const LOOK = {
  // Calm: a small standby glow over each door (#291), the ship's small lights; it lights nothing.
  calm: { lamp: 0x3f9a80, tint: 0xffffff, mix: 0 },
  // Searching: steady amber, a little warmer than the strips. No beams, no pools: it lights nothing more.
  alert: { lamp: 0xffa640, tint: 0xffa640, mix: 0.3 },
  // Alarm: red, everything shifted well over to it.
  alarm: { lamp: 0xff3b2f, tint: 0xff2a1a, mix: 0.8 }
} as const satisfies Record<AlertLevel, { lamp: number; tint: number; mix: number }>;

/** The beacon's pool on the floor, as bright as it gets; steady at `POOL_STEADY` under reduced motion. */
const POOL_PEAK = 0.55;
const POOL_LOW = 0.3;
const POOL_STEADY = 0.45;
/** The beams: how far each reaches from the lamp, how tall at its far end, how bright at the lamp. */
const BEAM = { length: 1.8, height: 1.1, opacity: 0.4 };
const LAMP_RADIUS = 0.13;
/** The lamps hang either side of the door, this far out from it, so each side of the door sees one. */
const LAMP_OUT = 0.45;

/**
 * How bright the beacon's pool is at `seconds` on alarm: brightest as a beam
 * sweeps past, `BEACON_FLASH_HZ` times a second; steady under reduced motion.
 */
export function beaconPool(seconds: number, reducedMotion: boolean): number {
  if (reducedMotion) return POOL_STEADY;
  const sweep = 0.5 + 0.5 * Math.cos(seconds * BEACON_FLASH_HZ * Math.PI * 2);
  return POOL_LOW + (POOL_PEAK - POOL_LOW) * sweep * sweep;
}

/** A floor's beacons go in its built rooms: each in every part that builds its door (a door between parts, in both). */
export interface AlarmFloor {
  room: RealWorldRoom;
  parts: readonly BuiltRoom[];
}

export interface AlarmLights {
  /** Light the ship for `level`, at `seconds`. */
  show(level: AlertLevel, seconds: number): void;
  dispose(): void;
}

/** Two soft beams back to back, the lamp in the middle: each narrow at the lamp, spreading and fading out. */
const beamTexture = () =>
  glowTexture(
    2 * BEAM.length,
    BEAM.height,
    (dx, dz) => {
      const out = Math.min(1, Math.abs(dx) / BEAM.length);
      const half = (BEAM.height / 2) * (0.15 + 0.85 * out);
      const across = Math.max(0, 1 - Math.abs(dz) / half);
      return (1 - out) ** 1.5 * across * across;
    },
    [255, 255, 255]
  );

interface Beacon {
  root: Group;
  /** Each lamp's pair of beams, turning together. */
  beams: Group[];
  pool: Mesh;
}

type BeaconMaterials = { lamp: MeshBasicMaterial; beam: MeshBasicMaterial; pool: MeshBasicMaterial };

/** A lamp under the ceiling at (`x`, `z`) from the door: a round base, a dome hanging under it, its beams. */
function lampAt(root: Group, x: number, z: number, materials: BeaconMaterials): Group {
  const dome = noInk(mesh(new SphereGeometry(LAMP_RADIUS, 12, 8, 0, Math.PI * 2, 0, Math.PI / 2), materials.lamp));
  dome.rotation.x = Math.PI;
  dome.position.set(x, H - 0.04, z);
  root.add(mesh(new CylinderGeometry(LAMP_RADIUS * 1.2, LAMP_RADIUS * 1.2, 0.04, 12), materials.lamp, x, H - 0.02, z));
  root.add(dome);
  // Two beams back to back from the lamp: turned, they sweep the room round it.
  const beams = new Group();
  beams.position.set(x, H - LAMP_RADIUS - 0.04, z);
  beams.add(noInk(new Mesh(new PlaneGeometry(2 * BEAM.length, BEAM.height), materials.beam)));
  beams.visible = false;
  root.add(beams);
  return beams;
}

/** A beacon at a sliding door: a lamp each side of it, and its pool on the floor. */
function beaconAt({ x, z, alongZ }: AutoDoor, materials: BeaconMaterials): Beacon {
  const root = new Group();
  root.position.set(x, 0, z);
  const beams = [-1, 1].map((side) =>
    lampAt(root, alongZ ? 0 : side * LAMP_OUT, alongZ ? side * LAMP_OUT : 0, materials)
  );
  // Its pool on the floor: the core's beacon shape, so what you see lit is what they see you in.
  const size = BEACON.length + 2 * BEACON.reach;
  const pool = noInk(new Mesh(new PlaneGeometry(size, size), materials.pool));
  pool.rotation.x = -Math.PI / 2;
  pool.position.y = 0.017;
  pool.visible = false;
  root.add(pool);
  return { root, beams, pool };
}

/**
 * The alarm, seen in the ship's light (#268): a beacon over every sliding
 * door, on both floors. Calm, the lamps glow a dim standby green: small
 * lights by the doors that light nothing. Searching (`alert`), they
 * glow a steady amber and the light shifts a little warmer. On alarm, they
 * turn red, two beams sweep round each (`BEACON_FLASH_HZ`, far under 3 Hz),
 * each throws a red pool on the floor, and the strips and the all-over light
 * shift to red. The pools are the core's (`underAlarm`): the doorways are lit
 * for the aliens too. Reduced motion: no beams, steady pools, the same red.
 * Rendered from the ship's alert level; no rules here.
 */
export function createAlarmLights(floors: readonly AlarmFloor[], reducedMotion: boolean): AlarmLights {
  const materials = {
    lamp: new MeshBasicMaterial({ color: LOOK.calm.lamp }),
    beam: new MeshBasicMaterial({
      color: LOOK.alarm.lamp,
      map: beamTexture(),
      transparent: true,
      opacity: BEAM.opacity,
      depthWrite: false,
      side: DoubleSide,
      blending: AdditiveBlending
    }),
    pool: new MeshBasicMaterial({
      color: LOOK.alarm.lamp,
      map: glowTexture(
        BEACON.length + 2 * BEACON.reach,
        BEACON.length + 2 * BEACON.reach,
        (dx, dz) => stripLight(dx, dz, BEACON),
        [255, 255, 255]
      ),
      transparent: true,
      opacity: POOL_STEADY,
      depthWrite: false,
      blending: AdditiveBlending
    })
  };
  const beacons: Beacon[] = [];
  const added: Object3D[] = [];
  for (const { room, parts } of floors) {
    for (const at of beaconsOf(room)) {
      for (const part of parts) {
        const door = part.autoDoors.find(({ door }) => door.x === at.x && door.z === at.z)?.door;
        if (!door) continue;
        const beacon = beaconAt(door, materials);
        part.root.add(beacon.root);
        added.push(beacon.root);
        beacons.push(beacon);
      }
    }
  }
  const rooms = floors.flatMap(({ parts }) => parts);
  let shown: AlertLevel | null = null;
  /** The lamps' colour, the rooms' light, the beams and the pools, for a new level. */
  const relight = (level: AlertLevel) => {
    const look = LOOK[level];
    const alarm = level === 'alarm';
    materials.lamp.color.set(look.lamp);
    for (const room of rooms) room.tintLight(look.tint, look.mix);
    for (const { beams, pool } of beacons) {
      for (const each of beams) each.visible = alarm && !reducedMotion;
      pool.visible = alarm;
    }
  };

  return {
    show(level, seconds) {
      if (level !== shown) relight((shown = level));
      if (level !== 'alarm') return;
      materials.pool.opacity = beaconPool(seconds, reducedMotion);
      if (reducedMotion) return;
      // Half a turn per flash: two beams back to back.
      const turn = seconds * BEACON_FLASH_HZ * Math.PI;
      for (const { beams } of beacons) for (const each of beams) each.rotation.y = turn;
    },
    dispose() {
      for (const root of added) root.removeFromParent();
      for (const { root } of beacons)
        root.traverse((object) => {
          if (object instanceof Mesh) object.geometry.dispose();
        });
      materials.beam.map?.dispose();
      materials.pool.map?.dispose();
      for (const material of Object.values(materials)) material.dispose();
    }
  };
}
