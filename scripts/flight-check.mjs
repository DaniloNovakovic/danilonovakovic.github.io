// fallow-ignore-file complexity -- a headless smoke script, run by hand (pnpm rw:flight), not under unit coverage.
// Headless smoke check for Flight Home (OB5, #239, #240, #241, #242), on top of `window.__flightDebug`.
// See docs/runtime-modes.md ("Flight Debug Hook"). Run directly:
//
//   node scripts/flight-check.mjs              # keys steer
//   node scripts/flight-check.mjs --touch      # a touch screen: drags steer
//   node scripts/flight-check.mjs --reduced    # reduced motion: a hit doesn't roll the view
//
// It wakes armed on the ship, stages the hull breach's end (the bridge crew fled by pod, the
// pilot seat empty), sits in it, waits for the flight to boot in the ship's place, sits still
// until a shot lands (the view jolts, except under reduced motion; on keys nothing fires meanwhile,
// on a touch screen the blaster fires by itself), on keys holds Space until the blaster overheats
// and fires again after its lockout (#276), lets go one of each power-up
// to save a JPEG of the four side by side (and a greyscale one: they must read apart by shape),
// then flies the whole run (#280), all four stages and their waves (drone sweeps, formations,
// searchlights, the carrier and its drones, the relay station's core, the mothership: #243), steering under the nearest
// enemy (or under a power-up drifting down near him), holding Space like a player minding the
// heat (on keys), reading each stage's results card (it saves a JPEG of the first, and checks it
// shows stats and no score) and flying on, until the story stop (Try again if downed). In the
// mothership's fight (#243) the camera swings side-on (cuts under reduced motion), the keys follow
// the view, and it rides the lanes between the tractor beams, shooting the resting emitters until every
// one is dark and it turns away; it saves JPEGs of the fight (beams showing, on, a small wave out). Earth (#317)
// isn't in view until the relay station, then only grows, never back, through Try again and results cards; it
// saves JPEGs of Earth's first appearance, mid-flight and side-on behind the mothership. Then the dive home
// (#317): Earth comes on to fill the view, the dive through the clouds (a crossfade under reduced motion), warm
// white, then the earthInView story stop fades on white into the homecoming (#318), with no card; it saves a JPEG mid-dive. Esc pauses and resumes cleanly
// as it flies, side-on in the mothership's fight and in the ending: the game clock holds while paused. It saves a JPEG of the first saucer
// knocked out and of its pilot's bubble drifting off (#277), and checks the score went up.
// On the way it checks at least one power-up is picked up, the fled crew's
// pods drift by, a knocked-out pilot's bubble drifts off, both kinds of shot fly, and a
// searchlight's "?" fills on screen and its tractor beam fires; it saves a greyscale
// JPEG the first time soft and spiky shots are on screen together (they must read apart
// by shape), and a clipped JPEG at the end.
import { fileURLToPath } from 'node:url';
import path from 'node:path';
import { ensureDevServer, launch, openRealWorld } from './real-world-check.mjs';

/** How far behind the pilot seat to stand, and how far to look down at it. */
const BEHIND_THE_SEAT = 1.1;
const DOWN_AT_THE_SEAT = -0.35;
/**
 * Sit still until a bolt lands (aimed bolts find a parked ship), and how far
 * the view rolled meanwhile: 0 under reduced motion.
 */
export async function takeAHit(world, max = 30) {
  return world.page.evaluate((max) => {
    const flight = window.__flightDebug;
    let s = flight.state();
    let roll = 0;
    let shots = 0;
    // A fresh hit: not one from before.
    const fresh = ({ hurt }) => hurt.sinceHit !== null && hurt.sinceHit < 0.06;
    for (let t = 0; t < max && !fresh(s); t += 0.05) {
      s = flight.step(0.05);
      roll = Math.max(roll, Math.abs(s.roll));
      shots = Math.max(shots, s.shots);
    }
    // The jolt follows the hit for a moment.
    for (let i = 0; i < 6; i++) roll = Math.max(roll, Math.abs(flight.step(0.05).roll));
    return { hit: fresh(s), roll, shots };
  }, max);
}

/**
 * Hold Space (#276) until the blaster overheats and locks out, then keep
 * holding through the lockout until it fires again; let go. Whether it
 * locked out, and fired again after.
 */
