// Headless smoke check for Flight Home (OB5, #239, #240, #241, #242), on top of `window.__flightDebug`.
// See docs/runtime-modes.md ("Flight Debug Hook"). Run directly:
//
//   node scripts/flight-check.mjs              # keys steer
//   node scripts/flight-check.mjs --touch      # a touch screen: drags steer
//   node scripts/flight-check.mjs --reduced    # reduced motion: a hit doesn't roll the view
//
// It wakes armed on the ship, stages the hull breach's end (the bridge crew fled by pod, the
// pilot seat empty), sits in it, waits for the flight to boot in the ship's place, sits still
// until a shot lands (the view jolts, except under reduced motion), lets go one of each power-up
// to save a JPEG of the four side by side (and a greyscale one: they must read apart by shape),
// then flies every wave,
// the drone sweep, the formation and the searchlights, steering under the nearest drone or
// saucer (or under a power-up drifting down near him), until the story stop (Try again if downed).
// On the way it checks at least one power-up is picked up, the fled crew's
// pods drift by, a knocked-out pilot's bubble drifts off, both kinds of shot fly, and a
// searchlight's "?" fills on screen and its tractor beam fires; it saves a greyscale
// JPEG the first time soft and spiky shots are on screen together (they must read apart
// by shape), and a clipped JPEG at the end.
import { fileURLToPath } from 'node:url';
import path from 'node:path';
import { ensureDevServer, launch, openRealWorld } from './real-world-check.mjs';

/** The bridge crew, in the deck's `guards` order (the pilot among them), who flee by pod on a hull breach. */
const CREW = [2, 3, 4, 5];
/** Beside the pilot seat, facing it (east), looking down at it. */
const BY_THE_SEAT = { x: 62.3, z: 49.5, yaw: -Math.PI / 2, pitch: -0.35 };
/**
 * Sit still until a bolt lands (aimed bolts find a parked ship), and how far
 * the view rolled meanwhile: 0 under reduced motion.
 */
export async function takeAHit(world, max = 30) {
  return world.page.evaluate((max) => {
    const flight = window.__flightDebug;
    let s = flight.state();
    let roll = 0;
    for (let t = 0; t < max && s.hurt.sinceHit === null; t += 0.05) {
      s = flight.step(0.05);
      roll = Math.max(roll, Math.abs(s.roll));
    }
    // The jolt follows the hit for a moment.
    for (let i = 0; i < 6; i++) roll = Math.max(roll, Math.abs(flight.step(0.05).roll));
    return { hit: s.hurt.sinceHit !== null, roll };
  }, max);
}

/** Give up after this much game time. */
const MAX_SECONDS = 240;

