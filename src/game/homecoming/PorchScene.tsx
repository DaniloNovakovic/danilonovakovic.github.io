import { memo } from 'react';
import { Cicka, Danilo, EDGE_Y, SUN, Wife } from './porchFigures';

/**
 * The porch at dusk (#318), the true ending's one picture, painted like a
 * picture book (#323): soft flat shapes, coloured shadows, warm light and a
 * big sky. We stand behind them: the two of them sit on the porch step with
 * their backs to us, a little left of centre (inside any phone's crop), facing
 * the low sun; the house's edge and its lamp frame the left; the sky holds the
 * handwritten line. Paper grain lies over it all.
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

/** The paint: soft edges for the shapes, a watercolour bleed for the sky's clouds, paper grain over it all. */
function Filters() {
  return (
    <defs>
      <filter id="hc-wash" x="-10%" y="-10%" width="120%" height="120%">
        <feTurbulence type="fractalNoise" baseFrequency="0.02" numOctaves="2" seed="3" result="noise" />
        <feDisplacementMap in="SourceGraphic" in2="noise" scale="9" xChannelSelector="R" yChannelSelector="G" />
        <feGaussianBlur stdDeviation="1.1" />
      </filter>
      <filter id="hc-soft" x="-5%" y="-5%" width="110%" height="110%">
        <feTurbulence type="fractalNoise" baseFrequency="0.035" numOctaves="2" seed="7" result="noise" />
        <feDisplacementMap in="SourceGraphic" in2="noise" scale="3" xChannelSelector="R" yChannelSelector="G" />
        <feGaussianBlur stdDeviation="0.6" />
      </filter>
      <filter id="hc-grain" x="0" y="0" width="100%" height="100%">
        <feTurbulence type="fractalNoise" baseFrequency="0.9" numOctaves="2" seed="5" />
        <feColorMatrix values="0 0 0 0 0.23  0 0 0 0 0.17  0 0 0 0 0.13  0 0 0 -1.1 0.7" />
      </filter>
      <linearGradient id="hc-sky" x1="0" y1="0" x2="0" y2="1">
        <stop offset="0" stopColor="#4a4c84" />
        <stop offset="0.3" stopColor="#8670a4" />
        <stop offset="0.46" stopColor="#d495a6" />
        <stop offset="0.56" stopColor="#f4b893" />
        <stop offset="0.62" stopColor="#fde0b4" />
      </linearGradient>
      <linearGradient id="hc-night" x1="0" y1="0" x2="0" y2="1">
        <stop offset="0" stopColor="#1b1838" />
        <stop offset="0.6" stopColor="#3a2c58" />
      </linearGradient>
      <linearGradient id="hc-boards" x1="0" y1="0" x2="0" y2="1">
        <stop offset="0" stopColor="#c08f7c" />
        <stop offset="1" stopColor="#7f5a74" />
      </linearGradient>
      <radialGradient id="hc-glow">
        <stop offset="0" stopColor="#ffe3a8" stopOpacity="0.9" />
        <stop offset="1" stopColor="#ffe3a8" stopOpacity="0" />
      </radialGradient>
      <radialGradient id="hc-sunglow">
        <stop offset="0" stopColor="#fff3d0" stopOpacity="0.95" />
        <stop offset="0.25" stopColor="#ffd9a0" stopOpacity="0.6" />
        <stop offset="1" stopColor="#ffb98f" stopOpacity="0" />
      </radialGradient>
    </defs>
  );
}

