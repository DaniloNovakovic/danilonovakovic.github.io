// Headless browser checks for the real world (ADR-0007), on top of `window.__realWorldDebug`.
// See docs/runtime-modes.md ("Real World Debug Hook"). Run directly for a smoke check:
//
//   node scripts/real-world-check.mjs            # boots ?armed=1, fires once, saves a clipped JPEG
//
// Or import `openRealWorld` from a scratch script and write only the steps for your slice.
import { spawn } from 'node:child_process';
import { createServer } from 'node:net';
import { fileURLToPath } from 'node:url';
import path from 'node:path';
import { chromium } from 'playwright-core';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
/**
 * The dev server. Unset, `ensureDevServer` starts this checkout's own on a free port, so parallel
 * worktrees never test each other's code; `RW_ORIGIN` reuses a server already up (or starts one there).
 */
let devOrigin = process.env.RW_ORIGIN;

/** A port nothing is listening on right now. */
const freePort = () =>
  new Promise((resolve, reject) => {
    const probe = createServer();
    probe.once('error', reject);
    probe.listen(0, '127.0.0.1', () => {
      const { port } = probe.address();
      probe.close(() => resolve(port));
    });
  });

const reachable = async (url) => {
  try {
    return (await fetch(url)).ok;
  } catch {
    return false;
  }
};

/** Poll `origin` every quarter second for up to 30 s; true once it answers. */
async function cameUp(origin) {
  for (let i = 0; i < 120; i++) {
    if (await reachable(origin)) return true;
    await new Promise((r) => setTimeout(r, 250));
  }
  return false;
}

/**
 * The dev server: `RW_ORIGIN`'s if it is up, else one started here (on a free port when
 * `RW_ORIGIN` is unset). Vite runs directly (no pnpm wrapper), so `stop()` ends it;
 * a wrapper's kill leaves vite holding the port on Windows.
 */
export async function ensureDevServer() {
  if (devOrigin && (await reachable(devOrigin))) return { origin: devOrigin, stop() {} };
  devOrigin ??= `http://localhost:${await freePort()}`;
  return startDevServer(devOrigin);
}

/** Vite on `origin`'s port, once it answers; `stop()` ends it. */
async function startDevServer(origin) {
  const port = new URL(origin).port || '5173';
  const vite = spawn(
    process.execPath,
    [path.join(ROOT, 'node_modules/vite/bin/vite.js'), '--strictPort', '--port', port],
    {
      cwd: ROOT,
      stdio: 'ignore'
    }
  );
  if (await cameUp(origin)) return { origin, stop: () => vite.kill() };
  vite.kill();
  throw new Error(`dev server didn't come up at ${origin}`);
}

/** Headless, never fullscreen: Playwright's own Chromium if installed, else Edge, else Chrome. */
export async function launch() {
  for (const channel of [undefined, 'msedge', 'chrome']) {
    try {
      return await chromium.launch({ headless: true, ...(channel ? { channel } : {}) });
    } catch {
      // Try the next browser.
    }
  }
  throw new Error('no Chromium found: install Edge or Chrome, or run `npx playwright install chromium`');
}

/**
 * A fresh page at the checks' view size (`options` are Playwright context options), driven as
 * webdriver, collecting uncaught page errors.
 */
export async function openCheckPage(browser, options = {}) {
  const context = await browser.newContext({ viewport: { width: 960, height: 600 }, ...options });
  // Under webdriver the game never pauses for the pointer lock, a click acts, and the wake skips its rise.
  await context.addInitScript(() => Object.defineProperty(Navigator.prototype, 'webdriver', { get: () => true }));
  const page = await context.newPage();
  const errors = [];
  page.on('pageerror', (e) => errors.push(e.message));
  return { context, page, errors };
}

/**
 * Open the real world at `query` (e.g. `?armed=1`, `?rw=deck&at=13.5,35.4`),
 * click Wake up, and freeze the game clock: nothing moves until `step()`.
 * `context` takes Playwright context options: `{ hasTouch: true, isMobile: true }`, `{ reducedMotion: 'reduce' }`.
 */
