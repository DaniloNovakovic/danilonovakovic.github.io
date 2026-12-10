// Headless smoke check for Flight Home (OB5, #239), on top of `window.__flightDebug`.
// See docs/runtime-modes.md ("Flight Debug Hook"). Run directly:
//
//   node scripts/flight-check.mjs              # keys steer
//   node scripts/flight-check.mjs --touch      # a touch screen: drags steer
//   node scripts/flight-check.mjs --reduced    # reduced motion: a hit doesn't roll the view
//
// It wakes armed on the ship, sits in the pilot seat (the pilot staged stunned and
// tipped out), waits for the flight to boot in the ship's place, sits still until a bolt lands
// (the view jolts, except under reduced motion), then steps the wave,
// steering under the nearest drone, until it clears (Try again if downed), and saves a clipped JPEG.
import { fileURLToPath } from 'node:url';
import path from 'node:path';
import { ensureDevServer, launch, openRealWorld } from './real-world-check.mjs';

/** The pilot, in the deck's `guards` order, and where a tipped-out one lies. */
const PILOT = 4;
const TIPPED = { x: 61.6, z: 52 };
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

/** Sit in the pilot seat: stun the pilot out of it, step up, press E, and let the ship hand over. */
export async function sitInThePilotSeat(world) {
  const { page } = world;
  await page.evaluate(
    ([pilot, tipped]) => window.__realWorldDebug.stage({ breakTime: null, stunned: { [pilot]: tipped } }),
    [PILOT, TIPPED]
  );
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

/** Which way to steer to get under the nearest drone over the field: -1, 0 or 1. */
function wayToNearest({ drones, ship }) {
  const over = drones.filter((drone) => drone && drone.popped === null && Math.abs(drone.x) < 7.5);
  if (!over.length) return 0;
  const nearest = over.reduce((best, drone) => (Math.abs(drone.x - ship.x) < Math.abs(best.x - ship.x) ? drone : best));
  const dx = nearest.x - ship.x;
  return Math.abs(dx) < 0.25 ? 0 : Math.sign(dx);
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

/**
 * Fly the wave out: every tenth of a second, steer under the nearest drone over
 * the field (the arrow keys, or with `touch` a drag), until it clears. Downed, click Try again.
 */
export async function flyTheWave(world, { touch = false, max = MAX_SECONDS } = {}) {
  const { page } = world;
  const steer = touch ? dragStep : keyStep;
  let downs = 0;
  let state = await page.evaluate(() => window.__flightDebug.state());
  for (let t = 0; t < max && state.phase !== 'cleared'; t += 0.1) {
    if (state.phase === 'downed') {
      downs += 1;
      await page.getByRole('button', { name: /try again/i }).click();
    }
    state = await steer(page, wayToNearest(state));
  }
  await keyStep(page, 0);
  return { state, downs };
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
    // Hit at least once, to see the jolt: a roll normally, none under reduced motion.
    const hit = await takeAHit(world);
    const { state, downs } = await flyTheWave(world, { touch });
    // The story beat, then the card.
    if (state.phase === 'cleared') await world.page.getByText(/to be continued/i).waitFor({ timeout: 10000 });
    const out = path.join(process.env.TEMP ?? process.env.TMPDIR ?? '/tmp', 'flight-smoke.jpg');
    await world.shot(out);
    const ok =
      start.phase === 'flying' &&
      canvases === 1 &&
      state.phase === 'cleared' &&
      state.dronesLeft === 0 &&
      hit.hit &&
      (reduced ? hit.roll === 0 : hit.roll > 0) &&
      world.errors.length === 0;
    console.log(
      JSON.stringify({
        ok,
        canvases,
        phase: state.phase,
        seconds: Math.round(state.t),
        dronesLeft: state.dronesLeft,
        downs,
        hit,
        errors: world.errors,
        screenshot: out
      })
    );
    process.exitCode = ok ? 0 : 1;
  } finally {
    await browser?.close();
    server.stop();
  }
}
