import {
  LIFT_RIDE_SECONDS,
  liftShownOpen,
  type Escape,
  type EscapePlan,
  type Floor,
  type Lift,
  type LiftDoors
} from '@/game/core/realWorld';
import type { BuiltRoom } from './buildRoom';
import { createPodThunk } from './escapePods';
import { liftCar } from './liftCar';
import type { RealWorldAudio } from './realWorldAudio';
import type { DroneBody } from './storeProps';

/** The camera's jolt as the car sets off or stops under Danilo: how far it drops, and for how long it settles. */
const JOLT = { drop: 0.06, seconds: 0.45 };
/** The car's rumble on the way, a small shake. */
const RUMBLE = 0.006;
/** The hum on the way: low, quiet, in and out with the ride. */
const HUM = { hz: 52, gain: 0.12 };

/** A drone's model turned the way a yaw faces. */
const turnFor = (yaw: number) => yaw + Math.PI;

export interface LiftRide {
  /** Show the lift's doors (their lamps), the lab's door, and the second drone wherever its errand has it. */
  show(escape: Escape, seconds: number, dt: number): void;
  /** How far the view drops this frame with the car's jolts and rumble, riding: 0 under reduced motion. */
  readonly jolt: number;
  dispose(): void;
}

/**
 * The freight lift and the second drone's errand (#232), drawn from the
 * core's `Escape`: the car on each floor (`liftCar`), the doors on each floor
 * sliding (their lamps red, then green), the lab's door opening for the drone, the drone on the deck or
 * upstairs, back asleep on its dock after. Riding, the car sets off and stops
 * with a jolt and a thunk, and hums on the way; under reduced motion it's a
 * cut, the doors shut and open on the other floor, with the hum. No rules here.
 */
export function createLiftRide(
  deck: BuiltRoom,
  lab: BuiltRoom,
  plan: EscapePlan,
  bodyOf: (dock: number) => DroneBody | undefined,
  audio: Pick<RealWorldAudio, 'context'>,
  reducedMotion: boolean
): LiftRide {
  const thunk = createPodThunk(audio);
  const rooms: Readonly<Record<Floor, BuiltRoom>> = { deck, upper: lab };
  // The car on each floor (#256), the same box on both, in whichever part of the floor it's in.
  const cars = (['deck', 'upper'] as const).map((floor) => {
    const view = liftCar(rooms[floor].kit, plan.lift, floor);
    const { car } = plan.lift[floor];
    rooms[floor].rootAt((car.x0 + car.x1) / 2, (car.z0 + car.z1) / 2).add(view.root);
    return view;
  });
  let doors: LiftDoors = 'shut';
  /** Danilo was in the car on its way, last frame. */
  let wasAboard = false;
  /** The second drone's dock while it's out, to put it back to sleep once it's home. */
  let out: number | null = null;
  let joltT = Infinity;
  let jolt = 0;
  let hum: { stop(): void } | null = null;

  const startHum = () => {
    const context = audio.context();
    if (!context) return;
    try {
      const now = context.currentTime;
      const tone = context.createOscillator();
      tone.type = 'sawtooth';
      tone.frequency.value = HUM.hz;
      const muffle = context.createBiquadFilter();
      muffle.type = 'lowpass';
      muffle.frequency.value = 180;
      const gain = context.createGain();
      gain.gain.setValueAtTime(0.0001, now);
      gain.gain.exponentialRampToValueAtTime(HUM.gain, now + 0.4);
      gain.gain.setValueAtTime(HUM.gain, now + LIFT_RIDE_SECONDS - 0.4);
      gain.gain.exponentialRampToValueAtTime(0.0001, now + LIFT_RIDE_SECONDS);
      tone.connect(muffle).connect(gain).connect(context.destination);
      tone.start(now);
      tone.stop(now + LIFT_RIDE_SECONDS);
      tone.onended = () => [tone, muffle, gain].forEach((node) => node.disconnect());
      hum = {
        stop: () => {
          try {
            tone.stop();
          } catch {
            // Already ended.
          }
        }
      };
    } catch {
      // No sound to be had: the doors and the jolt still show the ride.
    }
  };
  const bump = () => {
    thunk.play();
    joltT = 0;
  };

  const showDrone = (escape: Escape) => {
    const { errand } = escape;
    if (!errand) {
      if (out === null) return;
      const body = bodyOf(out);
      const dock = plan.drones.docks[out];
      // Home: back on its dock, facing out, asleep.
      if (body && dock) {
        deck.rootAt(dock.x, dock.z).add(body.root);
        body.root.position.set(dock.x, 0, dock.z);
        body.root.rotation.y = turnFor(0);
        body.sleep();
      }
      out = null;
      return;
    }
    out = errand.dock;
    const body = bodyOf(errand.dock);
    if (!body) return;
    const { x, z, yaw } = errand.patrol;
    const root = errand.floor === 'deck' ? deck.rootAt(x, z) : lab.root;
    if (body.root.parent !== root) root.add(body.root);
    body.root.position.set(x, 0, z);
    body.root.rotation.y = turnFor(yaw);
  };

  /**
   * The lift's doors on both floors, the car's and the landing's, and the lab's, as the escape has them:
   * shutting as soon as it's off, so they're shut before it leaves (#256).
   */
  const showDoors = (escape: Escape, seconds: number) => {
    for (const floor of ['deck', 'upper'] as const) rooms[floor].liftDoor?.setOpen(liftShownOpen(escape.lift, floor));
    for (const car of cars) {
      car.show(escape.lift);
      car.update(seconds);
    }
    lab.serviceDoor?.setOpen(escape.labDoorOpen);
  };

  /** Riding: off with a jolt, a hum on the way, a jolt as it stops. */
  const sound = (lift: Lift, aboard: boolean) => {
    if (lift.doors !== doors) {
      if (aboard) {
        bump();
        startHum();
      } else if (wasAboard) bump();
    }
    wasAboard = aboard;
    if (lift.doors !== 'moving') hum = null;
    doors = lift.doors;
  };

  /** How far the view drops: a jolt settling, a rumble on the way; nothing under reduced motion. */
  const shake = (aboard: boolean, seconds: number) => {
    if (reducedMotion) return 0;
    const settle = joltT < JOLT.seconds ? JOLT.drop * Math.sin((joltT / JOLT.seconds) * Math.PI) : 0;
    return settle + (aboard ? Math.sin(seconds * 31) * RUMBLE : 0);
  };

  return {
    show(escape, seconds, dt) {
      const { lift } = escape;
      showDoors(escape, seconds);
      showDrone(escape);
      if (escape.errand) bodyOf(escape.errand.dock)?.pose(seconds, escape.errand.patrol.moving);
      const aboard = lift.doors === 'moving' && lift.riders.danilo;
      sound(lift, aboard);
      joltT += dt;
      jolt = shake(aboard, seconds);
    },
    get jolt() {
      return jolt;
    },
    dispose() {
      hum?.stop();
      hum = null;
    }
  };
}
