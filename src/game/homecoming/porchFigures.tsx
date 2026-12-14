/**
 * The three on the porch step (#318, repainted in #323), seen from behind as
 * they watch the sun go down: a picture book's soft flat shapes, no outlines
 * and no faces. Each shape is a flat colour with a coloured shadow on the side
 * away from the sun and a thin warm rim on the side facing it (`Lit`). Small
 * heads, long necks and backs: grown-ups, not cartoons. Nobody is named.
 */

interface Paint {
  base: string;
  /** The coloured shadow on the side away from the sun. */
  shade: string;
  /** The warm light along the edge facing the sun. */
  rim: string;
}

const SKIN: Paint = { base: '#d9a28f', shade: '#a77587', rim: '#ffd3a4' };
const SWEATER: Paint = { base: '#4d7584', shade: '#3a4870', rim: '#f4b98c' };
const JEANS: Paint = { base: '#45507a', shade: '#323a63', rim: '#c99a9c' };
const HIS_HAIR: Paint = { base: '#3a282d', shade: '#291c26', rim: '#cf8a68' };
const CARDIGAN: Paint = { base: '#efdcc6', shade: '#b9a0bd', rim: '#fff0cf' };
const SKIRT: Paint = { base: '#c25f5c', shade: '#8a4262', rim: '#f2a27c' };
const HER_HAIR: Paint = { base: '#1d1521', shade: '#120d17', rim: '#b8695c' };
const WOOD: Paint = { base: '#b7743f', shade: '#7c4a42', rim: '#f6c48a' };
const NECK_WOOD: Paint = { base: '#5e3a30', shade: '#43293a', rim: '#d99467' };
const COAT: Paint = { base: '#f3e6d4', shade: '#c3aec4', rim: '#fff4dc' };

/**
 * One flat shape, painted: its shadow colour shows in a band `shade` wide along
 * the side away from the sun (left), its rim colour in a sliver `rim` wide
 * along the side facing it (right and top), and its base colour everywhere else.
 */
function Lit({
  id,
  d,
  paint,
  shade = 14,
  rim = 3
}: {
  id: string;
  d: string;
  paint: Paint;
  shade?: number;
  rim?: number;
}) {
  return (
    <g>
      <defs>
        <clipPath id={`${id}-in`}>
          <path d={d} />
        </clipPath>
        <clipPath id={`${id}-lit`}>
          <path d={d} transform={`translate(${shade} 0)`} />
        </clipPath>
      </defs>
      <g clipPath={`url(#${id}-in)`}>
        <path d={d} fill={paint.shade} />
        <g clipPath={`url(#${id}-lit)`}>
          <path d={d} fill={paint.rim} />
          <path d={d} fill={paint.base} transform={`translate(${-rim} ${rim})`} />
        </g>
      </g>
    </g>
  );
}

/**
 * Him, on the step with the guitar across his lap: from behind, its neck
 * reaches out past his left side, his left hand on it. His strumming elbow, on
 * the right, lifts on the beat (`handUp`); `strummed` lifts a few marks of light
 * off the strings when the player strums along.
 */
