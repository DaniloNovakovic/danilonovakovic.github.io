import { diveOn, launchAt, type BossFrame, type BossEvent, type Launch } from './boss';
import { bossAt, podAt, type FlightPlan, type Vec } from './flightPlan';

/**
 * The mothership (#243), stage 4's set-piece and the run's last fight. It
 * comes to take Danilo back, not to kill him: it hovers across the far end
 * (as the big ships do, `boss.ts`) and goes round its cycle (`cycleAt`): its
 * tractor beams show where they'll come, then sweep the field together,
 * every other emitter's at a time (the others' the next time round), lanes
 * between them with a resting emitter over each (a beam that touches Danilo
 * is a hit, and pulls him up the field); then they're off while it launches a small wave
 * of crewed ships out of its pod-shaped hangar. All the while the hangar
 * scoops in what drifts near it: the bubbles of the pilots he knocks out, and
 * the fled crew's pods. Shots on its hull do nothing; its beam emitters take
 * them, and one shot out enough goes dark (its beam with it). Every emitter
 * dark, it gives up and turns away. Rules in `plan.mothership`.
 *
 * Wired into `stepFlight` by one call, as the big ships are.
 */

/** Something the hangar is scooping in: where from, when, and what. */
export interface Scoop {
  from: Vec;
  t: number;
  what: 'bubble' | 'pod';
}

export interface Mothership {
  /** Hits each emitter has taken: one at the emitter's toughness is dark. */
  emitters: readonly number[];
  /** Every emitter dark: when, and where it was as it turned away. */
  out: { t: number; at: Vec } | null;
  /** Its small wave's ships, diving. */
  launched: readonly Launch[];
  /** What the hangar is scooping in, still on the way. */
  scooping: readonly Scoop[];
  /** Which of the fled crew's pods it has scooped in. */
  pods: readonly number[];
  /** When (`t`) a beam last caught Danilo: it pulls him up the field a while. Null if none has. */
  caught: number | null;
}

export type MothershipEvent =
  | { type: 'emitterStruck'; emitter: number; at: Vec }
  /** An emitter shot out: it goes dark, and its beam with it. */
  | { type: 'emitterDark'; emitter: number; at: Vec }
  /** Every emitter dark: it gives up and turns away. */
  | { type: 'emittersDark'; at: Vec }
  /** A shot on the hull, `at` it: it does nothing. */
  | { type: 'deflected'; at: Vec }
  /** Its beams show where they'll come (`warn`), or come on. */
  | { type: 'beamsWarn' }
  | { type: 'beamsOn' }
  /** A beam caught Danilo: a hit, and it pulls him up. */
  | { type: 'tractored'; emitter: number }
  /** The hangar scooped in a bubble or a pod, from `at`. */
  | { type: 'scooped'; what: Scoop['what']; at: Vec };

/** The mothership as its wave starts: every emitter lit, nothing launched or scooped. */
export const startMothership = ({ mothership }: FlightPlan): Mothership => ({
  emitters: mothership.emitters.map(() => 0),
  out: null,
  launched: [],
  scooping: [],
  pods: [],
  caught: null
});

/** Where its beams are in their cycle: still coming in, showing where they'll come, on, or off (resting, launching). */
export type BeamPhase = 'coming' | 'warn' | 'beams' | 'rest';

/** Its cycle at `t` seconds into the wave: which part, how far into it, and which time round (from 0; -1 coming in). */
export function cycleAt({ mothership: { arrive, beams } }: FlightPlan, t: number) {
  if (t < arrive) return { phase: 'coming' as BeamPhase, since: t, round: -1 };
  const period = beams.warn + beams.sweep + beams.rest;
  const into = t - arrive;
  const round = Math.floor(into / period);
  const u = into - round * period;
  if (u < beams.warn) return { phase: 'warn' as BeamPhase, since: u, round };
  if (u < beams.warn + beams.sweep) return { phase: 'beams' as BeamPhase, since: u - beams.warn, round };
  return { phase: 'rest' as BeamPhase, since: u - beams.warn - beams.sweep, round };
}

const EPSILON = 1e-9;

/** Where its middle is at `t`: coming in from the far end, then drifting side to side. */
export const mothershipAt = (plan: FlightPlan, t: number) => bossAt(plan.mothership, t);

