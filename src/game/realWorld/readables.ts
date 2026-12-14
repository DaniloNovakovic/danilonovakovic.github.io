import { BoxGeometry, Group, PlaneGeometry } from 'three';
import { readSwitch, type ReadablePlan } from '@/game/core/realWorld';
import { paintedTexture } from './analysisProps';
import type { BuiltRoom } from './buildRoom';
import type { Readout } from './deckScreens';
import { mesh, noInk } from './labProps';
import { glyphs } from './laundryProps';
import { SCREEN_H, SCREEN_W, screenLayout, type ScreenPicture } from './screenPicture';
import { seededRandom } from './toon';

/**
 * Pages left open upstairs (#262, #260): the night watch's shift journal, the
 * lead's notebook. Each is an open book on whatever it was left on; aim at it
 * and Danilo leans in over the page, the same step-up as the logger's screen
 * (a `Readout`, drawn as paper instead of a screen). Read in the world, never
 * in a card. A new readable is a plan entry (`UpstairsPlan.readables`) and its
 * words (`pages` in the i18n messages); nothing here is per page.
 */

/** A page's words (#262): its heading, and its entries, each under a date in the ship's script. */
export interface PageWords {
  heading: string;
  entries: readonly string[];
}

/** The open book: a spread of two pages, 4:3 like the screens' glass, so leaning in fills the view with it. */
const SPREAD = { w: 0.4, h: 0.3 } as const;
/** How far the page stands off what it lies on: the cover's thickness under it. */
const COVER = 0.02;
const PAPER = '#f1ead8';
const PENCIL = '#2a2f4a';
const FONT = '"Segoe Print", "Bradley Hand", "Comic Sans MS", cursive';

/** Which way the page's top points, as a turn about the vertical: south (+z) is no turn. */
const TOP_TURN: Readonly<Record<ReadablePlan['top'], number>> = {
  south: 0,
  east: Math.PI / 2,
  north: Math.PI,
  west: -Math.PI / 2
};

/** `text` broken into lines no wider than `width`, in the font `g` has. */
export function wrap(g: CanvasRenderingContext2D, text: string, width: number): string[] {
  const lines: string[] = [];
  let line = '';
  for (const word of text.split(' ')) {
    const next = line ? `${line} ${word}` : word;
    if (line && g.measureText(next).width > width) {
      lines.push(line);
      line = word;
    } else line = next;
  }
  if (line) lines.push(line);
  return lines;
}

/**
 * The spread, at `scale` of the glass's pixels: paper, the gutter's shadow
 * down the middle, faint rules; the heading, then each entry under its date
 * (a squiggle of script), on down the left page and over onto the right.
 */
function drawSpread(g: CanvasRenderingContext2D, words: PageWords, seed: number, scale: number) {
  g.save();
  g.scale(scale, scale);
  const w = SCREEN_W;
  const h = SCREEN_H;
  g.fillStyle = PAPER;
  g.fillRect(0, 0, w, h);
  const gutter = g.createLinearGradient(w / 2 - 30, 0, w / 2 + 30, 0);
  gutter.addColorStop(0, 'rgba(90,70,40,0)');
  gutter.addColorStop(0.5, 'rgba(90,70,40,0.28)');
  gutter.addColorStop(1, 'rgba(90,70,40,0)');
  g.fillStyle = gutter;
  g.fillRect(w / 2 - 30, 0, 60, h);
  g.strokeStyle = 'rgba(90,120,170,0.18)';
  g.lineWidth = 1;
  const RULE = 26;
  for (let y = 70; y < h - 30; y += RULE) {
    g.beginPath();
    g.moveTo(16, y + 6);
    g.lineTo(w - 16, y + 6);
    g.stroke();
  }
  const random = seededRandom(seed);
  const pages = [
    { x: 30, width: w / 2 - 60 },
    { x: w / 2 + 28, width: w / 2 - 60 }
  ];
  let page = 0;
  let y = 70;
  /** Down a rule; off the foot of the left page, over to the top of the right. */
  const nextLine = () => {
    y += RULE;
    if (y > h - 40 && page === 0) {
      page = 1;
      y = 70;
    }
  };
  g.fillStyle = PENCIL;
  g.textBaseline = 'alphabetic';
  g.font = `bold 26px ${FONT}`;
  g.fillText(words.heading, pages[0].x, 44);
  g.font = `19px ${FONT}`;
  for (const entry of words.entries) {
    // Its date: the ship's script, nothing anyone could read as a date.
    glyphs(g, pages[page].x, y - 14, 70, 1, random);
    nextLine();
    for (const line of wrap(g, entry, pages[page].width)) {
      g.fillStyle = PENCIL;
      g.fillText(line, pages[page].x, y);
      nextLine();
    }
    y += 6;
  }
  g.restore();
}

