import { memo } from 'react';
import { Cicka, Danilo, INK, Wife } from './porchFigures';

/**
 * The porch at dusk (#318), the true ending's one picture: a warm watercolour
 * break from the real world's pen on black, back in the sketchbook family
 * (hand-drawn ink, paper grain), but in colour, soft-edged and lamp-lit. The
 * house and its lamp on the left, the two of them on the bench in the middle
 * (inside any phone's crop), the dusk and the hills past the railing.
 */
export interface PorchMoment {
  wifeTurned: boolean;
  /** Cicka's way over, 0..1. */
  cicka: number;
  /** The strumming hand, on the beat. */
  handUp: boolean;
  /** The player just strummed along. */
  strummed: boolean;
  /** How far the light has dimmed, 0..1. */
  dim: number;
}

/** The watercolour: washes wobble and bleed a little; ink wobbles less; paper grain over it all. */
function Filters() {
  return (
    <defs>
      <filter id="hc-wash" x="-10%" y="-10%" width="120%" height="120%">
        <feTurbulence type="fractalNoise" baseFrequency="0.02" numOctaves="2" seed="3" result="noise" />
        <feDisplacementMap in="SourceGraphic" in2="noise" scale="9" xChannelSelector="R" yChannelSelector="G" />
        <feGaussianBlur stdDeviation="1.1" />
      </filter>
      <filter id="hc-ink" x="-5%" y="-5%" width="110%" height="110%">
        <feTurbulence type="fractalNoise" baseFrequency="0.04" numOctaves="1" seed="9" result="noise" />
        <feDisplacementMap in="SourceGraphic" in2="noise" scale="2.5" xChannelSelector="R" yChannelSelector="G" />
      </filter>
      <filter id="hc-grain" x="0" y="0" width="100%" height="100%">
        <feTurbulence type="fractalNoise" baseFrequency="0.9" numOctaves="2" seed="5" />
        <feColorMatrix values="0 0 0 0 0.23  0 0 0 0 0.17  0 0 0 0 0.13  0 0 0 -1.1 0.7" />
      </filter>
      <linearGradient id="hc-sky" x1="0" y1="0" x2="0" y2="1">
        <stop offset="0" stopColor="#5d5f96" />
        <stop offset="0.38" stopColor="#a3799f" />
        <stop offset="0.62" stopColor="#e7a07c" />
        <stop offset="0.78" stopColor="#f6cf98" />
      </linearGradient>
      <radialGradient id="hc-glow">
        <stop offset="0" stopColor="#ffdf9e" stopOpacity="0.85" />
        <stop offset="1" stopColor="#ffdf9e" stopOpacity="0" />
      </radialGradient>
    </defs>
  );
}

/** The dusk: the sky, the low sun, two washes of hills, a few fireflies. */
function Dusk() {
  return (
    <g>
      <rect width="1600" height="900" fill="url(#hc-sky)" />
      <circle cx="1210" cy="590" r="120" fill="url(#hc-glow)" />
      <g filter="url(#hc-wash)">
        <circle cx="1210" cy="590" r="46" fill="#fbe1a6" />
        <path d="M480 640 Q760 560 1020 610 Q1260 540 1600 600 L1600 760 L480 760 Z" fill="#8d7aa0" opacity="0.8" />
        <path d="M480 690 Q820 630 1120 676 Q1380 640 1600 668 L1600 780 L480 780 Z" fill="#6f7b84" opacity="0.85" />
      </g>
      <g className="homecoming-fireflies" fill="#ffe7a1">
        <circle cx="1130" cy="640" r="3.5" />
        <circle cx="1320" cy="610" r="3" />
        <circle cx="1460" cy="660" r="3.5" />
        <circle cx="1040" cy="580" r="2.5" />
      </g>
    </g>
  );
}