const about = (middle: Vec, { x, y }: Vec): Vec => ({ x: middle.x + x, y: middle.y + y });

/** Where emitter `i` is at `t`. */
export const emitterAt = (plan: FlightPlan, i: number, t: number) =>
  about(mothershipAt(plan, t), plan.mothership.emitters[i]);

/** Where the hangar's mouth is at `t`. */
export const hangarAt = (plan: FlightPlan, t: number) => about(mothershipAt(plan, t), plan.mothership.hangar);

/** Whether emitter `i` is dark (shot out). */
export const isDark = (plan: FlightPlan, mothership: Mothership, i: number) =>
  mothership.emitters[i] >= plan.mothership.emitter.toughness - EPSILON;

/** A tractor beam as it's seen: which emitter, from it down past Danilo's end; `on` (it hits), or only showing where it'll come. */
export interface BeamSeen {
  emitter: number;
  from: Vec;
  to: Vec;
  on: boolean;
}

/** What the beams need of the flight: the clock and the mothership. */
interface Seen {
  t: number;
  mothership: Mothership | null;
}

/**
 * Which way the beams look at `t`: radians off straight down the field,
 * toward +x, all together. Showing where they'll come, straight down; on,
 * sweeping either side and back, the other way first every other time round.
 */
export function beamLook(plan: FlightPlan, t: number) {
  const { beams } = plan.mothership;
  const cycle = cycleAt(plan, t);
  if (cycle.phase !== 'beams') return 0;
  const way = cycle.round % 2 ? -1 : 1;
  return way * beams.reach * Math.sin((2 * Math.PI * cycle.since) / beams.every);
}

/**
 * Which emitters beam the time round `round`: every other lit one, taking
 * turns (the even ones, then the odd ones), so each lane has a resting
 * emitter over it to shoot; if none of this turn's are lit, the rest.
 */
function beamingIn(plan: FlightPlan, mothership: Mothership, round: number) {
  const lit = plan.mothership.emitters.map((_, i) => i).filter((i) => !isDark(plan, mothership, i));
  const turn = lit.filter((i) => i % 2 === round % 2);
  return turn.length ? turn : lit;
}

/** The beams at `t` (this time round's emitters', `beamingIn`), while they show or are on; none while it rests, comes in, or once it's turned away. */
export function beamsSeen(plan: FlightPlan, { t, mothership }: Seen): BeamSeen[] {
  if (!mothership || mothership.out) return [];
  const { phase, round } = cycleAt(plan, t);
  if (phase !== 'warn' && phase !== 'beams') return [];
  const look = beamLook(plan, t);
  // Down past Danilo's end.
  const end = plan.ship.band.y0 - 1;
  return beamingIn(plan, mothership, round).flatMap((i) => {
    const from = emitterAt(plan, i, t);
    const length = (from.y - end) / Math.cos(look);
    const to = { x: from.x + Math.sin(look) * length, y: from.y - Math.cos(look) * length };
    return [{ emitter: i, from, to, on: phase === 'beams' }];
  });
}

/** How far `at` is from the segment `from`–`to`. */
export function fromSegment(at: Vec, from: Vec, to: Vec) {
  const dx = to.x - from.x;
  const dy = to.y - from.y;
  const along = Math.max(0, Math.min(1, ((at.x - from.x) * dx + (at.y - from.y) * dy) / (dx * dx + dy * dy || 1)));
  return Math.hypot(at.x - from.x - dx * along, at.y - from.y - dy * along);
}

/** Where the fled crew's pod `i` is during the fight: only if they fled, until the hangar scoops it in. */
export function mothershipPodAt(
  plan: FlightPlan,
  { mothership, t, outcome }: Seen & { outcome: { crewFled: boolean } },
  i: number
): Vec | null {
  if (!mothership || !outcome.crewFled || i >= plan.pods.count || mothership.pods.includes(i)) return null;
  return podAt(plan.mothership.pods, i, t);
}

