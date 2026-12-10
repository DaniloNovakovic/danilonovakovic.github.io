import { useEffect, useRef, type RefObject } from 'react';

/**
 * Space is jump, but it also presses a focused button: clicking a header
 * button (Dev, Backpack) focuses it, and closing its dialog hands focus back.
 * While gameplay is live (no pause reason holds), Space on a focused header
 * control drops that focus first, so the game still sees the key and the
 * button never fires. Attach the returned ref to the header.
 */
export function useHeaderJumpGuard(...pauseReasons: boolean[]): RefObject<HTMLElement | null> {
  const headerRef = useRef<HTMLElement>(null);
  const gameplayLive = !pauseReasons.some(Boolean);
  useEffect(() => {
    if (!gameplayLive) return;
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key !== ' ') return;
      const focused = document.activeElement;
      if (focused instanceof HTMLElement && headerRef.current?.contains(focused)) focused.blur();
    };
    window.addEventListener('keydown', onKeyDown, true);
    return () => window.removeEventListener('keydown', onKeyDown, true);
  }, [gameplayLive]);
  return headerRef;
}