/** The house on the left: clapboards, a lit window, the door, the porch lamp. */
function House() {
  return (
    <g>
      <g filter="url(#hc-wash)">
        <rect x="-20" y="100" width="560" height="640" fill="#d8b58e" />
        <rect x="150" y="300" width="230" height="200" fill="#ffd98c" />
        <rect x="470" y="360" width="80" height="380" fill="#9a6a45" />
      </g>
      <g filter="url(#hc-ink)" stroke={INK} fill="none" strokeLinecap="round">
        {[180, 240, 560, 620, 680].map((y) => (
          <path key={y} d={`M0 ${y} L540 ${y + 4}`} strokeWidth={1.4} strokeOpacity={0.5} />
        ))}
        <rect x="150" y="300" width="230" height="200" strokeWidth={4} />
        <path d="M265 300 L265 500 M150 400 L380 400" strokeWidth={3} />
        <path d="M470 360 L470 740 M550 360 L550 740" strokeWidth={3.5} />
        <circle cx="534" cy="560" r="4" fill={INK} />
      </g>
      <circle cx="610" cy="250" r="150" fill="url(#hc-glow)" />
      <g filter="url(#hc-ink)" stroke={INK} strokeWidth={3}>
        <path d="M610 110 L610 200" />
        <path d="M590 200 L630 200 L622 244 L598 244 Z" fill="#ffe2a3" />
      </g>
    </g>
  );
}

/** The porch: boards, the roof's edge and a post framing the view, the railing out to the dusk. */
function Porch() {
  return (
    <g>
      <g filter="url(#hc-wash)">
        <path d="M-20 730 L1620 720 L1620 920 L-20 920 Z" fill="#b8865a" />
        <rect x="-20" y="-10" width="1640" height="104" fill="#7d5638" />
        <rect x="1470" y="80" width="46" height="660" fill="#8b6040" />
        <rect x="1010" y="600" width="470" height="18" fill="#9c6c47" />
      </g>
      <g filter="url(#hc-ink)" stroke={INK} fill="none" strokeLinecap="round">
        <path d="M-20 730 L1620 720" strokeWidth={4} />
        {[790, 860].map((y) => (
          <path key={y} d={`M-20 ${y} L1620 ${y - 8}`} strokeWidth={1.6} strokeOpacity={0.55} />
        ))}
        <path d="M-20 94 L1620 94" strokeWidth={5} />
        <path d="M1470 94 L1470 730 M1516 94 L1516 728" strokeWidth={3.5} />
        <path d="M1010 600 L1470 600 M1010 618 L1470 618" strokeWidth={3} />
        {[1040, 1110, 1180, 1250, 1320, 1390, 1450].map((x) => (
          <path key={x} d={`M${x} 618 L${x} 724`} strokeWidth={2.6} />
        ))}
      </g>
    </g>
  );
}

/** Their bench, and two mugs on the boards beside it. */
function Bench() {
  return (
    <g>
      <g filter="url(#hc-wash)">
        <rect x="640" y="540" width="360" height="22" fill="#94633f" />
        <rect x="630" y="640" width="380" height="24" fill="#a8744a" />
      </g>
      <g filter="url(#hc-ink)" stroke={INK} strokeWidth={3} fill="none" strokeLinecap="round">
        <rect x="640" y="540" width="360" height="22" />
        <rect x="630" y="640" width="380" height="24" />
        <path d="M650 664 L650 740 M990 664 L990 740 M660 562 L660 640 M980 562 L980 640" />
        <path d="M1040 742 l0 30 q16 6 32 0 l0 -30 z M1072 750 q12 2 10 12 q-2 8 -10 8" fill="#efe2cb" />
        <path d="M1050 730 q-6 -10 2 -18 M1062 728 q6 -10 -2 -18" strokeWidth={1.6} strokeOpacity={0.6} />
      </g>
    </g>
  );
}

/** Everything that never changes, drawn once. */
const Backdrop = memo(function Backdrop() {
  return (
    <>
      <Filters />
      <Dusk />
      <House />
      <Porch />
      <Bench />
    </>
  );
});

export function PorchScene({ wifeTurned, cicka, handUp, strummed, dim }: PorchMoment) {
  return (
    <svg
      viewBox="0 0 1600 900"
      preserveAspectRatio="xMidYMax slice"
      className="absolute inset-0 h-full w-full"
      aria-hidden="true"
    >
      <Backdrop />
      {/* The lamp and the window's light, pooled warm on the boards round the bench. */}
      <ellipse cx="720" cy="760" rx="420" ry="70" fill="url(#hc-glow)" opacity="0.55" />
      <Wife turned={wifeTurned} />
      <Danilo handUp={handUp} strummed={strummed} />
      <Cicka come={cicka} />
      <rect width="1600" height="900" filter="url(#hc-grain)" opacity="0.35" pointerEvents="none" />
      <rect width="1600" height="900" fill="#1c1526" opacity={dim * 0.86} />
    </svg>
  );
}