/** Where something the hangar is scooping is seen: drawn in to the hangar, faster as it goes; null once it's in. */
export function scoopSeenAt(plan: FlightPlan, { t }: { t: number }, scoop: Scoop): Vec | null {
  const along = (t - scoop.t) / plan.mothership.scoop.seconds;
  if (along >= 1) return null;
  const to = hangarAt(plan, t);
  const ease = along * along;
  return { x: scoop.from.x + (to.x - scoop.from.x) * ease, y: scoop.from.y + (to.y - scoop.from.y) * ease };
}

/** What a frame lends the mothership: the big ships' frame, and besides, whether Danilo's in a hit's grace, whether the crew fled, and where a bubble is. */
export interface MothershipFrame extends BossFrame {
  dt: number;
  graced: boolean;
  crewFled: boolean;
  bubbleAt(bubble: { from: Vec; t: number }): Vec;
  events: Array<{ type: string } | BossEvent | MothershipEvent>;
}

/** A shot that reached its hull, where it would have struck: under the part, about where Danilo fired from. */
function onTheHull(part: { radius: number } & Vec, ship: Vec): Vec {
  const dx = Math.max(-part.radius * 0.9, Math.min(part.radius * 0.9, ship.x - part.x));
  return { x: part.x + dx, y: part.y - Math.sqrt(part.radius * part.radius - dx * dx) };
}

/** Its emitters, as the shots that reach them this frame leave them: each struck as hard as a shot lands, dark once struck enough. */
function strikeEmitters(plan: FlightPlan, mothership: Mothership, { t, spendShotOn, events }: MothershipFrame) {
  const { toughness, radius } = plan.mothership.emitter;
  return mothership.emitters.map((hits, i) => {
    if (isDark(plan, mothership, i)) return hits;
    const at = emitterAt(plan, i, t);
    const damage = spendShotOn(at, radius);
    if (damage <= 0) return hits;
    const now = hits + damage;
    events.push({ type: now >= toughness - EPSILON ? 'emitterDark' : 'emitterStruck', emitter: i, at });
    return now;
  });
}

/** Shots that reach the hull are spent there, and do nothing. */
function deflect(plan: FlightPlan, { t, ship, spendShotOn, events }: MothershipFrame) {
  const middle = mothershipAt(plan, t);
  for (const part of plan.mothership.hull) {
    const at = { ...about(middle, part), radius: part.radius };
    for (let k = 0; k < 16 && spendShotOn(at, part.radius) > 0; k++)
      events.push({ type: 'deflected', at: onTheHull(at, ship) });
  }
}

/** In its rest, its small wave comes out of the hangar on time, one ship after another, each at where Danilo is then (spread across). */
function launchWave(plan: FlightPlan, launched: readonly Launch[], { t, dt, ship, events }: MothershipFrame) {
  const { launch } = plan.mothership;
  const cycle = cycleAt(plan, t);
  if (cycle.phase !== 'rest') return launched;
  const more = [...launched];
  const { band } = plan.ship;
  for (let i = 0; i < launch.count; i++) {
    const due = i * launch.gap;
    if (!(cycle.since - dt < due && cycle.since >= due)) continue;
    const from = hangarAt(plan, t);
    const x = Math.max(band.x0, Math.min(band.x1, ship.x + (i - (launch.count - 1) / 2) * launch.spread));
    events.push({ type: 'launched', at: from });
    more.push({ t, from, x });
  }
  return more;
}

/** The hangar scoops in the bubbles (out of `frame.bubbles`) and the fled crew's pods that come within reach of it. */
function scoop(plan: FlightPlan, mothership: Mothership, frame: MothershipFrame) {
  const { t, bubbles, events } = frame;
  const { scoop: reach } = plan.mothership;
  const hangar = hangarAt(plan, t);
  const near = (at: Vec) => Math.hypot(at.x - hangar.x, at.y - hangar.y) < reach.reach;
  const scooping = mothership.scooping.filter((each) => t - each.t < reach.seconds);
  const take = (from: Vec, what: Scoop['what']) => {
    scooping.push({ from, t, what });
    events.push({ type: 'scooped', what, at: from });
  };
  for (let k = bubbles.length - 1; k >= 0; k--) {
    const at = frame.bubbleAt(bubbles[k]);
    if (!near(at)) continue;
    bubbles.splice(k, 1);
    take(at, 'bubble');
  }
  const pods = [...mothership.pods];
  for (let i = 0; i < plan.pods.count; i++) {
    const at = mothershipPodAt(plan, { t, mothership, outcome: frame }, i);
    if (!at || !near(at)) continue;
    pods.push(i);
    take(at, 'pod');
  }
  return { scooping, pods };
}

