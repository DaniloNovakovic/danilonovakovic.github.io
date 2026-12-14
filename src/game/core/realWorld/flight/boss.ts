import { bossAt, type BossName, type BossPlan, type FlightPlan, type Vec } from './flightPlan';

/**
 * The big ships (#280): stage 2's carrier, the mid-boss, and the relay
 * station's core. One to a wave. Each hovers across the far end, takes a
 * lot of hits, and fires its patterns on a beat like the rest
 * (`patterns.ts`). The carrier launches drones besides: each dives from its
 * hangar at where Danilo was; a shot pops it, and one that reaches him is a
 * hit. Knocked out, the carrier's drones go with it.
 *
 * Wired into `stepFlight` by one call, as the searchlights are.
 */

/** A drone the carrier launched: when (`t`), from where, and the `x` it dives at, past Danilo's end. */
export interface Launch {
  t: number;
  from: Vec;
  x: number;
}

export interface Boss {
  name: BossName;
  hits: number;
  out: { t: number; at: Vec } | null;
  /** Its drones out (`launch`), and when the next one goes. */
  launched: readonly Launch[];
  nextLaunch: number;
}

export type BossEvent =
  | { type: 'bossStruck'; boss: BossName; at: Vec }
  | { type: 'bossOut'; boss: BossName; at: Vec }
  | { type: 'launched'; at: Vec }
  | { type: 'launchPopped'; at: Vec }
  /** A launched drone reached Danilo: a hit, and it's gone. */
  | { type: 'rammed'; at: Vec };

/** `name`, as its wave starts: unhit, nothing launched; the first drone goes `every` seconds after it's in. */
export function startBoss(plan: FlightPlan, name: BossName): Boss {
  const rules = plan.bosses[name];
  return { name, hits: 0, out: null, launched: [], nextLaunch: rules.arrive + (rules.launch?.every ?? Infinity) };
}

/** How far down the field a launched drone dives: a little past Danilo's end, then it's gone. */
const PAST = 2;

/** How a launched ship dives: how fast, how big. A carrier's drones, and the mothership's small waves (#243). */
export type Launcher = { launch: { speed: number; radius: number } | null };

/** Where launched drone `launch` is at `t`: diving in a straight line from the hangar; null once it's past Danilo's end. */
export function launchAt(
  { ship }: Pick<FlightPlan, 'ship'>,
  { launch }: Launcher,
  { t: from, from: at, x }: Launch,
  t: number
) {
  if (!launch) return null;
  const to = { x, y: ship.band.y0 - PAST };
  const length = Math.hypot(to.x - at.x, to.y - at.y);
  const along = (launch.speed * (t - from)) / length;
  if (along > 1) return null;
  return { x: at.x + (to.x - at.x) * along, y: at.y + (to.y - at.y) * along };
}

/** Where the big ship is seen: hovering while it flies; knocked out, where it sputtered out. */
export const bossSeenAt = (plan: FlightPlan, { boss, t }: { boss: Boss | null; t: number }): Vec | null =>
  boss && (boss.out?.at ?? bossAt(plan.bosses[boss.name], t));

/** What a frame lends the big ship: the clock, Danilo, his shots (spent on what they reach), the bubbles, the events. */
export interface BossFrame {
  t: number;
  ship: Vec;
  /** The first of Danilo's shots that reached `at` (`radius` big) this frame, spent: how hard it landed; 0 if none did. */
  spendShotOn(at: Vec, radius: number): number;
  bubbles: Array<{ from: Vec; t: number }>;
  events: Array<{ type: string } | BossEvent>;
}

const EPSILON = 1e-9;

/**
 * Launched ships dive on: those past Danilo's end gone, those a shot reaches
 * popped (`popped`, where), one that reaches him a hit (`rams`).
 */
export function diveOn(
  plan: Pick<FlightPlan, 'ship'>,
  rules: Launcher,
  launches: readonly Launch[],
  frame: Pick<BossFrame, 't' | 'ship' | 'spendShotOn' | 'events'>
) {
  const { t, ship, spendShotOn, events } = frame;
  const reach = plan.ship.radius + (rules.launch?.radius ?? 0);
  let rams = 0;
  const popped: Vec[] = [];
  const launched = launches.filter((launch) => {
    const at = launchAt(plan, rules, launch, t);
    if (!at) return false;
    if (spendShotOn(at, rules.launch?.radius ?? 0) > 0) {
      events.push({ type: 'launchPopped', at });
      popped.push(at);
      return false;
    }
    if (Math.hypot(at.x - ship.x, at.y - ship.y) >= reach) return true;
    events.push({ type: 'rammed', at });
    rams += 1;
    return false;
  });
  return { launched, rams, popped };
}

/**
 * One frame of the big ship: its drones dive on (`dive`); a shot that
 * reaches it strikes it as hard as it lands, and struck enough, it's out
 * (a crewed one's pilot pops out in a bubble), its drones with it. Once
 * it's in, the carrier launches a drone on its beat, if it has room.
 * Returns it, and how many of its drones reached Danilo (each a hit).
 */
export function stepBoss(plan: FlightPlan, boss: Boss | null, frame: BossFrame): { boss: Boss | null; rams: number } {
  if (!boss || boss.out) return { boss, rams: 0 };
  const rules = plan.bosses[boss.name];
  const { t, events } = frame;
  const { launched, rams } = diveOn(plan, rules, boss.launched, frame);
  const at = bossAt(rules, t);
  const damage = t >= rules.arrive ? frame.spendShotOn(at, rules.radius) : 0;
  const hits = boss.hits + damage;
  if (damage > 0 && hits >= rules.toughness - EPSILON)
    return { boss: knockOut(plan, { ...boss, hits, launched }, at, frame), rams };
  if (damage > 0) events.push({ type: 'bossStruck', boss: boss.name, at });
  return { boss: launchNext(rules, { ...boss, hits, launched }, at, frame), rams };
}

/** Knocked out at `at`: its drones go with it, and a crewed one's pilot bubbles off. */
function knockOut(plan: FlightPlan, boss: Boss, at: Vec, { t, bubbles, events }: BossFrame): Boss {
  const rules = plan.bosses[boss.name];
  events.push({ type: 'bossOut', boss: boss.name, at });
  for (const launch of boss.launched) {
    const where = launchAt(plan, rules, launch, t);
    if (where) events.push({ type: 'launchPopped', at: where });
  }
  if (rules.crewed) bubbles.push({ from: at, t });
  return { ...boss, out: { t, at }, launched: [] };
}

/** On its beat, a carrier launches a drone out of its hangar (below `at`) at where Danilo is, if it has room. */
function launchNext(rules: BossPlan, boss: Boss, at: Vec, { t, ship, events }: BossFrame): Boss {
  if (!rules.launch || t < boss.nextLaunch) return boss;
  const nextLaunch = boss.nextLaunch + rules.launch.every;
  if (boss.launched.length >= rules.launch.most) return { ...boss, nextLaunch };
  events.push({ type: 'launched', at });
  const launch = { t, from: { x: at.x, y: at.y - rules.radius * 0.5 }, x: ship.x };
  return { ...boss, nextLaunch, launched: [...boss.launched, launch] };
}
