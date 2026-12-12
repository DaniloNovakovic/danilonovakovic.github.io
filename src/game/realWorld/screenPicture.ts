import type { Camera } from '@/game/core/realWorld';

/**
 * What a screen shows (#202), as plain data, and drawing it on its canvas:
 * a title bar, a feed per camera (a terminal that turns them off), the
 * choices, a hint, and the pointer. `deckScreens` builds the picture from
 * the core's `Escape`; this only draws it.
 */

/** The screen's picture, in its own pixels (4:3, as the glass is). */
export const SCREEN_W = 640;
export const SCREEN_H = 480;

export interface Rect {
  x: number;
  y: number;
  w: number;
  h: number;
}

export const isInside = ({ x, y, w, h }: Rect, px: number, py: number) =>
  px >= x && px <= x + w && py >= y && py <= y + h;

/** Where things go: back in the title bar's corner, a feed per camera along the top (`feeds` of them), then `choices` big buttons. */
export function screenLayout(feeds: number, choices: number) {
  const gap = 16;
  const w = (SCREEN_W - 48 - gap * (feeds - 1)) / feeds;
  const feedRects = Array.from({ length: feeds }, (_, i): Rect => ({ x: 24 + i * (w + gap), y: 62, w, h: 150 }));
  const top = feeds ? 250 : 130;
  const buttons = Array.from({ length: choices }, (_, i): Rect => ({
    x: 24,
    y: top + i * 68,
    w: SCREEN_W - 48,
    h: 58
  }));
  const back: Rect = { x: SCREEN_W - 180, y: 0, w: 180, h: 44 };
  return { back, feeds: feedRects, buttons };
}

/**
 * The keys' highlight (#202): a screen's stops are its choices, then BACK
 * (index `pickable.length`). From stop `from`, one `by` along, wrapping round,
 * passing over choices there's nothing to pick on; BACK is always a stop.
 */
export function nextStop(pickable: readonly boolean[], from: number, by: 1 | -1): number {
  const stops = pickable.length + 1;
  let at = from;
  do at = (at + by + stops) % stops;
  while (at < pickable.length && !pickable[at]);
  return at;
}

/** Where the highlight starts on stepping up: the first choice there to pick, else BACK. */
export const firstStop = (pickable: readonly boolean[]) => nextStop(pickable, pickable.length, 1);

export interface FeedPicture {
  state: Camera['state'];
  /** Under the feed: the camera's name and state (and how long it's off for). */
  label: string;
  /** Over a feed with no picture: why. */
  word: string;
}

export interface ChoicePicture {
  /** The thing it switches ("SIDE DOOR"). */
  label: string;
  /** Down its right side: how it stands ("LOCKED", "OFF 27s"), or why it can't be picked ("ON ALERT"). */
  reading: string;
  /** Picking it does something now; otherwise it's dimmed. */
  pickable: boolean;
  /** The reading is a warning (break time while the ship is on alert): red. */
  alert: boolean;
  /** Highlighted: under the pointer, or picked out with the arrow keys. */
  selected: boolean;
}

export interface ScreenPicture {
  title: string;
  /** The back button in the title bar's corner: its word, and whether the pointer is over it. */
  back: { label: string; selected: boolean };
  feeds: FeedPicture[];
  choices: ChoicePicture[];
  hint: string;
  /** A screen to read, not to pick on (the logger, #233): its lines, under the title. */
  lines?: readonly string[];
  /** The pointer, in the screen's pixels (desktop); null for none. */
  pointer: { x: number; y: number } | null;
}

const INK = { bg: '#0b1a17', text: '#9fe8c8', dim: '#4f7d6d', pink: '#ff9fbf', alert: '#ff5a6e', dark: '#05100d' };

function drawTitle(g: CanvasRenderingContext2D, title: string, back: Rect, { label, selected }: ScreenPicture['back']) {
  g.fillStyle = INK.text;
  g.fillRect(0, 0, SCREEN_W, 44);
  g.fillStyle = INK.bg;
  g.font = 'bold 22px monospace';
  g.textAlign = 'left';
  g.fillText(title, 24, 23);
  // Back: a dark tab in the corner, pink while highlighted.
  g.fillStyle = selected ? INK.pink : INK.bg;
  g.fillRect(back.x, back.y, back.w, back.h);
  g.fillStyle = selected ? INK.bg : INK.text;
  g.textAlign = 'center';
  g.fillText(label, back.x + back.w / 2, back.y + back.h / 2 + 1);
}

/** No picture: static, and the word why. */
function drawNoSignal(g: CanvasRenderingContext2D, rect: Rect, word: string) {
  g.fillStyle = INK.dim;
  for (let s = 0; s < 40; s++)
    g.fillRect(rect.x + 8 + ((s * 73) % (rect.w - 16)), rect.y + 8 + ((s * 37) % (rect.h - 16)), 6, 2);
  g.fillStyle = INK.text;
  g.font = 'bold 20px monospace';
  g.textAlign = 'center';
  g.fillText(word, rect.x + rect.w / 2, rect.y + rect.h / 2);
}

