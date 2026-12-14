import { Group, Mesh, MeshBasicMaterial, RingGeometry, Vector3, DoubleSide } from 'three';
import {
  beamsSeen,
  isDark,
  launchAt,
  mothershipAt,
  scoopSeenAt,
  type Flight,
  type FlightEvent,
  type FlightPlan
} from '@/game/core/realWorld/flight';
import { flyingPod } from '../bridgeProps';
import type { PropKit } from '../labProps';
import { IMPACT_STYLE } from './flightImpacts';
import { crewedSaucer, escapeBubble, FLIGHT_COLOURS, glow, lostTo } from './flightMeshes';
import { INK_TONES } from './flightLook';
import { MOTHERSHIP_STYLE, mothershipBeam, mothershipHull } from './mothershipMeshes';

/** How it moves and what it shows, named to restyle (#243). */
const MOTHERSHIP_MOTION = {
  /** Turning away: it comes round half a turn and climbs off up the field, this far and this high. */
  away: { turn: Math.PI, metres: 14, rise: 5 },
  /** It bobs a little as it hovers (not under reduced motion). */
  bob: { metres: 0.12, rate: 0.7 },
  /** The lit emitters' halos breathe (steady under reduced motion: no flashing). */
  breathe: { rate: 2.4, by: 0.25 },
  /** Its small wave's ships are crewed saucers this size, a little over the field. */
  launch: { scale: 0.65, height: 0.6 },
  /** What it scoops in shrinks into the hangar. */
  scooped: { shrink: 0.7 },
  /** A shot on the hull: a little cream ring where it struck, gone in this long. */
  deflect: { seconds: 0.18, radius: 0.35, most: 8 },
  /** Where its beams end, at Danilo's ship. */
  shipHeight: 0.3
} as const;

const UP = new Vector3(0, 1, 0);

export interface FlightMothership {
  root: Group;
  /** Draw it as `flight` has it; `flashOf`, how white a hit has left each emitter (`emitter:i`). */
  show(flight: Flight, clock: number, flashOf: (key: string) => number): void;
  /** A frame's event, for what the core says only once: a shot on the hull. */
  feel(event: FlightEvent, clock: number): void;
}

/**
 * The mothership (#243), drawn: its hull, crew and hangar; each emitter
 * glowing tractor pink until it's shot dark (its beads going dark a few at
 * a time, a white flash as it's struck); its beams, a thin line while they
 * show where they'll come, then a pink column as wide as what hits, sweeping; its
 * small wave's crewed saucers; what the hangar scoops drawn into it; a
 * cream tick where a shot glances off the hull. Every emitter dark, it comes
 * round and climbs away up the field. Its rules are the core's `mothership.ts`.
 */