export async function openRealWorld(
  browser,
  { origin = devOrigin ?? 'http://localhost:5173', query = '?armed=1', context: options = {} } = {}
) {
  const { context, page, errors } = await openCheckPage(browser, options);
  const params = new URLSearchParams(query.replace(/^\?/, ''));
  params.set('mode', 'interactive');
  params.set('oob', 'unplugged');
  await page.goto(`${origin}/?${params}`);
  await page.getByRole('button', { name: /wake up/i }).click();
  await page.waitForFunction(() => !!window.__realWorldDebug, null, { timeout: 30000 });
  await page.evaluate(() => window.__realWorldDebug.pause());

  const rw = (fn, arg) => page.evaluate(fn, arg);
  return {
    page,
    context,
    /** Uncaught page errors so far. */
    errors,
    state: () => rw(() => window.__realWorldDebug.state()),
    step: (seconds) => rw((s) => window.__realWorldDebug.step(s), seconds),
    /** What a frame costs to draw here: median ms, draw calls, triangles, meshes, lights. */
    renderStats: (frames) => rw((f) => window.__realWorldDebug.renderStats(f ?? undefined), frames ?? null),
    /** `floor` ('deck' or 'upper') moves Danilo onto that floor first: 'upper' is the research floor round the lab. */
    teleport: (x, z, yaw, pitch, floor) =>
      rw(
        ([x, z, yaw, pitch, floor]) =>
          window.__realWorldDebug.teleport(x, z, yaw ?? undefined, pitch ?? undefined, floor ?? undefined),
        [x, z, yaw ?? null, pitch ?? null, floor ?? null]
      ),
    /** Stand at (x, z) and aim the crosshair at guard `i`'s chest; one frame on. */
    aimAt: (i, x, z) =>
      rw(
        ([i, x, z]) => {
          const rw = window.__realWorldDebug;
          const g = rw.state().guards[i];
          const dx = g.x - x;
          const dz = g.z - z;
          rw.teleport(x, z, Math.atan2(-dx, -dz), Math.atan2(1.25 - 1.6, Math.hypot(dx, dz)));
          return rw.step(1 / 60);
        },
        [i, x, z]
      ),
    /** Hold the action key (E) for `seconds` of game time: pry, wake, press, hack. */
    hold: (seconds) =>
      rw((s) => {
        window.dispatchEvent(new KeyboardEvent('keydown', { code: 'KeyE' }));
        window.__realWorldDebug.step(s);
        window.dispatchEvent(new KeyboardEvent('keyup', { code: 'KeyE' }));
        return window.__realWorldDebug.step(1 / 60);
      }, seconds),
    /** A click in the middle of the view: fires, armed on the deck. */
    click: () =>
      page
        .getByTestId('real-world')
        .locator('canvas')
        .click({ position: { x: 480, y: 300 } }),
    /** Step until `cond` (a JS expression over the state `s`) holds, up to `max` seconds or caught. */
    waitFor: (cond, max = 60) =>
      rw(
        ([cond, max]) => {
          const rw = window.__realWorldDebug;
          const test = new Function('s', `return (${cond});`);
          let s = rw.state();
          for (let t = 0; t < max && !test(s) && !s.caught; t += 0.25) s = rw.step(0.25);
          return s;
        },
        [cond, max]
      ),
    /** A clipped JPEG (never a full-page PNG). */
    shot: (file, clip = { x: 0, y: 0, width: 960, height: 600 }) =>
      page.screenshot({ path: file, type: 'jpeg', quality: 70, clip })
  };
}

// Smoke check: armed at the cage, one shot into the dark heats the gun a pip.
if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const server = await ensureDevServer();
  let browser;
  try {
    browser = await launch();
    const world = await openRealWorld(browser);
    const before = await world.state();
    await world.click();
    const after = await world.step(0.05);
    const out = path.join(process.env.TEMP ?? process.env.TMPDIR ?? '/tmp', 'real-world-smoke.jpg');
    await world.shot(out, { x: 480, y: 300, width: 480, height: 300 });
    const ok = before.armed && !before.waking && after.charge.pips === 1 && world.errors.length === 0;
    console.log(
      JSON.stringify({
        ok,
        armed: before.armed,
        waking: before.waking,
        pips: after.charge.pips,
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