/** The sky, its clouds lit from below, and the sun, sinking as the light dims. */
function Sky({ dim }: { dim: number }) {
  const sunY = SUN.y + dim * 60;
  return (
    <g>
      <rect width="1600" height="900" fill="url(#hc-sky)" />
      <rect width="1600" height="900" fill="url(#hc-night)" opacity={dim * 0.8} />
      <circle cx={SUN.x} cy={sunY} r="420" fill="url(#hc-sunglow)" opacity={1 - dim * 0.7} />
      <g filter="url(#hc-wash)">
        <path
          d="M1020 330 Q1120 300 1250 316 Q1380 296 1530 324 Q1470 344 1320 340 Q1170 352 1020 330 Z"
          fill="#e9a7a4"
          opacity="0.75"
        />
        <path
          d="M1060 336 Q1200 348 1320 340 Q1440 342 1510 328 Q1430 352 1290 354 Q1160 358 1060 336 Z"
          fill="#ffd2a0"
          opacity="0.7"
        />
        <path
          d="M380 262 Q520 236 700 250 Q820 240 900 258 Q800 272 640 270 Q500 280 380 262 Z"
          fill="#b48ab4"
          opacity="0.7"
        />
        <path
          d="M430 268 Q600 276 760 268 Q840 266 890 260 Q820 282 660 284 Q520 286 430 268 Z"
          fill="#f0b4a4"
          opacity="0.6"
        />
        <path d="M1180 420 Q1290 404 1420 414 Q1360 428 1250 428 Z" fill="#f6c3a0" opacity="0.6" />
      </g>
      <circle cx={SUN.x} cy={sunY} r="40" fill="#fff4d6" />
      <g fill="#fff6e0">
        <circle cx="1310" cy="150" r="3" opacity={0.4 + dim * 0.6} />
        <circle cx="260" cy="120" r="2.2" opacity={0.2 + dim * 0.8} />
        <circle cx="1490" cy="230" r="2" opacity={dim} />
      </g>
    </g>
  );
}

/** Far hills, the fields falling away below the porch, a few trees, the light lying on them. */
function Land() {
  return (
    <g filter="url(#hc-soft)">
      <path
        d="M0 548 Q200 522 420 536 Q640 514 860 530 Q1080 512 1300 528 Q1460 518 1600 530 L1600 620 L0 620 Z"
        fill="#a78ab4"
      />
      <path d="M0 574 Q260 556 520 566 Q780 548 1040 562 Q1300 552 1600 566 L1600 660 L0 660 Z" fill="#9a7aa6" />
      <path d="M700 562 Q930 552 1180 562 Q930 570 700 562 Z" fill="#f6c9a6" opacity="0.7" />
      <path d="M0 610 Q300 590 640 604 Q980 588 1300 600 Q1460 594 1600 602 L1600 740 L0 740 Z" fill="#87688f" />
      <path d="M760 620 Q930 600 1100 618 Q1000 640 930 680 Q880 640 760 620 Z" fill="#d79a92" opacity="0.45" />
      <g fill="#5f4570">
        <path d="M1160 604 C1156 572 1176 556 1190 560 C1206 556 1222 576 1216 604 Z" />
        <path d="M1222 606 C1220 586 1232 576 1242 580 C1254 578 1260 592 1256 606 Z" />
        <path d="M380 606 C376 580 392 566 404 570 C418 566 430 584 424 606 Z" />
        <path d="M1440 600 C1438 566 1458 550 1474 556 C1492 552 1506 572 1500 600 Z" />
      </g>
    </g>
  );
}

/** The vanishing point the boards run toward: the horizon, under the sun. */
const VANISH = { x: 800, y: 540 };
/** Where a board seam that meets the bottom of the picture at `x` meets the porch's edge. */
const seamAtEdge = (x: number) => VANISH.x + ((x - VANISH.x) * (EDGE_Y - VANISH.y)) / (960 - VANISH.y);