export async function overheat(world, max = 15) {
  const { page } = world;
  const press = (type, code) =>
    page.evaluate(({ type, code }) => window.dispatchEvent(new KeyboardEvent(type, { code })), { type, code });
  await press('keydown', 'Space');
  // Weave side to side meanwhile, so the aimed shots miss.
  let s = await page.evaluate(() => window.__flightDebug.state());
  let t = 0;
  for (; t < max && s.heat.locked === 0 && s.phase === 'flying'; t += 0.8)
    s = await keyStep(page, Math.floor(t / 0.8) % 2 ? -1 : 1, true, 0.8);
  await press('keyup', 'ArrowRight');
  await press('keyup', 'ArrowLeft');
  const locked = s.heat.locked > 0;
  // Through the lockout, still held; then, held, it only heats while it fires: hotter half a second on, it fired again.
  const firedAgain = await page.evaluate(() => {
    const flight = window.__flightDebug;
    let now = flight.state();
    for (let i = 0; i < 60 && now.heat.locked > 0; i++) now = flight.step(0.05);
    return flight.step(0.5).heat.level > now.heat.level;
  });
  await press('keyup', 'Space');
  // Let the last shots fly off the field.
  s = await page.evaluate(() => {
    const flight = window.__flightDebug;
    let now = flight.state();
    for (let i = 0; i < 40 && now.shots > 0; i++) now = flight.step(0.05);
    return now;
  });
  return { locked, seconds: Math.round(t * 10) / 10, firedAgain, phase: s.phase };
}

/**
 * Esc (#244's comfort pass): the pause card comes up and the game clock holds
 * on the real clock; Keep going takes it away and the clock runs again. The
 * debug clock is let run for it, and frozen again after. Whether all of that held.
 */
export async function pauseAndResume(world) {
  const { page } = world;
  const clock = () => page.evaluate(() => window.__flightDebug.state().t);
  await page.evaluate(() => {
    window.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', code: 'Escape' }));
    window.dispatchEvent(new KeyboardEvent('keyup', { key: 'Escape', code: 'Escape' }));
    window.__flightDebug.resume();
  });
  const paused = await page.evaluate(() => window.__flightDebug.state().paused);
  const card = page.getByRole('button', { name: /keep going/i });
  const carded = await card.isVisible();
  const before = await clock();
  await page.waitForTimeout(400);
  const held = (await clock()) === before;
  if (carded) await card.click();
  const resumed = !(await page.evaluate(() => window.__flightDebug.state().paused));
  await page.waitForTimeout(300);
  const runs = (await clock()) > before;
  await page.evaluate(() => window.__flightDebug.pause());
  return paused && carded && held && resumed && runs;
}

/**
 * The dive home (#317), past the last wave: Esc pauses it cleanly, then step
 * it through to the story stop, noting that Earth came on, the dive went and
 * the white came up in that order, and saving the dive part way to `out`.
 * Returns what it saw.
 */
async function watchTheEnding(world, out) {
  const { page } = world;
  const first = await page.evaluate(() => window.__flightDebug.state().ending);
  const paused = await pauseAndResume(world);
  let state = await page.evaluate(() => window.__flightDebug.state());
  let inOrder = true;
  let dived = false;
  for (let i = 0; i < 60 && !state.ending.storyStop; i++) {
    state = await page.evaluate(() => window.__flightDebug.step(0.25));
    const { approach, dive, white } = state.ending;
    inOrder &&= dive <= approach + 1e-9 && white <= dive + 1e-9;
    if (!dived && dive > 0.35 && white < 0.1) {
      dived = true;
      await page.evaluate(() => new Promise(requestAnimationFrame));
      await world.shot(out);
    }
  }
  const { approach, dive, white, storyStop } = state.ending;
  return { first, paused, inOrder, dived, approach, dive, white, storyStop };
}

/**
 * Earth on the way (#317): JPEGs of it as it first shows, mid-flight
 * (tilted, half grown) and side-on behind the mothership, each once. Also
 * notes whether it ever showed before the relay station (stage 2) or shrank.
 */
function watchEarth(world, shots = {}) {
  const snaps = [
    { out: shots.first, when: ({ earth }) => earth.size > 0.02 },
    { out: shots.mid, when: ({ earth, side }) => earth.size > 0.4 && side === 0 },
    { out: shots.side, when: ({ earth, side, mothership }) => earth.size > 0.5 && side === 1 && !!mothership }
  ].filter(({ out }) => out);
  const seen = { early: false, shrank: false, most: 0 };
  return {
    seen,
    taken: () => snaps.filter(({ taken }) => taken).length,
    async note(state) {
      if (state.phase !== 'flying') return;
      seen.early ||= state.stage < 2 && state.earth.size > 0;
      seen.shrank ||= state.earth.size < seen.most - 1e-9;
      seen.most = Math.max(seen.most, state.earth.size);
      for (const snap of snaps.filter((each) => !each.taken && each.when(state))) {
        snap.taken = true;
        await world.shot(snap.out);
      }
    }
  };
}

/** Give up after this much game time. */
const MAX_SECONDS = 900;

