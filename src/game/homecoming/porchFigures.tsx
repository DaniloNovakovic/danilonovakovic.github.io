/**
 * The three on the porch (#318), drawn in the homecoming's watercolour: soft
 * washes (the `hc-wash` filter) under warm sepia ink (`hc-ink`). Simple shapes,
 * closed happy eyes, no faces to get wrong. Nobody is named.
 */
export const INK = '#3b2b22';
const SKIN = '#efc7a2';
const SKIN_SHADE = '#d9a47e';

/** A wash: a soft-edged fill, with a darker rim where the paint pooled. */
function Wash({ d, fill, rim }: { d: string; fill: string; rim?: string }) {
  return (
    <g filter="url(#hc-wash)">
      <path d={d} fill={fill} />
      {rim && <path d={d} fill="none" stroke={rim} strokeWidth={5} strokeOpacity={0.35} />}
    </g>
  );
}

/** A closed, happy eye: a small arc. */
const Eye = ({ x, y }: { x: number; y: number }) => (
  <path d={`M${x - 6} ${y} q6 -6 12 0`} fill="none" stroke={INK} strokeWidth={2.4} strokeLinecap="round" />
);

/**
 * Him, on the bench with the guitar across his lap, turned a little toward
 * her. His strumming hand is down or up on the beat; `strummed` lifts a few
 * marks off the strings when the player strums along.
 */
export function Danilo({ handUp, strummed }: { handUp: boolean; strummed: boolean }) {
  const hand = handUp ? { x: 795, y: 582 } : { x: 790, y: 612 };
  return (
    <g>
      {/* Legs: jeans, knees forward, feet on the boards. */}
      <Wash d="M690 640 L820 636 Q842 640 838 664 L836 760 L808 762 L806 672 L700 676 Z" fill="#4f5d7a" rim="#33405a" />
      <Wash d="M804 758 q22 -6 40 4 l2 14 l-46 0 z" fill="#5a3f2e" />
      {/* Sweater. */}
      <Wash d="M672 525 Q720 500 770 522 L778 640 L684 646 Z" fill="#6f8f8a" rim="#4c6a66" />
      {/* Head and hair. */}
      <Wash d="M686 470 a36 38 0 1 0 72 0 a36 38 0 1 0 -72 0" fill={SKIN} rim={SKIN_SHADE} />
      <Wash d="M684 466 Q690 424 726 426 Q764 428 760 468 Q744 446 718 450 Q700 452 684 466 Z" fill="#3a2a22" />
      <g filter="url(#hc-ink)">
        <Eye x={732} y={476} />
        <path d="M732 494 q8 6 16 0" fill="none" stroke={INK} strokeWidth={2.2} strokeLinecap="round" />
      </g>
      {/* The guitar: body across his lap, neck reaching left. */}
      <g filter="url(#hc-ink)">
        <path d="M700 580 L548 514 L540 532 L692 600 Z" fill="#7a4a2a" stroke={INK} strokeWidth={3} />
        <path d="M548 514 L520 500 L512 520 L540 532 Z" fill="#5c3720" stroke={INK} strokeWidth={3} />
      </g>
      <Wash d="M690 600 a52 44 0 1 0 104 0 a44 40 0 1 0 -88 -30 a30 26 0 1 0 -16 30 z" fill="#cf8a45" rim="#9b5a2a" />
      <g filter="url(#hc-ink)">
        <ellipse cx={742} cy={600} rx={14} ry={13} fill="#3a2418" />
        <path d="M700 590 L790 606 M700 594 L790 610 M700 598 L790 614" stroke="#f3e6cf" strokeWidth={1} />
        {/* Arms: one on the neck, one strumming. */}
        <path d="M684 540 Q640 560 600 548" fill="none" stroke="#4c6a66" strokeWidth={16} strokeLinecap="round" />
        <path
          d={`M764 538 Q790 560 ${hand.x} ${hand.y}`}
          fill="none"
          stroke="#4c6a66"
          strokeWidth={16}
          strokeLinecap="round"
        />
        <circle cx={hand.x} cy={hand.y} r={8} fill={SKIN} stroke={INK} strokeWidth={2} />
      </g>
      {strummed && <StrumMarks />}
    </g>
  );
}

/** A few pencil ticks off the strings: the strum seen as well as heard. */
function StrumMarks() {
  return (
    <g filter="url(#hc-ink)" stroke={INK} strokeWidth={3} strokeLinecap="round" fill="none" data-testid="strum-marks">
      <path d="M812 566 l14 -16" />
      <path d="M826 588 l22 -6" />
      <path d="M822 612 l18 8" />
      <path d="M846 548 q8 -6 4 -14 q-4 -8 6 -12" strokeWidth={2} />
    </g>
  );
}

/**
 * Her, beside him: long black hair down her back. At first she looks out at
 * the dusk; once she has turned, her head (and her hair with it) faces him.
 */