/** The house's edge, its lit window and the lamp, framing the left; the porch boards running out to the step. */
function Porch() {
  return (
    <g filter="url(#hc-soft)">
      <rect x="-20" y={EDGE_Y} width="1640" height="200" fill="url(#hc-boards)" />
      <g stroke="#6e4c68" strokeWidth="2.5" strokeOpacity="0.35">
        {[-500, -250, 0, 200, 400, 600, 800, 1000, 1200, 1400, 1600, 1850, 2100].map((x) => (
          <path key={x} d={`M${seamAtEdge(x)} ${EDGE_Y} L${x} 960`} />
        ))}
      </g>
      <rect x="-20" y={EDGE_Y - 4} width="1640" height="9" fill="#f1c597" />
      {/* The house's corner, in its own soft shadow, and the window lit from inside. */}
      <path d="M-20 -20 L262 -20 L262 726 L-20 732 Z" fill="#a98096" />
      <g stroke="#916b88" strokeWidth="3" strokeOpacity="0.6">
        {[140, 230, 320, 560, 650].map((y) => (
          <path key={y} d={`M-20 ${y} L262 ${y + 2}`} />
        ))}
      </g>
      <rect x="40" y="360" width="150" height="170" rx="4" fill="#ffd690" />
      <path d="M115 360 L115 530 M40 445 L190 445" stroke="#a98096" strokeWidth="8" />
      <rect x="262" y="-20" width="30" height="746" fill="#7c5a7a" />
      <path d="M-20 -20 L760 -20 L744 24 L-20 44 Z" fill="#5c4262" />
      {/* The lamp, hung from the eave. */}
      <path d="M470 30 L470 168" stroke="#4a3452" strokeWidth="3" />
      <path d="M456 166 L484 166 L480 176 L460 176 Z" fill="#4a3452" />
      <path d="M460 176 L480 176 L488 214 L452 214 Z" fill="#ffe7ad" />
      <path d="M448 214 L492 214 L486 222 L454 222 Z" fill="#4a3452" />
      {/* Two mugs on the boards, near the lamp. */}
      <path d="M520 772 l0 -28 q15 -5 30 0 l0 28 q-15 6 -30 0 z" fill="#efdcc6" />
      <path d="M550 752 q12 0 10 10 q-2 8 -10 8" fill="none" stroke="#c9b0c0" strokeWidth="4" />
      <path d="M566 784 l0 -24 q13 -4 26 0 l0 24 q-13 5 -26 0 z" fill="#c25f5c" />
    </g>
  );
}

/** Light pooled on the boards: the lamp's, and the window's. */
function Lamplight({ opacity }: { opacity: number }) {
  return (
    <g opacity={opacity}>
      <circle cx="470" cy="200" r="190" fill="url(#hc-glow)" />
      <ellipse cx="420" cy="800" rx="340" ry="80" fill="url(#hc-glow)" opacity="0.6" />
      <ellipse cx="200" cy="740" rx="160" ry="30" fill="url(#hc-glow)" opacity="0.4" />
    </g>
  );
}

/** The long shadow a shape standing on the porch's edge from `left` to `right` casts toward us, away from the sun. */
function castShadow(left: number, right: number, length = 1.3) {
  const far = (x: number) => x + (x - SUN.x) * length;
  const y = EDGE_Y + (EDGE_Y - SUN.y) * length;
  return `M${left} ${EDGE_Y} L${right} ${EDGE_Y} L${far(right)} ${y} L${far(left)} ${y} Z`;
}

/** Their long shadows (and Cicka's, once she sits), one flat plum shape so overlaps don't darken. */
function Shadows({ cickaSettled }: { cickaSettled: boolean }) {
  return (
    <g fill="#5a3d6e" opacity="0.38" filter="url(#hc-soft)">
      <path d={castShadow(630, 752)} />
      <path d={castShadow(742, 862)} />
      {cickaSettled && <path d={castShadow(926, 970, 0.9)} />}
    </g>
  );
}

/** A few fireflies over the fields, and two by the lamp. */
function Fireflies() {
  return (
    <g className="homecoming-fireflies" fill="#ffeaa8">
      <circle cx="1120" cy="640" r="3.5" />
      <circle cx="1300" cy="590" r="3" />
      <circle cx="1460" cy="660" r="3.5" />
      <circle cx="1030" cy="600" r="2.5" />
      <circle cx="560" cy="300" r="3" />
      <circle cx="380" cy="640" r="2.5" />
    </g>
  );
}

/** Everything that never changes, drawn once. */
const Backdrop = memo(function Backdrop() {
  return (
    <>
      <Land />
      <Porch />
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
      <Filters />
      <Sky dim={dim} />
      <Backdrop />
      <Lamplight opacity={1} />
      <Shadows cickaSettled={cicka >= 1} />
      <g filter="url(#hc-soft)">
        <Danilo handUp={handUp} strummed={strummed} />
        <Wife turned={wifeTurned} />
        <Cicka come={cicka} />
      </g>
      <Fireflies />
      <rect width="1600" height="900" filter="url(#hc-grain)" opacity="0.35" pointerEvents="none" />
      <rect width="1600" height="900" fill="#1c1526" opacity={dim * 0.8} />
      {/* The lamp stays lit as the dusk goes. */}
      <Lamplight opacity={dim * 0.5} />
    </svg>
  );
}
