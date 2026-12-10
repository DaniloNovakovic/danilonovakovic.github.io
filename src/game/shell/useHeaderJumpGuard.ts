import { useEffect, type RefObject } from 'react';

/**
 * Space is jump, but it also presses a focused button: clicking a header
 * button (Dev, Backpack) focuses it, and closing its dialog hands focus back.
 * While gameplay is live, Space on a focused header control drops that focus
 * first, so the game still sees the key and the button never fires.
 */
export function useHeaderJumpGuard(headerRef: RefObject<HTMLElement | null>, gameplayLive: boolean): void {
  useEffect(() => {
    if (!gameplayLive) return;
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key !== ' ') return;
      const focused = document.activeElement;
      if (focused instanceof HTMLElement && headerRef.current?.contains(focused)) focused.blur();
    };
    window.addEventListener('keydown', onKeyDown, true);
    return () => window.removeEventListener('keydown', onKeyDown, true);
  }, [headerRef, gameplayLive]);
}