/** Sit in the pilot seat: the crew fled by pod (the seat's empty), step up, press E, and let the ship hand over. */
export async function sitInThePilotSeat(world) {
  const { page } = world;
  // The bridge crew (the pilot among them) fled by pod, as a hull breach leaves them; then stand by the seat,
  // facing the way it does: both read from the deck, so moving the seat or the crew doesn't break this check.
  const { seat } = await page.evaluate(() => {
    const debug = window.__realWorldDebug;
    const bridge = debug.bridge();
    debug.stage({ breakTime: null, fled: bridge.crew });
    return bridge;
  });
  // The way the seat faces, as the view's forward (see aim.ts), scaled to the step back from it.
  const ahead = { x: -Math.sin(seat.look) * BEHIND_THE_SEAT, z: -Math.cos(seat.look) * BEHIND_THE_SEAT };
  await world.teleport(seat.x - ahead.x, seat.z - ahead.z, seat.look, DOWN_AT_THE_SEAT);
  await world.step(0.1);
  const seated = await page.evaluate(() => {
    window.dispatchEvent(new KeyboardEvent('keydown', { code: 'KeyE' }));
    window.__realWorldDebug.step(0.1);
    window.dispatchEvent(new KeyboardEvent('keyup', { code: 'KeyE' }));
    return window.__realWorldDebug.step(0.1).storyStop;
  });
  if (seated !== 'pilotSeat') throw new Error(`didn't sit down (story stop: ${seated})`);
  // The story beat runs on the real clock: let it, then the flight boots in the ship's place.
  await page.evaluate(() => window.__realWorldDebug.resume());
  await page.waitForFunction(() => !!window.__flightDebug, null, { timeout: 30000 });
  await page.evaluate(() => window.__flightDebug.pause());
}

/** A power-up drifting down this near Danilo's end is worth going for first. */
const GO_FOR_DROPS = 9;

/** Which way to steer to get under `x`: -1, 0 (under it already) or 1. */
const wayTo = (x, ship) => (Math.abs(x - ship.x) < 0.25 ? 0 : Math.sign(x - ship.x));

/** The lowest power-up drifting down near Danilo, not yet past him; null if none. */
function dropNear({ powerUps, ship }) {
  const near = powerUps.drops.filter((drop) => drop.y < GO_FOR_DROPS && drop.y > ship.y - 0.5);
  return near.length ? near.reduce((best, drop) => (drop.y < best.y ? drop : best)) : null;
}

/** A wreck chunk (#275) drifting down onto him, about to touch: which way to sidestep it (-1 or 1); null if none is. */
function dodgeChunk({ chunks, ship }) {
  const chunk = chunks.find(
    ({ x, y, radius }) => y > ship.y - radius && y - ship.y < radius + 3 && Math.abs(x - ship.x) < radius + 1.3
  );
  if (!chunk) return null;
  const away = Math.sign(ship.x - chunk.x) || 1;
  return Math.abs(ship.x + away * 2) > 7 ? -away : away;
}

/** Whether a wreck chunk (#275) is between Danilo's row and `at`, in its column: shots fired from under it would stop there. */
const behindAChunk = ({ chunks, ship }, at) =>
  chunks.some(({ x, y, radius }) => y > ship.y && y < at.y && Math.abs(x - at.x) < radius + 0.4);

/** Where a beam crosses Danilo's row (#243). */
const acrossAt = (row) => (beam) => {
  const along = (beam.from.y - row) / (beam.from.y - beam.to.y);
  return beam.from.x + (beam.to.x - beam.from.x) * along;
};

/**
 * The mothership's beams (#243) near him, showing or on: which way to the
 * middle of the lane he's in (a beam either side, or a beam and the band's
 * edge), never across a beam; null if none is near.
 */
function dodgeBeams({ mothership, ship }) {
  const crossing = (mothership?.beams ?? []).map(acrossAt(ship.y));
  if (crossing.every((x) => Math.abs(x - ship.x) >= 1.5)) return null;
  const below = crossing.filter((x) => x <= ship.x);
  const above = crossing.filter((x) => x > ship.x);
  const lane = [below.length ? Math.max(...below) : -7.8, above.length ? Math.min(...above) : 7.8];
  return wayTo(Math.max(-7.2, Math.min(7.2, (lane[0] + lane[1]) / 2)), ship);
}

/** The mothership's lit emitters not beaming now (a beam comes down from it), and its small wave's ships (#243): what to shoot. */
function mothershipTargets({ mothership }) {
  if (!mothership || mothership.out !== null) return [];
  const beaming = mothership.beams.map(({ emitter }) => emitter);
  const resting = mothership.emitters.filter(({ dark }, i) => !dark && !beaming.includes(i));
  return [...resting, ...mothership.launched];
}

/**
 * Downed, the next try leans a little off to one side of what it goes for, the way the scripted
 * pilot in the tests does (`testPilot.ts`): flown the same way, a stage started over goes the same way.
 */
const LEANS = [0, 0.3, -0.3, 0.6, -0.6];