/** Where every screen's back button is, so a click or a tap there steps back from a page too. */
const BACK_TAB = screenLayout(0, 0).back;

/** Leaned in: the spread, a paper tab to step back by, the hint along the foot, and the pointer. */
function drawLeaningIn(g: CanvasRenderingContext2D, words: PageWords, seed: number, picture: ScreenPicture) {
  drawSpread(g, words, seed, 1);
  // Back: a slip of paper tucked in at the top corner, pink while highlighted (where every screen has it).
  const tab = BACK_TAB;
  g.fillStyle = picture.back.selected ? '#ff9fbf' : '#e6dcc2';
  g.fillRect(tab.x, tab.y, tab.w, tab.h);
  g.strokeStyle = PENCIL;
  g.lineWidth = 2;
  g.strokeRect(tab.x + 1, tab.y + 1, tab.w - 2, tab.h - 2);
  g.fillStyle = PENCIL;
  g.font = 'bold 18px monospace';
  g.textAlign = 'center';
  g.textBaseline = 'middle';
  g.fillText(picture.back.label, tab.x + tab.w / 2, tab.h / 2 + 1);
  g.font = '14px monospace';
  g.fillStyle = 'rgba(42,47,74,0.6)';
  g.fillText(picture.hint, SCREEN_W / 2, SCREEN_H - 12);
  g.textAlign = 'left';
  if (picture.pointer) {
    const { x, y } = picture.pointer;
    g.fillStyle = PENCIL;
    g.beginPath();
    g.moveTo(x, y);
    g.lineTo(x, y + 22);
    g.lineTo(x + 6, y + 16);
    g.lineTo(x + 15, y + 16);
    g.closePath();
    g.fill();
  }
}

/** The open book on what it was left on: its cover, a touch bigger than the spread, and the spread on it. */
function openBook(room: BuiltRoom, plan: ReadablePlan, words: PageWords, seed: number) {
  const { kit } = room;
  const book = new Group();
  book.position.set(plan.face.x, plan.face.y - COVER, plan.face.z);
  book.rotation.y = TOP_TURN[plan.top];
  book.add(mesh(new BoxGeometry(SPREAD.w + 0.03, COVER, SPREAD.h + 0.02), kit.toon(0x3a2e4a), 0, COVER / 2 - 0.001));
  const map = paintedTexture(SCREEN_W / 2, SCREEN_H / 2, (g) => drawSpread(g, words, seed, 0.5));
  const page = noInk(mesh(new PlaneGeometry(SPREAD.w, SPREAD.h), kit.toon(0xffffff, { map }), 0, COVER + 0.001));
  // Face up, its top to the book's +z: the way whoever wrote in it sat looking.
  page.rotation.set(-Math.PI / 2, 0, Math.PI);
  book.add(page);
  room.root.add(book);
  return page;
}

/**
 * Each page in `plans`, as an open book in `room`, worded by `words` (by plan
 * id), and its step-up: a `Readout` for the screens, read as paper.
 */
export function createReadables(
  room: BuiltRoom,
  plans: readonly ReadablePlan[],
  words: Readonly<Record<string, PageWords>>
): Readout[] {
  return plans.flatMap((plan, i) => {
    const said = words[plan.id];
    if (!said) return [];
    const seed = 262 + i * 31;
    const screen = openBook(room, plan, said, seed);
    return [
      {
        id: readSwitch(plan.id),
        screen,
        lines: () => said.entries,
        paint: (g: CanvasRenderingContext2D, picture: ScreenPicture) => drawLeaningIn(g, said, seed, picture)
      }
    ];
  });
}