/** Sit in the pilot seat: the crew fled by pod (the seat's empty), step up, press E, and let the ship hand over. */
export async function sitInThePilotSeat(world) {
  const { page } = world;
  await page.evaluate((crew) => window.__realWorldDebug.stage({ breakTime: null, fled: crew }), CREW);
  await world.teleport(BY_THE_SEAT.x, BY_THE_SEAT.z, BY_THE_SEAT.yaw, BY_THE_SEAT.pitch);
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

/** Which way to steer to get under the lowest power-up near him, else the nearest drone over the field, or saucer: -1, 0 or 1. */
function wayToNearest(state) {
  const { drones, saucers, searchlights, ship } = state;
  const drop = dropNear(state);
  if (drop) return wayTo(drop.x, ship);
  const over = [
    ...drones.filter((drone) => drone && drone.popped === null && Math.abs(drone.x) < 7.5),
    ...saucers.filter((saucer) => saucer.out === null),
    ...searchlights.filter((light) => light.out === null)
  ];
  if (!over.length) return 0;
  const nearest = over.reduce((best, drone) => (Math.abs(drone.x - ship.x) < Math.abs(best.x - ship.x) ? drone : best));
  return wayTo(nearest.x, ship);
}

/** Hold the arrow key for `way` (none for 0), then step the flight a tenth of a second. */
const keyStep = (page, way) =>
  page.evaluate((way) => {
    const key = (type, code) => window.dispatchEvent(new KeyboardEvent(type, { code }));
    key(way > 0 ? 'keydown' : 'keyup', 'ArrowRight');
    key(way < 0 ? 'keydown' : 'keyup', 'ArrowLeft');
    return window.__flightDebug.step(0.1);
  }, way);

/** Drag a touch `way` (a little, sideways; none for 0) on the flight's host, then step a tenth of a second. */
const dragStep = (page, way) =>
  page.evaluate((way) => {
    const host = document.querySelector('[data-testid="real-world"] canvas').parentElement;
    const touch = (type, x) =>
      host.dispatchEvent(
        new PointerEvent(type, { pointerId: 7, pointerType: 'touch', clientX: x, clientY: 500, bubbles: true })
      );
    touch('pointerdown', 480);
    touch('pointermove', 480 + way * 12);
    touch('pointerup', 480 + way * 12);
    return window.__flightDebug.step(0.1);
  }, way);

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

/** Downed: click Try again (1); otherwise nothing (0). */
async function tryAgainIfDowned(page, { phase }) {
  if (phase !== 'downed') return 0;
  await page.getByRole('button', { name: /try again/i }).click();
  return 1;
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
  const most = { pods: 0, bubbles: 0, soft: 0, spiky: 0, meter: 0, beams: 0, drops: 0 };
  const powerUps = powerUpsSeen();
  return {
    waves,
    most,
    picked: powerUps.picked,
    dropped: powerUps.dropped,
    note(state) {
      powerUps.note(state);
      most.drops = powerUps.most();
      if (waves.at(-1) !== state.wave) waves.push(state.wave);
      most.pods = Math.max(most.pods, state.pods.filter(Boolean).length);
      most.bubbles = Math.max(most.bubbles, state.bubbles.length);
      most.soft = Math.max(most.soft, state.bolts.length);
      most.spiky = Math.max(most.spiky, state.spikes.length);
      most.meter = Math.max(most.meter, ...state.searchlights.map(({ alert }) => alert), 0);
      most.beams = Math.max(most.beams, state.searchlights.filter(({ beaming }) => beaming).length);
    },
    /** Both kinds of shot out in the open. */
    bothKinds: (state) => state.bolts.some(inTheOpen) && state.spikes.some(inTheOpen)
  };
}

/**
 * Fly every wave out: every tenth of a second, steer under the nearest drone
 * over the field or saucer (the arrow keys, or with `touch` a drag), until
 * the story stop. Downed, click Try again. Notes what flew by: the waves, the
 * most pods, bubbles, soft and spiky shots on the field at once; with `grey`,
 * saves a greyscale shot the first time both kinds of shot are, out in the open;
 * `meterShown`: a searchlight's "?" showed on screen (with `meter`, saved as a shot).
 */
export async function flyHome(world, { touch = false, max = MAX_SECONDS, grey, meter } = {}) {
  const { page } = world;
  const steer = touch ? dragStep : keyStep;
  let downs = 0;
  const tally = flownBy();
  let greyed = !grey;
  let meterShown = false;
  let state = await page.evaluate(() => window.__flightDebug.state());
  for (let t = 0; t < max && state.phase !== 'cleared'; t += 0.1) {
    downs += await tryAgainIfDowned(page, state);
    tally.note(state);
    if (!greyed && tally.bothKinds(state)) {
      greyed = true;
      await greyShot(world, grey);
    }
    if (!meterShown) meterShown = await lookForMeter(world, state, meter);
    state = await steer(page, wayToNearest(state));
  }
  await keyStep(page, 0);
  return {
    state,
    downs,
    waves: tally.waves,
    most: tally.most,
    picked: tally.picked,
    dropped: [...tally.dropped],
    greyed: greyed && !!grey,
    meterShown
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
    const start = await world.page.evaluate(() => window.__flightDebug.state());
    const canvases = await world.page.getByTestId('real-world').locator('canvas').count();
    const temp = process.env.TEMP ?? process.env.TMPDIR ?? '/tmp';
    const powerUpShot = path.join(temp, 'flight-power-ups.jpg');
    const powerUpGrey = path.join(temp, 'flight-power-ups-grey.jpg');
    const letGo = await lookAtPowerUps(world, powerUpShot, powerUpGrey);
    // Hit at least once, to see the jolt: a roll normally, none under reduced motion.
    const hit = await takeAHit(world);
    const grey = path.join(temp, 'flight-shots-grey.jpg');
    const meter = path.join(temp, 'flight-searchlight.jpg');
    const { state, downs, waves, most, picked, dropped, greyed, meterShown } = await flyHome(world, {
      touch,
      grey,
      meter
    });
    // The story beat, then the card.
    if (state.phase === 'cleared') await world.page.getByText(/to be continued/i).waitFor({ timeout: 10000 });
    const out = path.join(temp, 'flight-smoke.jpg');
    await world.shot(out);
    // Named, so a failed run says which part failed.
    const checks = {
      flying: start.phase === 'flying',
      oneCanvas: canvases === 1,
      cleared: state.phase === 'cleared',
      waves: waves.join() === 'droneSweep,formation,searchlight',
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
      greyed,
      letGoAll: letGo === 4,
      pickedUp: picked.length > 0,
      hit: hit.hit,
      roll: reduced ? hit.roll === 0 : hit.roll > 0,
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
        saucersLeft: state.saucersLeft,
        crewFled: state.outcome.crewFled,
        most,
        picked,
        dropped,
        downs,
        hit,
        errors: world.errors,
        screenshot: out,
        grey: greyed ? grey : null,
        searchlight: meterShown ? meter : null,
        powerUps: [powerUpShot, powerUpGrey]
      })
    );
    process.exitCode = ok ? 0 : 1;
  } finally {
    await browser?.close();
    server.stop();
  }
}