/** Which way to steer to get under the lowest power-up near him, else the nearest drone over the field, or saucer (not one behind a chunk), `lean` metres off it: -1, 0 or 1. A chunk about to land on him, away from it first; a beam about to, into a lane. */
function wayToNearest(state, lean = 0) {
  const { drones, saucers, searchlights, boss, ship } = state;
  const chunk = dodgeChunk(state) ?? dodgeBeams(state);
  if (chunk !== null) return chunk;
  const drop = dropNear(state);
  if (drop) return wayTo(drop.x, ship);
  const over = [
    ...drones.filter((drone) => drone && drone.popped === null && Math.abs(drone.x) < 7.5),
    ...saucers.filter((saucer) => saucer.out === null),
    ...searchlights.filter((light) => light.out === null),
    ...(boss && boss.out === null ? [boss, ...boss.launched] : []),
    ...mothershipTargets(state)
  ];
  // Not one behind a wreck chunk (#275): it'd stop the shots.
  const clear = over.filter((at) => !behindAChunk(state, at));
  const open = clear.length ? clear : over;
  if (!open.length) return 0;
  const nearest = open.reduce((best, drone) => (Math.abs(drone.x - ship.x) < Math.abs(best.x - ship.x) ? drone : best));
  return wayTo(nearest.x + lean, ship);
}

/**
 * Hold the arrow key for `way` across the field (none for 0), and Space while `fire`, then step the
 * flight `seconds` (a tenth of one). Side-on (#243, `side` past half), the keys follow the view: across
 * the field is up and down the screen, +x down.
 */
const keyStep = (page, way, fire = false, seconds = 0.1, side = 0) =>
  page.evaluate(
    ({ way, fire, seconds, side }) => {
      const key = (type, code) => window.dispatchEvent(new KeyboardEvent(type, { code }));
      const [plus, minus, idle] =
        side > 0.5
          ? ['ArrowDown', 'ArrowUp', ['ArrowRight', 'ArrowLeft']]
          : ['ArrowRight', 'ArrowLeft', ['ArrowDown', 'ArrowUp']];
      for (const code of idle) key('keyup', code);
      key(way > 0 ? 'keydown' : 'keyup', plus);
      key(way < 0 ? 'keydown' : 'keyup', minus);
      key(fire ? 'keydown' : 'keyup', 'Space');
      return window.__flightDebug.step(seconds);
    },
    { way, fire, seconds, side }
  );

/**
 * A player's trigger finger (#276): hold Space, let go once the heat's
 * nearly full, hold again once it's cooled. Returns whether to hold now.
 */
function triggerFinger() {
  let holding = true;
  return ({ heat }) => {
    if (holding && heat.level > 0.85) holding = false;
    else if (!holding && heat.level < 0.25) holding = true;
    return holding;
  };
}

/** Drag a touch `way` (a little, across the field; none for 0) on the flight's host, then step a tenth of a second. Side-on (#243), across the field is down the screen. */
const dragStep = (page, way, state) =>
  page.evaluate(
    ({ way, side }) => {
      const host = document.querySelector('[data-testid="real-world"] canvas').parentElement;
      const [dx, dy] = side > 0.5 ? [0, way * 12] : [way * 12, 0];
      const touch = (type, x, y) =>
        host.dispatchEvent(
          new PointerEvent(type, { pointerId: 7, pointerType: 'touch', clientX: x, clientY: y, bubbles: true })
        );
      touch('pointerdown', 480, 300);
      touch('pointermove', 480 + dx, 300 + dy);
      touch('pointerup', 480 + dx, 300 + dy);
      return window.__flightDebug.step(0.1);
    },
    { way, side: state.side }
  );

/** In the open, below the formation (not still inside the saucer that fired it). */
const inTheOpen = ({ y }) => y < 10;

/** Freeze-frame the field in greyscale, to see that soft and spiky shots read apart by shape alone. */
async function greyShot(world, out) {
  const canvas = world.page.getByTestId('real-world').locator('canvas');
  await canvas.evaluate((element) => (element.style.filter = 'grayscale(1)'));
  await world.shot(out);
  await canvas.evaluate((element) => (element.style.filter = ''));
}

/**
 * Let go one of each power-up across the far end, let them drift down a
 * little, and save what they look like (to `out`) and in greyscale (to
 * `grey`): the four must read apart by shape. Then clears them away, so any
 * picked up later dropped from a ship. Returns how many were on the field.
 */
export async function lookAtPowerUps(world, out, grey) {
  await world.page.evaluate(() => {
    window.__flightDebug.letGo();
    window.__flightDebug.step(1.5);
  });
  await world.page.evaluate(() => new Promise(requestAnimationFrame));
  await world.shot(out);
  await greyShot(world, grey);
  return world.page.evaluate(() => {
    const shown = window.__flightDebug.state().powerUps.drops.length;
    window.__flightDebug.letGo(0, []);
    return shown;
  });
}

/**
 * A searchlight's "?" with its meter, shown over the field on screen: the
 * marker is in the flight's host, displayed, and inside the view.
 */
