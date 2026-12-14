import { lazy, Suspense, useEffect, useEffectEvent, useState, type ComponentType } from 'react';
import { exitFullscreenQuietly } from './realWorldBrowser';

/** The homecoming's own chunk (ADR-0007, the homecoming amendment): prefetched as the flight fades to white. */
const loadHomecoming = () => import('@/game/homecoming');

/** If the homecoming can't load, straight home: there's nothing else to show. */
function StraightHome({ onDone }: { onDone: () => void }) {
  useEffect(() => onDone(), [onDone]);
  return null;
}

const Homecoming = lazy<ComponentType<{ onDone: () => void }>>(() =>
  loadHomecoming().then(
    ({ Homecoming }) => ({ default: Homecoming }),
    () => ({ default: StraightHome })
  )
);

/** The warm white the flight fades into and the porch fades out of. */
const WARM_WHITE = 'bg-[#fbf3e4]';
/** How long the flight takes to fade to warm white. */
const FADE_MS = 1800;

/**
 * The takeover's way out at `earthInView` (#318): its view fades to warm
 * white, then the homecoming takes over. If the flight already ends on white
 * (#317), the fade is white on white.
 */
export function FadeToWarmWhite({ onWhite }: { onWhite: () => void }) {
  const [shown, setShown] = useState(false);
  const whiten = useEffectEvent(onWhite);
  useEffect(() => {
    void loadHomecoming().catch(() => {});
    const frame = requestAnimationFrame(() => setShown(true));
    const timer = setTimeout(() => whiten(), FADE_MS);
    return () => {
      cancelAnimationFrame(frame);
      clearTimeout(timer);
    };
  }, []);
  return (
    <div
      aria-hidden="true"
      data-testid="fade-to-white"
      style={{ transitionDuration: `${FADE_MS}ms` }}
      className={`absolute inset-0 ${WARM_WHITE} transition-opacity ease-in ${shown ? 'opacity-100' : 'opacity-0'}`}
    />
  );
}

/** The homecoming over the whole page; home to the portfolio once it's done. */
export function HomecomingHandOff({ onHome }: { onHome: () => void }) {
  const home = () => {
    exitFullscreenQuietly();
    onHome();
  };
  return (
    <Suspense fallback={<div className={`fixed inset-0 z-[90] ${WARM_WHITE}`} />}>
      <Homecoming onDone={home} />
    </Suspense>
  );
}