export function createFlightMothership(plan: FlightPlan, kit: PropKit): FlightMothership {
  const { reducedMotion } = kit;
  const rules = plan.mothership;
  const M = MOTHERSHIP_MOTION;
  const root = new Group();
  const hull = mothershipHull(kit, plan);
  const beams = rules.emitters.map(() => mothershipBeam(rules.beams.width));
  const launches = Array.from({ length: rules.launch.count * 2 }, () => {
    const saucer = crewedSaucer(kit.toon);
    saucer.root.scale.setScalar(M.launch.scale);
    return saucer;
  });
  const bubbles = Array.from({ length: plan.most.bubbles }, () => escapeBubble(kit, plan.bubble.radius));
  const pods = Array.from({ length: plan.pods.count }, () => flyingPod(kit));
  const ticks = Array.from({ length: M.deflect.most }, () => {
    const tick = new Mesh(
      new RingGeometry(M.deflect.radius * 0.6, M.deflect.radius, 12),
      new MeshBasicMaterial({
        color: INK_TONES.solid,
        transparent: true,
        side: DoubleSide,
        depthWrite: false,
        fog: false
      })
    );
    tick.userData.noInk = true;
    tick.rotation.x = -Math.PI / 2;
    tick.visible = false;
    return { tick, born: -Infinity };
  });
  root.add(
    hull.root,
    ...beams.map(({ root: beam }) => beam),
    ...launches.map(({ root: saucer }) => saucer),
    ...bubbles.map(({ root: bubble }) => bubble),
    ...pods,
    ...ticks.map(({ tick }) => tick)
  );
  const lensDark = glow(INK_TONES.bare);
  const lensLit = glow(MOTHERSHIP_STYLE.pink);
  const beadOn = glow(FLIGHT_COLOURS.saucerLight);
  const beadOut = glow(FLIGHT_COLOURS.saucerLightOut);
  let nextTick = 0;
  const from = new Vector3();
  const to = new Vector3();

  /** Its hull where it hovers, bobbing; turning away, coming round and climbing off. */
  const showHull = (flight: Flight, mothership: NonNullable<Flight['mothership']>, clock: number) => {
    const at = mothership.out?.at ?? mothershipAt(plan, flight.t);
    const since = mothership.out ? flight.t - mothership.out.t : 0;
    const away = Math.min(1, since / rules.leaves);
    const ease = away * away * (3 - 2 * away);
    const bob = reducedMotion ? 0 : Math.sin(clock * M.bob.rate) * M.bob.metres;
    hull.root.position.set(
      at.x,
      MOTHERSHIP_STYLE.height + bob + M.away.rise * ease * ease,
      -at.y - M.away.metres * ease * ease
    );
    hull.body.rotation.set(0, M.away.turn * ease, 0);
    hull.root.visible = away < 1;
    // The crew lean in while it hunts him; turning away, slumped.
    const time = reducedMotion ? 0 : clock;
    hull.crew.forEach((alien, i) =>
      alien.pose(0, mothership.out ? 0.2 : 1, time + i, mothership.out ? 'slumped' : 'standing')
    );
  };

  /** Each emitter: lit and breathing, beads going dark as it's worn, a white flash as it's struck; shot out, dark. */
  const showEmitters = (
    mothership: NonNullable<Flight['mothership']>,
    clock: number,
    flashOf: (key: string) => number
  ) => {
    const breathe = reducedMotion ? 1 : 1 + Math.sin(clock * M.breathe.rate) * M.breathe.by;
    hull.emitters.forEach((pod, i) => {
      const dark = isDark(plan, mothership, i) || !!mothership.out;
      pod.lens.material = dark ? lensDark : lensLit;
      pod.halo.visible = !dark;
      pod.halo.scale.setScalar(breathe);
      pod.beads.forEach((bead, k) => {
        bead.material =
          dark || lostTo(k, pod.beads.length, mothership.emitters[i], rules.emitter.toughness) ? beadOut : beadOn;
      });
      const white = flashOf(`emitter:${i}`);
      pod.flash.visible = white > 0;
      (pod.flash.material as MeshBasicMaterial).opacity = white * IMPACT_STYLE.flash.opacity;
    });
  };

  /** Each lit emitter's beam, stretched and turned from it down past Danilo's end: a thin line while it shows, a column while it's on. */
  const showBeams = (flight: Flight) => {
    const seen = beamsSeen(plan, flight);
    beams.forEach((view, i) => {
      const beam = seen.find(({ emitter }) => emitter === i);
      view.root.visible = !!beam;
      if (!beam) return;
      from.set(beam.from.x, MOTHERSHIP_STYLE.height - 0.6, -beam.from.y);
      to.set(beam.to.x, M.shipHeight, -beam.to.y);
      const length = from.distanceTo(to);
      view.root.position.copy(from);
      view.root.quaternion.setFromUnitVectors(UP, to.sub(from).normalize());
      view.root.scale.set(1, length, 1);
      view.core.mesh.visible = beam.on;
      view.line.mesh.visible = !beam.on;
    });
  };

  /** Its small wave's ships, diving. */
  const showLaunches = (flight: Flight, mothership: NonNullable<Flight['mothership']>, clock: number) => {
    launches.forEach(({ root: saucer, body }, i) => {
      const launch = mothership.launched[i];
      const at = launch && launchAt(plan, rules, launch, flight.t);
      saucer.visible = !!at;
      if (!at) return;
      saucer.position.set(at.x, M.launch.height, -at.y);
      body.rotation.z = reducedMotion ? 0 : Math.sin(clock * 6 + i) * 0.15;
    });
  };

  /** What the hangar's scooping, drawn in to it and shrinking: bubbles, and the fled crew's pods. */
  const showScooping = (flight: Flight, mothership: NonNullable<Flight['mothership']>) => {
    let b = 0;
    let p = 0;
    for (const view of bubbles) view.root.visible = false;
    for (const pod of pods) pod.visible = false;
    for (const scoop of mothership.scooping) {
      const at = scoopSeenAt(plan, flight, scoop);
      const view = scoop.what === 'bubble' ? bubbles[b++]?.root : pods[p++];
      if (!view || !at) continue;
      const along = Math.min(1, (flight.t - scoop.t) / rules.scoop.seconds);
      view.visible = true;
      view.position.set(at.x, 1 + (MOTHERSHIP_STYLE.height - 1.2) * along, -at.y);
      view.scale.setScalar(1 - M.scooped.shrink * along);
    }
  };

  const showTicks = (clock: number) => {
    for (const each of ticks) {
      const age = clock - each.born;
      each.tick.visible = age < M.deflect.seconds;
      if (each.tick.visible) (each.tick.material as MeshBasicMaterial).opacity = 1 - age / M.deflect.seconds;
    }
  };

  return {
    root,
    show(flight, clock, flashOf) {
      const { mothership } = flight;
      root.visible = !!mothership;
      if (!mothership) return;
      showHull(flight, mothership, clock);
      showEmitters(mothership, clock, flashOf);
      showBeams(flight);
      showLaunches(flight, mothership, clock);
      showScooping(flight, mothership);
      showTicks(clock);
    },
    feel(event, clock) {
      if (event.type !== 'deflected') return;
      const each = ticks[nextTick++ % ticks.length];
      each.born = clock;
      each.tick.position.set(event.at.x, MOTHERSHIP_STYLE.height - 0.5, -event.at.y);
    }
  };
}
