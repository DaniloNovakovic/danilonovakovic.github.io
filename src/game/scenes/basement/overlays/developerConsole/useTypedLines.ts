import { useCallback, useEffect, useRef, useState, type Dispatch, type SetStateAction } from 'react';
import { prefersReducedMotion } from '@/game/sharedSceneRuntime/motion/sketchMotion';

/** A line someone else types into the console, letter by letter. */
export interface TypedLine {
  text: string;
  /** Shown at once before the letters, such as the prompt's `> `. */
  prefix?: string;
  /** Pause before the line starts. */
  pauseMs?: number;
  /** Time per letter. */
  letterMs?: number;
}

const DEFAULT_PAUSE_MS = 700;
const DEFAULT_LETTER_MS = 55;

/** When each step of `lines` lands, and the history line it shows. */
function typingSteps(lines: readonly TypedLine[]): { at: number; line: string; fresh: boolean }[] {
  const steps: { at: number; line: string; fresh: boolean }[] = [];
  let at = 0;
  for (const { text, prefix = '', pauseMs = DEFAULT_PAUSE_MS, letterMs = DEFAULT_LETTER_MS } of lines) {
    at += pauseMs;
    steps.push({ at, line: prefix, fresh: true });
    for (let i = 1; i <= text.length; i += 1) {
      at += letterMs;
      steps.push({ at, line: prefix + text.slice(0, i), fresh: false });
    }
  }
  return steps;
}

/**
 * Types lines into the console history as if someone else were at the
 * keyboard (#319). `typing` is true until the last letter lands, so the
 * console can hold the player's input meanwhile. Reduced motion shows them at once.
 */
export function useTypedLines(setHistory: Dispatch<SetStateAction<string[]>>) {
  const timers = useRef<number[]>([]);
  const [typing, setTyping] = useState(false);

  useEffect(function clearTypingTimersOnUnmount() {
    return () => {
      timers.current.forEach((id) => window.clearTimeout(id));
      timers.current = [];
    };
  }, []);

  const typeLines = useCallback(
    (lines: readonly TypedLine[]) => {
      if (prefersReducedMotion()) {
        setHistory((prev) => [...prev, ...lines.map(({ text, prefix = '' }) => prefix + text)]);
        return;
      }
      const steps = typingSteps(lines);
      setTyping(true);
      for (const { at, line, fresh } of steps) {
        const show = () => setHistory((prev) => (fresh ? [...prev, line] : [...prev.slice(0, -1), line]));
        timers.current.push(window.setTimeout(show, at));
      }
      const last = steps.at(-1)?.at ?? 0;
      timers.current.push(window.setTimeout(() => setTyping(false), last));
    },
    [setHistory]
  );

  return { typing, typeLines };
}