export function Danilo({ handUp, strummed }: { handUp: boolean; strummed: boolean }) {
  const elbow = handUp
    ? 'M738 560 C760 574 776 600 778 630 L760 638 C756 612 748 592 732 578 Z'
    : 'M738 560 C758 580 768 614 766 650 L748 654 C750 620 744 594 732 578 Z';
  return (
    <g>
      {/* The guitar: a curve of its body at his left hip, the neck out to the left. */}
      <Lit
        id="hc-guitar"
        d="M612 690 C606 664 620 646 642 646 C660 648 664 676 660 700 C654 716 622 716 612 690 Z"
        paint={WOOD}
        shade={10}
      />
      <Lit id="hc-guitar-neck" d="M652 654 L576 572 L583 565 L658 646 Z" paint={NECK_WOOD} shade={4} rim={2} />
      <Lit id="hc-headstock" d="M583 565 L573 543 Q564 542 563 551 L576 572 Z" paint={NECK_WOOD} shade={4} rim={2} />
      {/* His left arm out along the neck, the hand on it. */}
      <Lit
        id="hc-his-left-arm"
        d="M644 552 C628 562 616 580 606 600 L620 612 C628 598 638 590 652 584 Z"
        paint={SWEATER}
        shade={8}
      />
      <Lit
        id="hc-his-left-hand"
        d="M601 596 C609 590 623 596 623 606 C621 616 609 618 603 612 C597 608 597 600 601 596 Z"
        paint={SKIN}
        shade={5}
        rim={2}
      />
      <Lit id="hc-jeans" d="M636 708 L744 708 L752 726 L628 726 Z" paint={JEANS} shade={10} />
      {/* His back, in the sweater, leaning a little toward the strings. */}
      <Lit
        id="hc-sweater"
        d="M636 718 C628 676 622 612 630 576 Q636 552 664 546 L716 546 Q744 552 750 576 C756 612 752 676 744 718 Z"
        paint={SWEATER}
        shade={22}
        rim={4}
      />
      <Lit id="hc-his-right-arm" d={elbow} paint={SWEATER} shade={8} />
      {/* A long neck and a small head, the hair cut short above it. */}
      <Lit id="hc-his-neck" d="M679 506 L701 506 L705 550 L675 550 Z" paint={SKIN} shade={7} rim={2} />
      <g transform="translate(0 7)">
        <Lit
          id="hc-his-ear-l"
          d="M667 484 C670 481 673 484 673 490 C673 496 669 498 667 494 Z"
          paint={SKIN}
          shade={3}
          rim={1}
        />
        <Lit
          id="hc-his-ear-r"
          d="M713 484 C710 481 707 484 707 490 C707 496 711 498 713 494 Z"
          paint={SKIN}
          shade={3}
          rim={2}
        />
        <Lit
          id="hc-his-hair"
          d="M669 482 C668 462 678 456 690 456 C703 456 712 462 711 482 C711 498 705 506 697 510 L683 510 C675 506 669 498 669 482 Z"
          paint={HIS_HAIR}
          shade={8}
        />
      </g>
      {strummed && <StrumMarks />}
    </g>
  );
}

/** A few curls of light off the strings: the strum seen as well as heard. */
function StrumMarks() {
  return (
    <g fill="none" stroke="#fff1cf" strokeLinecap="round" strokeWidth={4} opacity={0.85} data-testid="strum-marks">
      <path d="M600 650 q-14 -8 -12 -24" />
      <path d="M592 676 q-16 -2 -22 -16" />
      <path d="M604 700 q-16 4 -26 -6" />
    </g>
  );
}

/** Her head and hair, looking out at the sun. */
const HAIR_LOOKING_OUT =
  'M800 462 C786 462 777 472 778 492 C778 522 771 560 769 602 C767 644 773 682 786 706 Q800 714 814 706 C827 682 833 644 831 602 C829 560 822 522 822 492 C823 472 814 462 800 462 Z';
/** Her head on his shoulder: tilted toward him, her hair falling straight from it. */
const HAIR_LEANING =
  'M760 482 C770 470 786 468 794 478 C804 490 806 508 808 524 C814 560 828 600 830 640 C832 676 826 698 814 708 Q800 714 786 708 C774 690 770 650 770 612 C770 580 762 556 750 534 C742 516 746 496 760 482 Z';

/**
 * Her, beside him: a cream cardigan, a red skirt spread on the boards, and
 * long black hair down her back, the strongest shape in the picture. At first
 * she looks out at the dusk; once she has turned, she leans in and rests her
 * head on his shoulder.
 */
