// Screenshot a room blockout story (Storybook, Real World → Blockout), headless.
// Needs Storybook running (`pnpm storybook`).
//
//   pnpm blockout:shot                       # list the blockout stories
//   pnpm blockout:shot draft-bridge          # the story's plan, as opened
//   pnpm blockout:shot draft-upper-deck "Lower deck"   # after picking that floor
//
// Saves to the OS temp folder and prints the path.
import path from 'node:path';
import { launch } from './real-world-check.mjs';

const STORYBOOK = 'http://localhost:6006';
const PREFIX = 'real-world-blockout--';

async function storyIds() {
  let index;
  try {
    index = await (await fetch(`${STORYBOOK}/index.json`)).json();
  } catch {
    throw new Error(`Storybook isn't up at ${STORYBOOK}: run \`pnpm storybook\` first`);
  }
  return Object.keys(index.entries)
    .filter((id) => id.startsWith(PREFIX))
    .map((id) => id.slice(PREFIX.length));
}

const [story, floor] = process.argv.slice(2);
const ids = await storyIds().catch((error) => {
  console.error(error.message);
  process.exit(1);
});
if (!story || !ids.includes(story)) {
  if (story) console.error(`no blockout story "${story}".`);
  console.log(`blockout stories: ${ids.join(', ')}`);
  process.exit(story ? 1 : 0);
}

const browser = await launch();
try {
  const page = await browser.newPage({ viewport: { width: 1500, height: 1100 } });
  await page.goto(`${STORYBOOK}/iframe.html?id=${PREFIX}${story}&viewMode=story`, { waitUntil: 'networkidle' });
  if (floor) await page.getByRole('button', { name: floor }).click();
  const out = path.join(process.env.TEMP ?? process.env.TMPDIR ?? '/tmp', `blockout-${story}.png`);
  await page.locator('svg[role=img]').screenshot({ path: out });
  console.log(out);
} finally {
  await browser.close();
}