/**
 * Its beams: the one that caught Danilo pulls him up the field a while; on,
 * one that touches him (out of a hit's grace) catches him, a hit. Returns
 * where he is after, when he was last caught, and whether he was just now.
 */
function tractor(plan: FlightPlan, mothership: Mothership, { t, dt, ship, graced, events }: MothershipFrame) {
  const { beams } = plan.mothership;
  const { band, radius } = plan.ship;
  let at = ship;
  let caught = mothership.caught;
  if (caught !== null && t - caught < beams.pull.seconds)
    at = { x: at.x, y: Math.min(band.y1, at.y + (beams.pull.metres / beams.pull.seconds) * dt) };
  const touching = graced
    ? undefined
    : beamsSeen(plan, { t, mothership }).find(
        ({ on, from, to }) => on && fromSegment(at, from, to) < beams.width / 2 + radius
      );
  if (!touching) return { ship: at, caught, hit: 0 };
  caught = t;
  events.push({ type: 'tractored', emitter: touching.emitter });
  return { ship: at, caught, hit: 1 };
}

/** Its beams' cycle turned over this frame: they show where they'll come, or come on. */
function sayCycle(plan: FlightPlan, { t, dt, events }: MothershipFrame) {
  const now = cycleAt(plan, t).phase;
  const before = cycleAt(plan, t - dt).phase;
  if (now === before) return;
  if (now === 'warn') events.push({ type: 'beamsWarn' });
  if (now === 'beams') events.push({ type: 'beamsOn' });
}

/**
 * One frame of the mothership: its small wave's ships dive on (popped,
 * their pilots bubble off; one that reaches Danilo, a hit); once it's in, a
 * shot that reaches an emitter strikes it and one on the hull does nothing;
 * every emitter dark, it turns away (its ships out of the air with it).
 * Otherwise its beams catch and pull, it launches in its rest, and its hangar
 * scoops. Returns it, where Danilo is after (pulled), and the hits on him.
 */
export function stepMothership(
  plan: FlightPlan,
  mothership: Mothership | null,
  frame: MothershipFrame
): { mothership: Mothership | null; ship: Vec; hits: number } {
  const { t, events } = frame;
  if (!mothership) return { mothership, ship: frame.ship, hits: 0 };
  if (mothership.out) {
    const scooping = mothership.scooping.filter((each) => t - each.t < plan.mothership.scoop.seconds);
    return { mothership: { ...mothership, scooping }, ship: frame.ship, hits: 0 };
  }
  const rules = plan.mothership;
  const dived = diveOn(plan, rules, mothership.launched, frame);
  for (const at of dived.popped) frame.bubbles.push({ from: at, t });
  if (t < rules.arrive) return { mothership: { ...mothership, launched: dived.launched }, ship: frame.ship, hits: 0 };
  const emitters = strikeEmitters(plan, mothership, frame);
  deflect(plan, frame);
  const lit = { ...mothership, emitters, launched: dived.launched };
  if (emitters.every((_, i) => isDark(plan, lit, i))) {
    const at = mothershipAt(plan, t);
    events.push({ type: 'emittersDark', at });
    for (const launch of dived.launched) {
      const where = launchAt(plan, rules, launch, t);
      if (where) events.push({ type: 'launchPopped', at: where });
    }
    return { mothership: { ...lit, out: { t, at }, launched: [], caught: null }, ship: frame.ship, hits: dived.rams };
  }
  sayCycle(plan, frame);
  const pulled = tractor(plan, lit, frame);
  const scooped = scoop(plan, lit, frame);
  const launched = launchWave(plan, dived.launched, { ...frame, ship: pulled.ship });
  return {
    mothership: { ...lit, launched, caught: pulled.caught, ...scooped },
    ship: pulled.ship,
    hits: dived.rams + pulled.hit
  };
}

/** Whether it's gone: every emitter dark, and it's had its time to turn away. */
export const turnedAway = (plan: FlightPlan, { mothership, t }: Seen) =>
  !!mothership?.out && t - mothership.out.t >= plan.mothership.leaves;