export function Wife({ turned }: { turned: boolean }) {
  const head = turned ? 'translate(1800 0) scale(-1 1)' : undefined;
  return (
    <g>
      {/* Skirt and legs. */}
      <Wash d="M862 630 L948 628 Q968 636 966 660 L978 752 L896 756 L880 676 L860 674 Z" fill="#b86a52" rim="#8d4a37" />
      <Wash d="M926 752 q20 -6 38 2 l2 12 l-42 0 z" fill="#4a3226" />
      {/* Cardigan. */}
      <Wash d="M858 522 Q900 500 940 520 L950 634 L862 638 Z" fill="#d9a066" rim="#ae7740" />
      {/* Her hands in her lap. */}
      <Wash d="M884 616 a12 9 0 1 0 24 0 a12 9 0 1 0 -24 0" fill={SKIN} />
      <g transform={head} data-testid={turned ? 'wife-turned' : 'wife-looking-out'}>
        {/* Hair behind: long, black, down past her shoulders. */}
        <Wash
          d="M862 446 Q860 420 896 418 Q930 420 930 456 Q924 540 912 604 Q880 612 856 600 Q866 530 862 446 Z"
          fill="#1f1a1d"
          rim="#000"
        />
        {/* Face, looking out (to the right), the hair falling behind it. */}
        <Wash d="M880 466 a30 34 0 1 0 60 0 a30 34 0 1 0 -60 0" fill={SKIN} rim={SKIN_SHADE} />
        <Wash d="M874 452 Q884 420 914 424 Q936 430 940 452 Q918 440 896 446 Q884 452 878 470 Z" fill="#1f1a1d" />
        <g filter="url(#hc-ink)">
          <Eye x={920} y={470} />
          <path d="M918 488 q7 5 14 0" fill="none" stroke={INK} strokeWidth={2.2} strokeLinecap="round" />
        </g>
      </g>
    </g>
  );
}

const CICKA_COAT = '#f1e6d2';
const CICKA_SHADE = '#c9b8a0';

/** Where Cicka is along the boards, `come` from 0 (the far end) to 1 (at their feet), in stepped strides. */
function cickaPlace(come: number) {
  const stepped = Math.round(come * 24) / 24;
  return { x: 1420 - stepped * 560, stride: Math.round(come * 24) % 2 === 0 };
}

/**
 * Cicka, the pale cat from Ridge, padding over the boards to settle at their
 * feet. Walking, her legs swap on a stepped stride; settled, she sits, tail
 * curled round.
 */
export function Cicka({ come }: { come: number }) {
  const { x, stride } = cickaPlace(come);
  const sitting = come >= 1;
  return (
    <g transform={`translate(${x} 806)`} data-testid={sitting ? 'cicka-settled' : 'cicka-walking'}>
      <ellipse cx={0} cy={44} rx={56} ry={8} fill="#3b2b22" opacity={0.16} />
      {sitting ? <CickaSitting /> : <CickaWalking stride={stride} />}
    </g>
  );
}

function CickaWalking({ stride }: { stride: boolean }) {
  const legs = stride ? [-30, 6, -14, 22] : [-22, 14, -36, 0];
  return (
    <g>
      <g filter="url(#hc-ink)" stroke={INK} strokeWidth={5} strokeLinecap="round">
        {legs.map((leg, i) => (
          <path key={i} d={`M${i < 2 ? -22 + i * 6 : 18 + (i - 2) * 6} 10 L${leg} 42`} />
        ))}
      </g>
      <Wash d="M-48 0 Q-46 -26 -6 -28 Q32 -30 42 -8 Q44 16 6 18 Q-40 20 -48 0 Z" fill={CICKA_COAT} rim={CICKA_SHADE} />
      <CickaHead x={-56} y={-20} />
      <path
        d="M40 -10 Q74 -30 66 -62"
        fill="none"
        stroke={INK}
        strokeWidth={5}
        strokeLinecap="round"
        filter="url(#hc-ink)"
      />
    </g>
  );
}

function CickaSitting() {
  return (
    <g>
      <Wash d="M-30 40 Q-40 -10 -6 -30 Q28 -36 34 4 Q40 36 24 42 Z" fill={CICKA_COAT} rim={CICKA_SHADE} />
      <path
        d="M26 40 Q66 44 58 16"
        fill="none"
        stroke={INK}
        strokeWidth={5}
        strokeLinecap="round"
        filter="url(#hc-ink)"
      />
      <CickaHead x={-18} y={-44} />
    </g>
  );
}

/** Her head, looking toward them (left): round, two ears, closed eyes, whiskers. */
function CickaHead({ x, y }: { x: number; y: number }) {
  return (
    <g transform={`translate(${x} ${y})`}>
      <Wash d="M-24 0 a24 22 0 1 0 48 0 a24 22 0 1 0 -48 0" fill={CICKA_COAT} rim={CICKA_SHADE} />
      <g filter="url(#hc-ink)" stroke={INK} strokeWidth={3} strokeLinecap="round" strokeLinejoin="round" fill="none">
        <path d="M-18 -12 L-16 -34 L-4 -20" fill={CICKA_COAT} />
        <path d="M6 -20 L16 -34 L20 -12" fill={CICKA_COAT} />
        <path d="M-12 2 q4 -4 8 0 M4 2 q4 -4 8 0" strokeWidth={2.2} />
        <path d="M-6 12 L-34 8 M-6 15 L-34 18" strokeWidth={1.4} />
      </g>
    </g>
  );
}
