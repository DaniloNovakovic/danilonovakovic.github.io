// fallow-ignore-file complexity -- a headless smoke script, run by hand (pnpm rw:home), not under unit coverage.
// Headless smoke check for the homecoming (OB6, #318), on top of `window.__flightDebug` and
// `window.__homecomingDebug`. See docs/runtime-modes.md ("Homecoming Debug Hook"). Run directly:
//
//   node scripts/homecoming-check.mjs             # from the flight's earthInView to the portfolio
//   node scripts/homecoming-check.mjs --reduced   # the same under reduced motion
//
// It wakes into the flight (`?oob=flight`), skips to its end, steps the ending through to the
// `earthInView` story stop, and watches the takeover fade to warm white and the homecoming take
// over. On the porch it jumps the homecoming's clock to its moments (the line, the song with
// Cicka settled), strums along with Space, presses Esc (to the thanks), looks at the credits
// (rolling, or fading one line at a time under reduced motion) and the dedication, and presses
// Skip to go home. It checks the true-ending flag was saved only then, the portfolio is back,
// and nothing threw. It saves a clipped JPEG of each moment to the temp folder (homecoming-*.jpg).
import { fileURLToPath } from 'node:url';
import path from 'node:path';
import { ensureDevServer, launch } from './real-world-check.mjs';

const VIEW = { width: 960, height: 600 };
const FLAG = 'out-of-bounds:true-ending';

/** Wake into the flight, skip to its end, and step the ending through to the story stop. */
async function flyToEarthInView(page, origin) {
  await page.goto(`${origin}/?mode=interactive&oob=flight`);
  await page.getByRole('button', { name: /wake up/i }).click();
  await page.waitForFunction(() => !!window.__flightDebug, null, { timeout: 30000 });
  return page.evaluate(() => {
    const flight = window.__flightDebug;
    flight.pause();
    flight.skipToEnd();
    let state = flight.state();
    for (let i = 0; i < 200 && !state.ending.storyStop; i++) state = flight.step(0.25);
    return state.ending.storyStop;
  });
}

const homecoming = (page) => ({
  state: () => page.evaluate(() => window.__homecomingDebug.state()),
  /** Jump to `t` seconds in and let a couple of frames draw it. */
  seek: async (t) => {
    await page.evaluate((t) => window.__homecomingDebug.seek(t), t);
    await page.waitForTimeout(250);
  }
});

const flagged = (page) => page.evaluate((key) => localStorage.getItem(key) === '1', FLAG);

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const reduced = process.argv.includes('--reduced');
  const suffix = reduced ? '-reduced' : '';
  const temp = process.env.TEMP ?? process.env.TMPDIR ?? '/tmp';
  const file = (name) => path.join(temp, `homecoming-${name}${suffix}.jpg`);
  const server = await ensureDevServer();
  let browser;
  try {
    browser = await launch();
    const context = await browser.newContext({ viewport: VIEW, ...(reduced ? { reducedMotion: 'reduce' } : {}) });
    // Under webdriver the takeover never asks for fullscreen or the pointer lock.
    await context.addInitScript(() => Object.defineProperty(Navigator.prototype, 'webdriver', { get: () => true }));
    const page = await context.newPage();
    const errors = [];
    page.on('pageerror', (e) => errors.push(e.message));
    const shot = (name) =>
      page.screenshot({ path: file(name), type: 'jpeg', quality: 75, clip: { x: 0, y: 0, ...VIEW } });

    const stop = await flyToEarthInView(page, server.origin);
    // To warm white, part way.
    const fade = page.getByTestId('fade-to-white');
    const faded = await fade.waitFor({ timeout: 10000 }).then(
      () => true,
      () => false
    );
    await page.waitForTimeout(900);
    await shot('fade');
    await page.getByTestId('homecoming').waitFor({ timeout: 15000 });
    await page.waitForFunction(() => !!window.__homecomingDebug, null, { timeout: 10000 });
    const realWorldGone = (await page.getByTestId('real-world').count()) === 0;
    const swaying = (await page.locator('.homecoming-sway').count()) === 1;
    const home = homecoming(page);
    // Let the porch's first paint (its watercolour filters) settle before jumping about.
    await page.waitForTimeout(1500);

    await home.seek(6);
    const welcome = await home.state();
    const wifeTurned = (await page.getByTestId('wife-turned').count()) === 1;
    await shot('welcome');

    await home.seek(20);
    const together = await home.state();
    const cickaSettled = (await page.getByTestId('cicka-settled').count()) === 1;
    await page.keyboard.press('Space');
    await page.waitForTimeout(120);
    const strummed = (await home.state()).strums === 1 && (await page.getByTestId('strum-marks').count()) === 1;
    await shot('song');

    // Esc: to the thanks.
    await page.keyboard.press('Escape');
    await page.waitForTimeout(400);
    const thanks = await home.state();
    const flagBeforeCredits = await flagged(page);
    await shot('thanks');

    await home.seek(thanks.t + 5 + 8);
    const rolling =
      (await page
        .locator('ul')
        .filter({ hasText: /every bug/i })
        .count()) === 1;
    await shot('credits');
    await home.seek(thanks.t + 5 + 22 + 2);
    await shot('dedication');
    const dedication = await page.getByText(/for cicka, who will always be on the porch/i).isVisible();

    // Skip the credits: home, with the flag.
    await page.getByRole('button', { name: /skip/i }).click();
    await page.getByTestId('homecoming').waitFor({ state: 'detached', timeout: 10000 });
    await page.waitForTimeout(500);
    await shot('home');
    const backHome =
      new URL(page.url()).searchParams.get('mode') !== 'interactive' || (await page.locator('canvas').count()) === 0;

    const checks = {
      earthInView: stop === 'earthInView',
      fadedToWhite: faded,
      realWorldGone,
      // Reduced motion: no sway, and the credits fade in one line at a time instead of rolling.
      sway: reduced ? !swaying : swaying,
      welcomeLine: welcome.line > 0.9,
      wifeTurned,
      cickaSettled,
      songPlaying: together.song,
      strummed,
      escToThanks: thanks.phase === 'thanks',
      noFlagBeforeCredits: !flagBeforeCredits,
      credits: reduced ? !rolling : rolling,
      dedication,
      flagSaved: await flagged(page),
      backHome,
      noErrors: errors.length === 0
    };
    console.log(JSON.stringify({ reduced, checks, errors, shots: temp }, null, 2));
    if (Object.values(checks).some((ok) => !ok)) process.exitCode = 1;
  } finally {
    await browser?.close();
    server.stop();
  }
}
