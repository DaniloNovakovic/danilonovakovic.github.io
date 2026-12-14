import type { HomecomingMoment } from '@/game/core/homecoming';
import { getMessages } from '@/shared/i18n';

/** Handwriting: whichever hand the device has, the UI's comic hand last. */
export const HAND = '"Segoe Print", "Bradley Hand", "Snell Roundhand", "Noteworthy", "Comic Sans MS", cursive';

type Text = ReturnType<typeof getMessages>['gameShell']['homecoming'];

/** "Welcome back... we missed you.", in handwriting over the dusk sky; no voice. */
export function WelcomeLine({ opacity, text }: { opacity: number; text: string }) {
  return (
    <p
      aria-hidden={opacity === 0}
      style={{ opacity, fontFamily: HAND }}
      className="pointer-events-none absolute inset-x-4 top-[14%] text-center text-3xl text-[#fff6e6] transition-opacity duration-200 [text-shadow:0_1px_6px_rgba(60,30,40,0.55)] sm:text-5xl"
    >
      {text}
    </p>
  );
}

/** The credit lines' share of the roll; the dedication fades in after it and holds. */
const ROLL_SHARE = 0.8;

/**
 * The credits roll up through the view (`progress` 0..1), and the dedication
 * fades in once they're gone. Under reduced motion they don't move: each
 * line fades in and out in its place.
 */
function CreditLines({ progress, lines, still }: { progress: number; lines: readonly string[]; still: boolean }) {
  const roll = Math.min(1, progress / ROLL_SHARE);
  if (still) {
    const shown = Math.min(lines.length - 1, Math.floor(roll * lines.length));
    return (
      <p key={shown} className="animate-[homecoming-fade_900ms_ease-out_both] text-xl sm:text-2xl">
        {roll < 1 ? lines[shown] : null}
      </p>
    );
  }
  return (
    <ul
      className="absolute left-0 right-0 top-full flex flex-col items-center gap-10 text-xl transition-transform duration-100 ease-linear sm:text-2xl"
      style={{ transform: `translateY(${-roll * 100}%) translateY(${-roll * 100}vh)` }}
    >
      {lines.map((line) => (
        <li key={line}>{line}</li>
      ))}
    </ul>
  );
}

/** The thanks, then the credits and the dedication, over the dimmed porch. */
export function EndCards({ moment, text, still }: { moment: HomecomingMoment; text: Text; still: boolean }) {
  if (moment.phase !== 'thanks' && moment.phase !== 'credits') return null;
  const dedication = Math.max(0, (moment.credits - ROLL_SHARE) / (1 - ROLL_SHARE));
  return (
    <div
      aria-live="polite"
      style={{ fontFamily: HAND }}
      className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center overflow-hidden px-6 text-center text-[#fbefd9]"
    >
      {moment.phase === 'thanks' ? (
        <p className="animate-[homecoming-fade_1200ms_ease-out_both] text-3xl sm:text-5xl">{text.thanks}</p>
      ) : (
        <>
          <CreditLines progress={moment.credits} lines={text.credits} still={still} />
          <div style={{ opacity: Math.min(1, dedication * 1.5) }} className="flex flex-col gap-4 text-2xl sm:text-3xl">
            {text.dedication.map((line) => (
              <p key={line}>{line}</p>
            ))}
          </div>
        </>
      )}
    </div>
  );
}
