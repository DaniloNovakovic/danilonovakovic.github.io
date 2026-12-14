/**
 * The three on the porch step (#318, repainted in #323), seen from behind as
 * they watch the sun go down: a picture book's soft flat shapes, no outlines
 * and no faces. Each shape is a flat colour with a coloured shadow on the side
 * away from the sun and a thin warm rim on the side facing it (`Lit`). Adult
 * proportions: grown-ups, not cartoons. Nobody is named.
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
 * Him, on the step with the guitar across his lap, as a guitarist looks from
 * behind: broad shoulders tapering to the waist, hunched a little over the
 * strings, his head tipped down toward the fretboard. The guitar's body sits on
 * his right, hidden but for a curve past his hip; its long neck reaches out to
 * his left almost level, the headstock out in the open. His left arm makes the
 * shape: the upper arm out and down to an elbow held off his side, the forearm
 * back up to the hand round the neck. His right elbow, over the body, lifts on
 * the beat (`handUp`); `strummed` lifts a few marks of light off the strings.
 */
export function Danilo({ handUp, strummed }: { handUp: boolean; strummed: boolean }) {
  const strumArm = handUp
    ? 'M738 574 C754 586 764 604 764 626 C764 640 756 648 746 646 C744 628 738 610 728 596 Z'
    : 'M738 574 C756 590 766 610 764 634 C762 648 754 654 744 652 C742 632 736 612 728 598 Z';
  return (
    <g>
      {/* The guitar's body on his right, a curve of it past his hip. */}
      <Lit id="hc-guitar" d="M720 616 C752 612 772 636 770 668 C768 698 752 718 724 720 Z" paint={WOOD} shade={8} />
      <Lit id="hc-jeans" d="M648 708 L738 708 L748 726 L638 726 Z" paint={JEANS} shade={10} />
      {/* Its long neck, out to his left and about 25° up, the headstock and its pegs out in the open. */}
      <Lit id="hc-guitar-neck" d="M692 670 L561 608 L556 618 L688 679 Z" paint={NECK_WOOD} shade={3} rim={2} />
      <Lit
        id="hc-headstock"
        d="M562 607 L549 600 Q543 601 544 607 L547 614 L557 619 Z"
        paint={NECK_WOOD}
        shade={4}
        rim={2}
      />
      <g fill="#e9c896">
        <circle cx={560} cy={603} r={2} />
        <circle cx={554.5} cy={600} r={2} />
        <circle cx={549} cy={597} r={2} />
        <circle cx={557.5} cy={623.5} r={2} />
        <circle cx={552} cy={620.5} r={2} />
        <circle cx={546.5} cy={617.5} r={2} />
      </g>
      {/* His back: broad shoulders, a narrower waist, rounded forward over the guitar. */}
      <Lit
        id="hc-sweater"
        d="M652 720 C650 690 648 658 645 630 C642 606 632 584 642 572 C654 562 668 554 678 550 L706 550 C716 554 730 562 742 572 C752 580 754 596 750 618 C744 654 738 690 734 720 Z"
        paint={SWEATER}
        shade={20}
        rim={4}
      />
      <Lit id="hc-his-right-arm" d={strumArm} paint={SWEATER} shade={7} />
      {/* His left arm, back to front: the forearm and hand round the neck (out past the elbow), then the upper arm over them, down from the shoulder to the elbow. */}
      <Lit
        id="hc-his-forearm"
        d="M601 670 L579 629 L595 619 L621 658 C618 670 607 674 601 670 Z"
        paint={SWEATER}
        shade={6}
      />
      <Lit
        id="hc-his-left-hand"
        d="M574 620 C574 610 582 606 590 608 C598 610 600 620 596 628 C592 634 578 632 574 620 Z"
        paint={SKIN}
        shade={4}
        rim={2}
      />
      <Lit
        id="hc-his-upper-arm"
        d="M633 562 C641 555 653 559 658 570 L624 664 C620 676 603 676 601 662 Z"
        paint={SWEATER}
        shade={10}
        rim={3}
      />
      {/* A short, strong neck and a head tipped down toward the fretboard. */}
      <Lit id="hc-his-neck" d="M675 526 L705 526 L712 556 L668 556 Z" paint={SKIN} shade={7} rim={2} />
      <g transform="rotate(-9 690 540)">
        <Lit
          id="hc-his-ear-l"
          d="M665 502 C668 499 671 502 671 509 C671 516 667 518 665 513 Z"
          paint={SKIN}
          shade={3}
          rim={1}
        />
        <Lit
          id="hc-his-ear-r"
          d="M715 502 C712 499 709 502 709 509 C709 516 713 518 715 513 Z"
          paint={SKIN}
          shade={3}
          rim={2}
        />
        <Lit
          id="hc-his-hair"
          d="M666 504 C665 480 677 474 690 474 C704 474 715 480 714 504 C714 520 707 530 698 534 L682 534 C673 530 666 520 666 504 Z"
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
      <path d="M592 598 q-8 -14 2 -26" />
      <path d="M572 588 q-14 -6 -14 -22" />
      <path d="M614 606 q2 -16 14 -22" />
    </g>
  );
}

