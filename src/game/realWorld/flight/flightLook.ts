import type { InkLook } from '../inkPass';

/**
 * Flight Home's look (#274): **white pen on black card**. The sketchbook's
 * ink comes back inverted: everything is drawn in a warm white pen on a
 * black page, shaded the way the sketchbook shades, by hatching (light
 * parts solid, mid tones cross-hatched, dark ones single strokes or bare
 * card), and the lines boil a few times a second like hand-drawn animation.
 * Colour is a spot ink kept for what can hurt you: the enemies' shots, their
 * eyes and lenses, a searchlight as it locks on, the heat running hot.
 * Everything here is a named number, so a new landmark (#275) is drawn in
 * the same pen by giving it greys from `INK_TONES`.
 */
export const FLIGHT_INK = {
  /** The pen. */
  ink: 0xf1ead8,
  /** The ink pass: hatching, a slightly heavier, looser line than the ship's, a whisper of paper grain. */
  pass: {
    tone: 'hatch',
    line: 2.1,
    wobble: 1.6,
    paper: 0x0a090d,
    spacing: 4.5,
    levels: [0.035, 0.16, 0.62],
    spot: 0.18,
    grain: 0.008
  } satisfies InkLook,
  /** The lines (and the hatching) are redrawn this many times a second: none under reduced motion. */
  boil: 6
} as const;

/**
 * The greys a fill can be, and what the pen makes of each (after lighting):
 * `solid` white, `cross` cross-hatched, `strokes` single diagonal strokes,
 * `bare` black card with only the outline. Anything strongly coloured is
 * left as a spot colour.
 */
export const INK_TONES = {
  solid: 0xffffff,
  cross: 0xb4b4b4,
  strokes: 0x4a4a4a,
  bare: 0x141414
} as const;

/** The HUD in the same pen: handwriting, cream ink boxes on black card, a hard cream offset shadow like the sketchbook's paper cutouts. */
export const HUD_INK = {
  text: '#f1ead8',
  box: 'border-2 border-[#f1ead8] bg-black shadow-[3px_3px_0_0_#f1ead8]',
  /** The heat bar's hatching as it fills: cream, then the spot inks as it runs hot. */
  heat: { cool: '#f1ead8', warm: '#ffb067', hot: '#ff5a1f' }
} as const;