const meterOnScreen = (page) =>
  page.evaluate(() => {
    const host = document.querySelector('[data-testid="real-world"] canvas').parentElement;
    const box = host.getBoundingClientRect();
    const inside = (at) =>
      at.width > 0 && at.left >= box.left && at.right <= box.right && at.top >= box.top && at.bottom <= box.bottom;
    const markers = [...host.querySelectorAll('div[aria-hidden="true"]')].filter(
      (marker) => marker.style.display === 'flex' && /[?!]/.test(marker.firstChild?.textContent ?? '')
    );
    return markers.some((marker) => inside(marker.getBoundingClientRect()));
  });

/** With a searchlight's "?" filling, let a frame place it, then look for it on screen; seen, save what it looks like (to `out`). */
async function lookForMeter(world, state, out) {
  if (!state.searchlights.some(({ alert }) => alert > 0.3)) return false;
  await world.page.evaluate(() => new Promise(requestAnimationFrame));
  const seen = await meterOnScreen(world.page);
  if (seen && out) await world.shot(out);
  return seen;
}

/**
 * Downed: click Try again (1); otherwise nothing (0). The first time, the
 * gentler fire is on offer (#279): take it, as a player struggling would.
 */
/**
 * A stage's results card (#280): once it's up, read it (stats, no score), save
 * the first to `out`, and fly on. Returns the card's text, or null if there's none.
 */
async function flyOnIfDone(world, { phase }, out) {
  if (phase !== 'results') return null;
  const button = world.page.getByRole('button', { name: /^fly on/i });
  await button.waitFor({ timeout: 10000 });
  // The card alone (the HUD's score is on screen behind it, not on the card).
  const text = await button.locator('..').innerText();
  if (out) await world.shot(out);
  await button.click();
  return text;
}

async function tryAgainIfDowned(page, { phase }) {
  if (phase !== 'downed') return 0;
  const gentler = page.getByRole('button', { name: /gentler/i });
  if (await gentler.count()) await gentler.click();
  else await page.getByRole('button', { name: /^try again$/i }).click();
  return 1;
}

/** The first wind-up well under way (#279), its marks half filled: saved to `out`. */
async function lookForWindUp(world, { windUps }, out) {
  if (!windUps.some(({ progress }) => progress > 0.5)) return false;
  if (out) await world.shot(out);
  return true;
}

/**
 * A tally of what flew by: the waves in order, and the most pods, bubbles,
 * soft and spiky shots on the field at once, the fullest a searchlight's
 * "?" got, and the most tractor beams on at once (never more than one).
 */
/** The power-ups whose time left jumped up since `before` (picked up): none the first time. */
const risen = (on, before) => (before ? Object.keys(on).filter((kind) => on[kind] > before[kind] + 0.05) : []);

/**
 * A tally of the power-ups: each one picked up, in order; the kinds seen
 * dropping; the most drops on the field at once.
 */
function powerUpsSeen() {
  const picked = [];
  const dropped = new Set();
  let on = null;
  let most = 0;
  return {
    picked,
    dropped,
    most: () => most,
    note({ powerUps }) {
      picked.push(...risen(powerUps.on, on));
      on = powerUps.on;
      powerUps.drops.forEach(({ kind }) => dropped.add(kind));
      most = Math.max(most, powerUps.drops.length);
    }
  };
}

function flownBy() {
  const waves = [];
  const stages = [];
  const most = {
    pods: 0,
    bubbles: 0,
    soft: 0,
    spiky: 0,
    thrown: 0,
    windUps: 0,
    meter: 0,
    beams: 0,
    drops: 0,
    launched: 0,
    bossesOut: [],
    // The mothership (#243): how far round the camera got, whether it was ever caught mid-swing,
    // the most beams on at once, the most of its small wave out, pods it scooped, and whether every emitter went dark.
    side: 0,
    swinging: false,
    motherBeams: 0,
    smallWave: 0,
    podsScooped: 0,
    emittersDark: false
  };
  const powerUps = powerUpsSeen();
  return {
    waves,
    stages,
    most,
    picked: powerUps.picked,
    dropped: powerUps.dropped,
    note(state) {
      powerUps.note(state);
      most.drops = powerUps.most();
      if (waves.at(-1) !== state.wave) waves.push(state.wave);
      if (stages.at(-1) !== state.stage) stages.push(state.stage);
      if (state.boss?.out !== null && state.boss && !most.bossesOut.includes(state.boss.name))
        most.bossesOut.push(state.boss.name);
      most.launched = Math.max(most.launched, state.boss?.launched.length ?? 0);
      most.pods = Math.max(most.pods, state.pods.filter(Boolean).length);
      most.bubbles = Math.max(most.bubbles, state.bubbles.length);
      most.soft = Math.max(most.soft, state.bolts.length);
      most.spiky = Math.max(most.spiky, state.spikes.length);
      most.thrown = Math.max(most.thrown, state.thrown.length);
      most.windUps = Math.max(most.windUps, state.windUps.length);
      most.meter = Math.max(most.meter, ...state.searchlights.map(({ alert }) => alert), 0);
      most.beams = Math.max(most.beams, state.searchlights.filter(({ beaming }) => beaming).length);
      most.side = Math.max(most.side, state.side);
      most.swinging ||= state.side > 0.01 && state.side < 0.99;
      const { mothership } = state;
      if (mothership) {
        most.motherBeams = Math.max(most.motherBeams, mothership.beams.filter(({ on }) => on).length);
        most.smallWave = Math.max(most.smallWave, mothership.launched.length);
        most.podsScooped = Math.max(most.podsScooped, mothership.podsScooped);
        most.emittersDark ||= mothership.lit === 0 && mothership.out !== null;
      }
    },
    /** Soft fire and hard (spiky shots, or things thrown, #279) out in the open together. */
    bothKinds: (state) => state.bolts.some(inTheOpen) && [...state.spikes, ...state.thrown].some(inTheOpen)
  };
}

