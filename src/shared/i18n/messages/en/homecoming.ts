/**
 * The homecoming (OB6, #318), the true ending: the porch at dusk. All of it
 * is Danilo's to adjust at the playtest. No names on screen, but Cicka's in
 * the dedication; never "dream", "afterlife" or "death".
 */
export const homecomingMessages = {
  label: 'The porch at dusk',
  /** Handwritten, no voice, as the scene settles. */
  line: 'Welcome back... we missed you.',
  hintKeys: 'Space to strum along · Esc to skip',
  hintTouch: 'Tap to strum along',
  skip: 'Skip',
  thanks: 'Thank you for playing.',
  /** The handwritten credits, before the dedication. Nameless on purpose. */
  credits: [
    'Drawn, written and built by hand, a little every evening.',
    'The song: one guitar, on the porch, at dusk.',
    'Ridge: drawn from places and people loved.',
    'The ship: from a very long night.',
    'Every bug: found, stepped on, and let go.'
  ],
  dedication: ['For Cicka, who will always be on the porch.', 'And for you, the reason I always come home.']
} as const;
