# Real-World Visual Card

Use this card instead of the Default Visual Card for the real world: the 3D
lab and alien ship (Out of Bounds Acts 4–5). Its style breaks from the
sketchbook on purpose, so Style Fidelity is judged against this card.

Source: pillar 3 in
[`docs/game-design/secrets/out-of-bounds.md`](../../../../docs/game-design/secrets/out-of-bounds.md)
and the alert-red exception in
[`docs/design/style-guide.md`](../../../../docs/design/style-guide.md).

- Look: chunky low-poly 3D, flat/toon shading, thick ink outlines; stylised,
  never realistic. It is the first thing in the portfolio that isn't drawn.
- Tie-back: the ink outlines keep it from reading as stock assets.
- Red: the one alert red, for danger only, never carrying meaning alone.
- Light: strip lights throw soft pools; darkness is part of stealth, so every
  dark patch needs an in-world cause (see the draft checklist in
  [`ship-layout-reference.md`](../../../../docs/game-design/secrets/ship-layout-reference.md)).
- UI: in-world first: zoom onto screens and consoles rather than DOM cards.
- Stack fit: Three.js in `src/game/realWorld`; rooms are planned as Storybook
  blockout drafts (`pnpm blockout:shot <story> [floor]` for a headless PNG).
- Accessibility and motion: as in the default card; no strobe flashes, reduced
  motion respected.

## Flight Home (Act 5): white pen on black card

Decided #274 (2026-12-12). Space breaks from the ship's toon look on purpose:
the sketchbook's ink comes back inverted. Full rationale in `out-of-bounds.md`
(Act 5, "The look"); numbers in `src/game/realWorld/flight/flightLook.ts`.

- Page: black card, a whisper of grain. Pen: warm cream `#f1ead8`, a heavier,
  looser line than the ship's (2.1 px, more wobble).
- Shading is hatching, chosen by a piece's grey (`INK_TONES`): `solid`,
  `cross`, `strokes`, `bare`. Lighting stays neutral so greys stay grey.
- Hierarchy: Danilo's hull is the one solid-white shape, keylined in black;
  enemies are cross-hatched; the background is bare card and specks.
- Colour is spot ink for danger only: enemy shots (hot pink soft, orange
  spiky), alien eyes and lenses, tractor beams, a searchlight past half alert,
  heat running hot. Never colour alone: shots differ by shape (white stroke,
  ringed blot, bare star) and the heat bar by hatching density and its label.
- Motion: line boil at 6 Hz on the game clock; none under reduced motion.
- UI: handwriting font, cream bordered boxes on black, hard cream offset
  shadow (the paper-cutout rule, inverted).
- Extending it (landmarks, the mothership): model in greys from `INK_TONES`,
  let the pen do the shading; add colour only if it can hurt you.
- The mothership (#243, `flight/mothershipMeshes.ts`, `MOTHERSHIP_STYLE`): a
  hatched saucer (cross dome disc, strokes wings, bare rims), spines and a glass
  gallery with the insect crew, the hangar a bare mouth with a cream rim; its
  emitters the only colour, tractor pink with a halo, and its beams drawn exactly
  as wide as what hits (no haze: a glow wider than the hit would lie). Seen
  side-on for its fight.