/**
 * The first saucer knocked out (#277): each of `snaps` not yet taken is saved
 * (to its `out`) once the knock-out is `after` to `until` seconds old: one as
 * it goes, one as its pilot's bubble drifts off.
 */
/**
 * The mothership's fight (#243), side-on: each of `snaps` not yet taken is
 * saved (to its `out`) the first time `when` says so of the state.
 */
async function snapMothership(world, state, snaps) {
  if (!state.mothership || state.side < 1) return;
  for (const snap of snaps.filter((each) => !each.taken && each.when(state))) {
    snap.taken = true;
    await world.shot(snap.out);
  }
}

async function snapKnockOut(world, { saucers, t }, snaps) {
  const out = saucers.find((saucer) => saucer.out !== null);
  if (!out) return;
  const due = snaps.filter((snap) => !snap.taken && t - out.out >= snap.after && t - out.out < snap.until);
  for (const snap of due) {
    snap.taken = true;
    await world.shot(snap.out);
  }
}

/**
 * Fly every wave out: every tenth of a second, steer under the nearest drone
 * over the field or saucer (the arrow keys, or with `touch` a drag), until
 * the story stop. Downed, click Try again. Notes what flew by: the waves, the
 * most pods, bubbles, soft and spiky shots on the field at once; with `grey`,
 * saves a greyscale shot the first time both kinds of shot are, out in the open;
 * `meterShown`: a searchlight's "?" showed on screen (with `meter`, saved as a shot).
 */
/**
 * Weapons (#278): with two or more his, 1 picks the stun blaster and E steps
 * to the next one he has. Whether both took (and the slot it was back on).
 */
async function trySwitching(page) {
  const press = (code) =>
    page.evaluate((code) => {
      window.dispatchEvent(new KeyboardEvent('keydown', { code }));
      window.dispatchEvent(new KeyboardEvent('keyup', { code }));
      return window.__flightDebug.step(0.05).weapons.held;
    }, code);
  const first = await press('Digit1');
  const next = await press('KeyE');
  return first === 'stun' && next !== 'stun';
}

/**
 * Watches the weapons as he flies (#278): the most he had at once; once he
 * has two, on keys, whether switching took (null until then, and on touch);
 * with `weapon`, a shot of the field the first time another weapon fires.
 */
function watchWeapons(world, { touch, weapon }) {
  const arms = { most: 0, switched: null, shown: !weapon, since: null };
  arms.note = async (state) => {
    arms.most = Math.max(arms.most, Object.values(state.weapons.levels).filter((level) => level > 0).length);
    if (arms.most > 1 && arms.switched === null && !touch) arms.switched = await trySwitching(world.page);
    if (arms.shown || state.weapons.held === 'stun') return void (arms.since = null);
    // A moment after he switched: what's in the air is the new weapon's.
    arms.since ??= state.t;
    if (state.t - arms.since < 0.8 || state.t < arms.since) return;
    arms.shown = true;
    await world.shot(weapon);
  };
  return arms;
}

