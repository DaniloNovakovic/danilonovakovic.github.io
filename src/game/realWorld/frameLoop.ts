/** The longest frame the game steps: back from a stalled tab, it doesn't leap ahead. */
const MAX_FRAME = 0.05;
/** The debug hooks' `step()` runs the game in frames no longer than this, as the frame loop would. */
const STEP_FRAME = 1 / 60;

/**
 * The real world's frame loop (Three.js has no Phaser to own it): `frame(dt)`
 * every animation frame, `dt` in seconds, never negative or past `MAX_FRAME`.
 * Returns the stop. Each stage (the ship, the flight) runs one.
 */
export function startFrameLoop(frame: (dt: number) => void): () => void {
  let id = 0;
  let last = performance.now();
  const tick = (now: number) => {
    id = requestAnimationFrame(tick);
    // The first frame's timestamp can come before the one taken at boot: never step backwards.
    const dt = Math.max(0, Math.min(MAX_FRAME, (now - last) / 1000));
    last = now;
    frame(dt);
  };
  id = requestAnimationFrame(tick);
  return () => cancelAnimationFrame(id);
}

/** `seconds` of game run right now in equal frames of at most 1/60 s, for a debug hook's `step()`. */
export function stepInFrames(seconds: number, advance: (dt: number) => void) {
  const frames = Math.ceil(seconds / STEP_FRAME - 1e-9);
  for (let i = 0; i < frames; i++) advance(seconds / frames);
}
