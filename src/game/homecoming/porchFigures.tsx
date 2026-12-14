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
    ? 'M740 566 C760 580 774 604 776 632 L758 640 C754 614 746 596 732 584 Z'
    : 'M740 566 C758 584 766 616 764 652 L746 656 C748 622 742 598 732 584 Z';
  return (
    <g>
      {/* The guitar: its body's curve past his left hip (upper bout, waist, lower bout), the neck out to the left. */}
      <Lit
        id="hc-guitar"
        d="M664 628 C636 620 606 636 606 660 C606 676 622 682 620 692 C618 700 590 702 588 714 C588 720 592 723 598 723 L666 723 L666 628 Z"
        paint={WOOD}
        shade={10}
      />
      <Lit id="hc-jeans" d="M636 708 L744 708 L752 726 L628 726 Z" paint={JEANS} shade={10} />
      {/* Everything above the hips leans a little toward her. */}
      <g transform="rotate(3 690 722)">
        <Lit id="hc-guitar-neck" d="M652 654 L576 572 L583 565 L658 646 Z" paint={NECK_WOOD} shade={4} rim={2} />
        <Lit id="hc-headstock" d="M583 565 L573 543 Q564 542 563 551 L576 572 Z" paint={NECK_WOOD} shade={4} rim={2} />
        {/* His left arm out along the neck, the hand on it. */}
        <Lit
          id="hc-his-left-arm"
          d="M646 566 C630 574 618 586 606 600 L620 612 C630 600 642 594 654 590 Z"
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
        {/* His back, in the sweater: sloped, rounded shoulders, a relaxed curve. */}
        <Lit
          id="hc-sweater"
          d="M640 720 C632 690 624 642 627 606 C628 584 636 570 650 562 C662 555 672 548 680 544 L700 544 C710 548 722 555 734 562 C750 570 757 588 755 610 C752 650 748 692 742 720 Z"
          paint={SWEATER}
          shade={22}
          rim={4}
        />
        <Lit id="hc-his-right-arm" d={elbow} paint={SWEATER} shade={8} />
        {/* A small head on a strong neck, the hair cut short above it. */}
        <Lit id="hc-his-neck" d="M676 512 L704 512 L710 550 L670 550 Z" paint={SKIN} shade={7} rim={2} />
        <g transform="translate(0 12)">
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
      </g>
      {strummed && <StrumMarks />}
    </g>
  );
}

/** A few curls of light off the strings: the strum seen as well as heard. */
function StrumMarks() {
  return (
    <g fill="none" stroke="#fff1cf" strokeLinecap="round" strokeWidth={4} opacity={0.85} data-testid="strum-marks">
      <path d="M604 634 q-14 -8 -12 -24" />
      <path d="M592 660 q-16 -2 -22 -16" />
      <path d="M584 690 q-16 2 -24 -10" />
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