/** A feed's frame (red while it's making Danilo out); its live picture is a plane laid over it. */
function drawFeed(g: CanvasRenderingContext2D, rect: Rect, feed: FeedPicture) {
  const tracking = feed.state === 'noticing';
  g.fillStyle = INK.dark;
  g.fillRect(rect.x, rect.y, rect.w, rect.h);
  g.strokeStyle = tracking ? INK.alert : INK.dim;
  g.lineWidth = 4;
  g.strokeRect(rect.x + 2, rect.y + 2, rect.w - 4, rect.h - 4);
  if (feed.state === 'hacked' || feed.state === 'dead') drawNoSignal(g, rect, feed.word);
  g.textAlign = 'left';
  g.font = 'bold 16px monospace';
  g.fillStyle = tracking ? INK.alert : INK.text;
  g.fillText(feed.label, rect.x, rect.y + rect.h + 18);
}

/** A switch: its number key and label, lit while there's something to pick (pink while highlighted), else dimmed; its reading in a dark plate down the right. */
function drawChoice(g: CanvasRenderingContext2D, rect: Rect, number: number, choice: ChoicePicture) {
  const ready = choice.pickable;
  const lit = choice.selected ? INK.pink : INK.text;
  g.fillStyle = ready ? lit : INK.dark;
  g.fillRect(rect.x, rect.y, rect.w, rect.h);
  g.strokeStyle = choice.alert ? INK.alert : INK.dim;
  g.lineWidth = 3;
  g.strokeRect(rect.x + 1.5, rect.y + 1.5, rect.w - 3, rect.h - 3);
  g.fillStyle = ready ? INK.bg : INK.dim;
  g.fillRect(rect.x + 12, rect.y + 12, 34, 34);
  g.fillStyle = ready ? INK.text : INK.dark;
  g.font = 'bold 22px monospace';
  g.textAlign = 'center';
  g.fillText(String(number), rect.x + 29, rect.y + 30);
  g.textAlign = 'left';
  g.fillStyle = ready ? INK.bg : INK.dim;
  g.font = 'bold 24px monospace';
  g.fillText(choice.label, rect.x + 62, rect.y + 30);
  const plate = { x: rect.x + rect.w - 190, y: rect.y + 9, w: 178, h: rect.h - 18 };
  g.fillStyle = INK.bg;
  g.fillRect(plate.x, plate.y, plate.w, plate.h);
  g.textAlign = 'center';
  g.fillStyle = choice.alert ? INK.alert : INK.text;
  g.fillText(choice.reading, plate.x + plate.w / 2, rect.y + 30);
}

/** How many lines of a log fit under the title: the latest of them show. */
const LOG_LINES = 17;

/** A log's lines, the latest at the bottom, as a printout reads. */
function drawLines(g: CanvasRenderingContext2D, lines: readonly string[]) {
  g.textAlign = 'left';
  g.font = '19px monospace';
  g.fillStyle = INK.text;
  lines.slice(-LOG_LINES).forEach((line, i) => g.fillText(line, 24, 66 + i * 22));
}

/** The pointer: an arrow, ink-edged. */
function drawPointer(g: CanvasRenderingContext2D, { x, y }: { x: number; y: number }) {
  g.beginPath();
  g.moveTo(x, y);
  for (const [dx, dy] of [
    [0, 26],
    [7, 19],
    [12, 30],
    [17, 28],
    [12, 17],
    [21, 17]
  ])
    g.lineTo(x + dx, y + dy);
  g.closePath();
  g.fillStyle = '#f4efe2';
  g.fill();
  g.strokeStyle = INK.dark;
  g.lineWidth = 2;
  g.stroke();
}

/** Draw `picture` on `g`, laid out as `layout` says. */
export function drawScreen(
  g: CanvasRenderingContext2D,
  layout: ReturnType<typeof screenLayout>,
  picture: ScreenPicture
) {
  g.fillStyle = INK.bg;
  g.fillRect(0, 0, SCREEN_W, SCREEN_H);
  g.textBaseline = 'middle';
  drawTitle(g, picture.title, layout.back, picture.back);
  layout.feeds.forEach((rect, i) => drawFeed(g, rect, picture.feeds[i]));
  layout.buttons.forEach((rect, i) => drawChoice(g, rect, i + 1, picture.choices[i]));
  if (picture.lines) drawLines(g, picture.lines);
  g.textAlign = 'center';
  g.font = '16px monospace';
  g.fillStyle = INK.dim;
  g.fillText(picture.hint, SCREEN_W / 2, SCREEN_H - 16);
  if (picture.pointer) drawPointer(g, picture.pointer);
}