export async function flyHome(
  world,
  {
    touch = false,
    max = MAX_SECONDS,
    grey,
    meter,
    knockOut,
    bubble,
    windUp,
    weapon,
    results,
    fight = {},
    earth = {}
  } = {}
) {
  const { page } = world;
  const fightSnaps = [
    { out: fight.showing, when: ({ mothership }) => mothership.phase === 'warn' && mothership.beams.length > 0 },
    { out: fight.beams, when: ({ mothership }) => mothership.beams.some(({ on }) => on) && mothership.lit < 4 },
    { out: fight.wave, when: ({ mothership }) => mothership.launched.length >= 2 },
    { out: fight.away, when: ({ mothership, t }) => mothership.out !== null && t - mothership.out > 1 }
  ].filter(({ out }) => out);
  const snaps = [
    { out: knockOut, after: 0, until: 0.12 },
    { out: bubble, after: 0.7, until: Infinity }
  ].filter(({ out }) => out);
  const finger = triggerFinger();
  // A touch screen auto-fires; on keys, Space is held the way a player would.
  const steer = touch ? dragStep : (page, way, state) => keyStep(page, way, finger(state), 0.1, state.side);
  let downs = 0;
  const tally = flownBy();
  let greyed = !grey;
  let meterShown = false;
  let windUpShown = false;
  const arms = watchWeapons(world, { touch, weapon });
  const home = watchEarth(world, earth);
  const cards = [];
  // Esc in the fight (#244), once the camera's side-on.
  let pausedSideOn = null;
  let state = await page.evaluate(() => window.__flightDebug.state());
  for (let t = 0; t < max && state.phase !== 'cleared'; t += 0.1) {
    downs += await tryAgainIfDowned(page, state);
    // Noted before the card is read: the set-piece's last moment (a big ship knocked out) is on it.
    tally.note(state);
    const card = await flyOnIfDone(world, state, cards.length ? null : results);
    if (card !== null) {
      cards.push(card);
      state = await page.evaluate(() => window.__flightDebug.state());
    }
    if (!greyed && tally.bothKinds(state)) {
      greyed = true;
      await greyShot(world, grey);
    }
    if (!meterShown) meterShown = await lookForMeter(world, state, meter);
    if (!windUpShown) windUpShown = await lookForWindUp(world, state, windUp);
    await snapKnockOut(world, state, snaps);
    await snapMothership(world, state, fightSnaps);
    if (pausedSideOn === null && state.mothership && state.side === 1 && state.phase === 'flying')
      pausedSideOn = await pauseAndResume(world);
    await arms.note(state);
    await home.note(state);
    state = await steer(page, wayToNearest(state, LEANS[downs % LEANS.length]), state);
  }
  await keyStep(page, 0);
  return {
    state,
    downs,
    waves: tally.waves,
    stages: tally.stages,
    cards,
    most: tally.most,
    picked: tally.picked,
    dropped: [...tally.dropped],
    greyed: greyed && !!grey,
    meterShown,
    windUpShown,
    weapons: arms.most,
    switched: arms.switched,
    weaponShown: arms.shown && !!weapon,
    gentle: state.gentle,
    pausedSideOn,
    earth: { ...home.seen, shots: home.taken() }
  };
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const touch = process.argv.includes('--touch');
  const reduced = process.argv.includes('--reduced');
  const server = await ensureDevServer();
  let browser;
  try {
    browser = await launch();
    const world = await openRealWorld(browser, {
      query: '?armed=1',
      context: {
        ...(touch ? { hasTouch: true, isMobile: true } : {}),
        ...(reduced ? { reducedMotion: 'reduce' } : {})
      }
    });
    await sitInThePilotSeat(world);
    // Esc as it starts (#244): the pause card, the clock held, Keep going.
    const pausedFlying = await pauseAndResume(world);
    const start = await world.page.evaluate(() => window.__flightDebug.state());
    const canvases = await world.page.getByTestId('real-world').locator('canvas').count();
    const temp = process.env.TEMP ?? process.env.TMPDIR ?? '/tmp';
    const powerUpShot = path.join(temp, 'flight-power-ups.jpg');
    const powerUpGrey = path.join(temp, 'flight-power-ups-grey.jpg');
    const letGo = await lookAtPowerUps(world, powerUpShot, powerUpGrey);
    // On keys, hold Space until it overheats (#276), first, while nothing much has shot back yet.
    const heat = touch ? null : await overheat(world);
    // Hit at least once, to see the jolt: a roll normally, none under reduced motion.
    // Sitting still, the blaster fires only on a touch screen (#276).
    const hit = await takeAHit(world);
    const grey = path.join(temp, 'flight-shots-grey.jpg');
    const meter = path.join(temp, 'flight-searchlight.jpg');
    const knockOut = path.join(temp, 'flight-knock-out.jpg');
    const bubble = path.join(temp, 'flight-bubble.jpg');
    const windUp = path.join(temp, 'flight-wind-up.jpg');
    const weapon = path.join(temp, 'flight-weapon.jpg');
    const results = path.join(temp, 'flight-results.jpg');
    const fight = Object.fromEntries(
      ['showing', 'beams', 'wave', 'away'].map((name) => [name, path.join(temp, `flight-mothership-${name}.jpg`)])
    );
    const earthShots = Object.fromEntries(
      ['first', 'mid', 'side'].map((name) => [name, path.join(temp, `flight-earth-${name}.jpg`)])
    );
    const flown = await flyHome(world, {
      touch,
      grey,
      meter,
      knockOut,
      bubble,
      windUp,
      weapon,
      results,
      fight,
      earth: earthShots
    });
    const { state, downs, waves, stages, cards, most, picked, dropped, greyed, meterShown, windUpShown, gentle } =
      flown;
    // The dive home (#317): Earth comes on, the dive, warm white, then the story stop.
    const diveShot = path.join(temp, 'flight-earth-dive.jpg');
    const ending = state.phase === 'cleared' ? await watchTheEnding(world, diveShot) : null;
    // Earth in view fades on warm white (no card) and the homecoming takes over (#318).
    const white = world.page.getByTestId('fade-to-white');
    const onWhite = ending?.storyStop
      ? await white.evaluate((el) => ({
          background: getComputedStyle(el).backgroundColor,
          text: el.textContent,
          alert: !!document.querySelector('[role="alert"]')
        }))
      : null;
    const home = ending?.storyStop ? world.page.getByTestId('homecoming') : null;
    await home?.waitFor({ timeout: 15000 });
    const out = path.join(temp, 'flight-smoke.jpg');
    await world.shot(out);
    // Named, so a failed run says which part failed.
    const checks = {
      flying: start.phase === 'flying',
      oneCanvas: canvases === 1,
      cleared: state.phase === 'cleared',
      // Earth on the way (#317): not before the relay station, never shrinking, full size by the end; three shots.
      earthNotEarly: !flown.earth.early,
      earthGrows: !flown.earth.shrank && flown.earth.most > 0.9,
      earthShots: flown.earth.shots === 3,
      // The dive home (#317): Earth came on, the dive, the white, in order, all the way; the story stop holding
      // on warm white with no card into the homecoming (#318); Esc paused it cleanly on the way.
      earthInView: ending?.storyStop === 'earthInView',
      dived: !!ending?.dived && !!ending?.inOrder && ending.approach === 1 && ending.white === 1,
      onWhite: onWhite?.background === 'rgb(251, 243, 228)' && onWhite.text === '' && !onWhite.alert,
      homecoming: !!home && (await home.isVisible()),
      // Esc pauses and resumes cleanly (#244): flying, side-on in the mothership's fight, and in the ending.
      pausedFlying,
      pausedSideOn: flown.pausedSideOn === true,
      pausedEnding: !!ending?.paused,
      // Every stage in order, a results card after each but the last, stats only (#280).
      stages: stages.join() === '0,1,2,3',
      resultsCards: cards.length === 3,
      statsOnly: cards.every((card) => /knock-outs/i.test(card) && /hits taken/i.test(card) && !/score/i.test(card)),
      bossesOut: most.bossesOut.join() === 'carrier,core',
      // The mothership (#243): its beams on, a small wave out, every emitter dark and it turned away;
      // the camera side-on, swinging round normally, cutting under reduced motion.
      motherBeams: most.motherBeams > 0,
      smallWave: most.smallWave > 0,
      emittersDark: most.emittersDark,
      sideOn: most.side === 1,
      swingOrCut: reduced ? !most.swinging : most.swinging,
      podsScooped: most.podsScooped > 0,
      launched: most.launched > 0,
      searchlightsOut: state.searchlightsLeft === 0,
      meterFilled: most.meter > 0.3,
      beamedOnce: most.beams === 1,
      meterShown,
      saucersOut: state.saucersLeft === 0,
      crewFled: state.outcome.crewFled,
      pods: most.pods > 0,
      bubbles: most.bubbles > 0,
      softShots: most.soft > 0,
      spikyShots: most.spiky > 0,
      thrown: most.thrown > 0,
      windUps: most.windUps > 0 && windUpShown,
      // Downed once, the gentler fire was taken (#279).
      gentlerTaken: downs === 0 || gentle,
      greyed,
      letGoAll: letGo === 4,
      pickedUp: picked.length > 0,
      hit: hit.hit,
      roll: reduced ? hit.roll === 0 : hit.roll > 0,
      fireButton: touch ? hit.shots > 0 : hit.shots === 0,
      overheated: touch || (heat.locked && heat.firedAgain),
      scored: state.score > 0,
      // A weapon picked up on the way (#278), and on keys, 1 and E switch.
      weaponPickedUp: flown.weapons > 1,
      switched: touch || flown.switched === true,
      noErrors: world.errors.length === 0
    };
    const failed = Object.keys(checks).filter((name) => !checks[name]);
    const ok = failed.length === 0;
    console.log(
      JSON.stringify({
        ok,
        failed,
        canvases,
        phase: state.phase,
        seconds: Math.round(state.t),
        waves,
        stages,
        cards: cards.length,
        saucersLeft: state.saucersLeft,
        crewFled: state.outcome.crewFled,
        most,
        picked,
        dropped,
        downs,
        hit,
        heat,
        score: state.score,
        errors: world.errors,
        knockOut,
        bubble,
        screenshot: out,
        grey: greyed ? grey : null,
        searchlight: meterShown ? meter : null,
        windUp: windUpShown ? windUp : null,
        gentle,
        weapons: { most: flown.weapons, switched: flown.switched, final: state.weapons },
        weapon: flown.weaponShown ? weapon : null,
        results: cards.length ? results : null,
        mothership: fight,
        ending,
        onWhite,
        earth: { ...flown.earth, shots: earthShots, dive: ending?.dived ? diveShot : null },
        powerUps: [powerUpShot, powerUpGrey]
      })
    );
    process.exitCode = ok ? 0 : 1;
  } finally {
    await browser?.close();
    server.stop();
  }
}