export function Wife({ turned }: { turned: boolean }) {
  return (
    <g>
      <g className="homecoming-skirt">
        <Lit
          id="hc-skirt"
          d="M740 726 C742 706 756 692 774 688 L828 688 C848 692 860 706 864 726 Z"
          paint={SKIRT}
          shade={16}
        />
      </g>
      <g transform={turned ? 'rotate(-5 800 722)' : undefined}>
        <Lit
          id="hc-cardigan"
          d="M758 702 C752 662 748 612 754 584 Q758 564 780 558 L820 558 Q842 564 846 584 C852 612 848 662 842 702 Z"
          paint={CARDIGAN}
          shade={18}
        />
        <Lit
          id="hc-her-arm"
          d="M840 570 C854 600 860 642 852 686 L838 688 C842 648 840 612 830 586 Z"
          paint={CARDIGAN}
          shade={6}
        />
        <g data-testid={turned ? 'wife-turned' : 'wife-looking-out'} transform={turned ? undefined : 'translate(0 8)'}>
          <g className="homecoming-hair">
            <Lit id="hc-her-hair" d={turned ? HAIR_LEANING : HAIR_LOOKING_OUT} paint={HER_HAIR} shade={10} rim={4} />
          </g>
        </g>
      </g>
    </g>
  );
}

/** Where Cicka is, `come` from 0 (near us, down the boards) to 1 (beside her on the edge), in stepped strides. */
function cickaPlace(come: number) {
  const steps = Math.round(come * 24);
  const s = steps / 24;
  return { x: 1360 - s * 415, y: 868 - s * 146, scale: 1.25 - s * 0.3, stride: steps % 2 === 0 };
}

/**
 * Cicka, the pale cat from Ridge, padding up the boards to settle beside them.
 * Walking, seen side on, her legs swap on a stepped stride; settled, she sits
 * with her back to us like them, tail curled round.
 */
export function Cicka({ come }: { come: number }) {
  const { x, y, scale, stride } = cickaPlace(come);
  const sitting = come >= 1;
  return (
    <g transform={`translate(${x} ${y}) scale(${scale})`} data-testid={sitting ? 'cicka-settled' : 'cicka-walking'}>
      {sitting ? <CickaSitting /> : <CickaWalking stride={stride} />}
    </g>
  );
}

function CickaWalking({ stride }: { stride: boolean }) {
  const legs = stride ? [-26, 10, -12, 26] : [-18, 18, -30, 4];
  return (
    <g>
      <ellipse cx={0} cy={2} rx={44} ry={7} fill="#5a3d63" opacity={0.3} />
      {legs.map((leg, i) => (
        <path
          key={i}
          d={`M${i < 2 ? -24 + i * 8 : 16 + (i - 2) * 8} -20 L${leg} 0`}
          stroke={i % 2 ? COAT.shade : COAT.base}
          strokeWidth={8}
          strokeLinecap="round"
        />
      ))}
      <path d="M34 -30 C58 -38 62 -58 52 -72" fill="none" stroke={COAT.base} strokeWidth={8} strokeLinecap="round" />
      <Lit
        id="hc-cicka-body"
        d="M-40 -28 C-38 -44 -14 -48 8 -46 C30 -46 42 -38 40 -24 C38 -12 18 -10 -4 -10 C-26 -10 -42 -14 -40 -28 Z"
        paint={COAT}
        shade={8}
      />
      <Lit
        id="hc-cicka-head"
        d="M-60 -44 C-60 -54 -54 -60 -48 -60 L-46 -72 L-38 -62 C-32 -62 -28 -56 -28 -46 C-28 -36 -36 -30 -44 -30 C-54 -30 -60 -36 -60 -44 Z"
        paint={COAT}
        shade={6}
      />
    </g>
  );
}

function CickaSitting() {
  return (
    <g>
      <ellipse cx={0} cy={2} rx={36} ry={6} fill="#5a3d63" opacity={0.3} />
      <g className="homecoming-tail">
        <path d="M22 -4 C44 0 56 -10 50 -26" fill="none" stroke={COAT.base} strokeWidth={9} strokeLinecap="round" />
      </g>
      <Lit id="hc-cicka-back" d="M-28 0 C-32 -22 -24 -48 0 -52 C24 -48 32 -22 28 0 Z" paint={COAT} shade={10} />
      <Lit
        id="hc-cicka-back-head"
        d="M-18 -62 L-16 -86 L-4 -74 L4 -74 L16 -86 L18 -62 C18 -50 10 -44 0 -44 C-10 -44 -18 -50 -18 -62 Z"
        paint={COAT}
        shade={7}
      />
    </g>
  );
}
