import {
  BoxGeometry,
  CylinderGeometry,
  Mesh,
  MeshBasicMaterial,
  SphereGeometry,
  Vector3,
  type Camera,
  type Group
} from 'three';
import { BLASTER, heatPips, type Charge } from '@/game/core/realWorld';
import { blaster } from './deckProps';
import type { PropKit } from './labProps';
import { NIGHT_LAB } from './toon';

/** A pip unlit, and lit: red, the gun's heat. */
const PIP_COLD = 0x2a2f45;
const PIP_HOT = NIGHT_LAB.alert;
/** Overheated, the pips blink to this and back (not under reduced motion). */
const PIP_BLINK = 0xffc2b8;
/** How long a shot's flash and bolt last. */
const FLASH_SECONDS = 0.07;
const BOLT_SECONDS = 0.14;
/** A miss's bolt goes this far into the dark. */
const MISS_REACH = BLASTER.range;
/** The gun's kick back in the hand, and the view's kick up (radians); both settle at this rate. */
const RECOIL = 0.06;
const KICK = 0.03;
const SETTLE = 14;
/** The barrel's tip on the gun model (its own coordinates: the muzzle is +x). */
const MUZZLE = { x: 0.8, y: 0.02, z: 0 } as const;

export interface HeldBlaster {
  /** Show it in hand (or not). */
  setShown(shown: boolean): void;
  /** A shot: the flash, a bolt to `reach` metres down the crosshair (null: a miss, into the dark), the kick. */
  fire(reach: number | null): void;
  /** Each frame: the pips as the charge has them, the flash and the kick settling. */
  show(charge: Charge, dt: number, seconds: number): void;
  /** How far the view is kicked up now, in radians: 0 under reduced motion. */
  readonly kick: number;
  dispose(): void;
}

/**
 * The blaster in hand, first person (#185): low on the right, muzzle forward,
 * four heat pips along its top glowing red as it heats. A shot flashes at the
 * muzzle and throws a bolt to where the crosshair is; the gun kicks back and
 * the view up a touch, neither under reduced motion.
 */
export function createHeldBlaster(kit: PropKit, camera: Camera): HeldBlaster {
  const gun: Group = blaster(kit);
  gun.position.set(0.3, -0.28, -0.62);
  gun.rotation.set(0.04, Math.PI / 2 + 0.08, 0);
  gun.scale.setScalar(0.65);
  gun.visible = false;
  camera.add(gun);
  const rest = gun.position.z;

  const pipGeometry = new BoxGeometry(0.045, 0.022, 0.07);
  const pips = Array.from({ length: BLASTER.pips }, (_, i) => {
    const material = new MeshBasicMaterial({ color: PIP_COLD });
    const pip = new Mesh(pipGeometry, material);
    pip.position.set(-0.16 + i * 0.075, 0.108, 0);
    gun.add(pip);
    return material;
  });

  const flashMaterial = new MeshBasicMaterial({ color: NIGHT_LAB.fluid });
  const flash = new Mesh(new SphereGeometry(0.09, 8, 6), flashMaterial);
  flash.position.set(MUZZLE.x, MUZZLE.y, MUZZLE.z);
  flash.userData.noInk = true;
  flash.visible = false;
  gun.add(flash);

  // The bolt: a thin beam one metre long down its own -z, stretched from the muzzle to the target.
  const boltGeometry = new CylinderGeometry(0.012, 0.012, 1, 5).rotateX(Math.PI / 2).translate(0, 0, -0.5);
  const boltMaterial = new MeshBasicMaterial({ color: NIGHT_LAB.fluid, transparent: true, depthWrite: false });
  const bolt = new Mesh(boltGeometry, boltMaterial);
  bolt.userData.noInk = true;
  bolt.visible = false;
  camera.add(bolt);
  gun.updateMatrix();
  const muzzle = new Vector3(MUZZLE.x, MUZZLE.y, MUZZLE.z).applyMatrix4(gun.matrix);
  const towards = new Vector3();
  const forward = new Vector3(0, 0, -1);

  let flashLeft = 0;
  let boltLeft = 0;
  let recoil = 0;
  let kick = 0;
  /** What the pips last showed: lit count, and whether blinking bright. */
  let shownPips = -1;
  let shownBlink = false;

  return {
    setShown(shown) {
      gun.visible = shown;
    },
    fire(reach) {
      flashLeft = FLASH_SECONDS;
      boltLeft = BOLT_SECONDS;
      // From the muzzle to the point under the crosshair.
      towards.set(-muzzle.x, -muzzle.y, -(reach ?? MISS_REACH) - muzzle.z);
      const length = towards.length();
      bolt.position.copy(muzzle);
      bolt.quaternion.setFromUnitVectors(forward, towards.normalize());
      bolt.scale.set(1, 1, length);
      if (kit.reducedMotion) return;
      recoil = RECOIL;
      kick = KICK;
    },
    show(charge, dt, seconds) {
      const lit = heatPips(charge);
      const blink = charge.overheated && !kit.reducedMotion && Math.sin(seconds * 18) > 0;
      if (lit !== shownPips || blink !== shownBlink) {
        shownPips = lit;
        shownBlink = blink;
        pips.forEach((pip, i) => pip.color.setHex(i < lit ? (blink ? PIP_BLINK : PIP_HOT) : PIP_COLD));
      }
      flashLeft = Math.max(0, flashLeft - dt);
      boltLeft = Math.max(0, boltLeft - dt);
      flash.visible = flashLeft > 0;
      bolt.visible = boltLeft > 0;
      boltMaterial.opacity = boltLeft / BOLT_SECONDS;
      const settle = Math.exp(-SETTLE * dt);
      recoil *= settle;
      kick *= settle;
      gun.position.z = rest + recoil;
    },
    get kick() {
      return kick;
    },
    dispose() {
      pipGeometry.dispose();
      for (const pip of pips) pip.dispose();
      flash.geometry.dispose();
      flashMaterial.dispose();
      boltGeometry.dispose();
      boltMaterial.dispose();
    }
  };
}