/** Her head and hair, looking out at the sun. */
const HAIR_LOOKING_OUT =
  'M800 462 C786 462 777 472 778 492 C778 522 771 560 769 602 C767 644 773 682 786 706 Q800 714 814 706 C827 682 833 644 831 602 C829 560 822 522 822 492 C823 472 814 462 800 462 Z';
/** Her head on his shoulder (in her leaning body's frame): tilted toward him, dropped onto it. */
const LEANING_HEAD = { x: 762, y: 534, tilt: -12 };
/** Her hair falling from the tilted head, down her back. */
const HAIR_FALLING =
  'M744 524 C756 506 782 512 790 536 C798 568 808 616 814 656 C818 688 814 704 806 710 Q792 716 780 710 C770 692 768 652 768 616 C768 590 760 570 746 556 Z';
/** Her small head, seen from behind: all hair, round its centre. */
const headAt = (x: number, y: number) => `M${x - 19} ${y} a19 24 0 1 0 38 0 a19 24 0 1 0 -38 0 Z`;

/** Her hair when she leans on him: the head tilted onto his shoulder, a sheen along its crown, the hair falling from it. */
function HairLeaning() {
  const { x, y, tilt } = LEANING_HEAD;
  return (
    <>
      <g className="homecoming-hair">
        <Lit id="hc-her-hair" d={HAIR_FALLING} paint={HER_HAIR} shade={10} rim={4} />
      </g>
      <g transform={`rotate(${tilt} ${x} ${y})`}>
        <Lit id="hc-her-head" d={headAt(x, y)} paint={HER_HAIR} shade={7} rim={4} />
        <path
          d={`M${x - 6} ${y - 21} q14 4 18 20`}
          fill="none"
          stroke={HER_HAIR.rim}
          strokeWidth={3}
          strokeLinecap="round"
          opacity={0.7}
        />
      </g>
    </>
  );
}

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
      <g transform={turned ? 'rotate(-7 800 722)' : undefined}>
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
          {turned ? (
            <HairLeaning />
          ) : (
            <g className="homecoming-hair">
              <Lit id="hc-her-hair" d={HAIR_LOOKING_OUT} paint={HER_HAIR} shade={10} rim={4} />
            </g>
          )}
        </g>
      </g>
    </g>
  );
}

/** Where Cicka is, `come` from 0 (near us, down the boards) to 1 (beside her on the edge), in stepped strides. */
function cickaPlace(come: number) {
  const steps = Math.round(come * 24);
  const s = steps / 24;
  return { x: 1360 - s * 410, y: 868 - s * 146, scale: 1.25 - s * 0.3, stride: steps % 2 === 0 };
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
