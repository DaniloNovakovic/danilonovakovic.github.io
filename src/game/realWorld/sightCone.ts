/**
 * How a sight cone is drawn, wherever one sweeps: the deck's aliens and
 * cameras, and the flight's searchlight saucers (#241). A leaf, so the
 * flight's lazy chunk can share it without pulling in the deck.
 */

/** How quickly a cone's colour follows its meter. */
export const CONE_TINT = 5;
/** A cone calm, and how much stronger it gets as its meter fills. */
export const CONE_OPACITY = 0.2;
export const CONE_ALERT_OPACITY = 0.18;
