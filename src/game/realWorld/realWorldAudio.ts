/** The input that counts as a user gesture for starting audio: a click, a tap, a key. */
const GESTURES = ['pointerdown', 'touchend', 'keydown'] as const;

export interface RealWorldAudio {
  /** The real world's one AudioContext, made on first ask; null where Web Audio won't start. */
  context(): AudioContext | null;
  dispose(): void;
}

/**
 * The real world's Web Audio (#224, #225, #230): one AudioContext for all its
 * sounds, the loops and the one-shots alike, started (or resumed) from an
 * input gesture, as browsers that gate audio on a user activation require
 * (audio rule 2). Asked for from a frame before any gesture, it's made there
 * and the next click, tap or key resumes it.
 */
export function createRealWorldAudio(
  target: EventTarget = window,
  makeContext: () => AudioContext = () => new AudioContext()
): RealWorldAudio {
  let context: AudioContext | null = null;
  let unavailable = false;
  const get = () => {
    if (unavailable) return null;
    try {
      context ??= makeContext();
    } catch {
      unavailable = true;
    }
    return context;
  };
  const unlock = () => {
    const audio = get();
    if (audio?.state === 'suspended') void audio.resume().catch(() => {});
  };
  for (const gesture of GESTURES) target.addEventListener(gesture, unlock, { capture: true, passive: true });
  return {
    context: get,
    dispose() {
      for (const gesture of GESTURES) target.removeEventListener(gesture, unlock, { capture: true });
      void context?.close().catch(() => {});
      context = null;
      unavailable = true;
    }
  };
}
