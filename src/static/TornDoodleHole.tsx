import { useId } from 'react';

/** Outline of the doodle (head, hoodie, backpack, legs) in its 48x65 viewBox, clockwise from the left of the neck. */
function silhouette(): [number, number][] {
  const head: [number, number][] = [];
  for (let degrees = 115; degrees <= 425; degrees += 15) {
    const angle = (degrees * Math.PI) / 180;
    head.push([24 + 13.5 * Math.cos(angle), 16 + 13.5 * Math.sin(angle)]);
  }
  return [
    ...head,
    [35.5, 23],
    [35.5, 47.5],
    [32, 47.5],
    [32, 61],
    [28, 61],
    [28, 47.5],
    [20, 47.5],
    [20, 61],
    [16, 61],
    [16, 47.5],
    [12.5, 47.5],
    [12.5, 45.5],
    [6.5, 45.5],
    [6.5, 26.5],
    [12.5, 26.5],
    [12.5, 23]
  ];
}

/** Breaks each edge into ~1.6-unit steps nudged in and out, so the cut reads as torn rather than scissored. */
function tornPath(points: [number, number][]): string {
  const out: string[] = [];
  let step = 0;
  points.forEach(([x1, y1], index) => {
    const [x2, y2] = points[(index + 1) % points.length]!;
    const length = Math.hypot(x2 - x1, y2 - y1);
    const pieces = Math.max(1, Math.round(length / 1.6));
    // Unit normal to this edge, for the in/out nudge.
    const nx = -(y2 - y1) / (length || 1);
    const ny = (x2 - x1) / (length || 1);
    for (let i = 0; i < pieces; i += 1) {
      const t = i / pieces;
      const nudge = [0.5, -0.3, 0.15, -0.55, 0.3, -0.15][step % 6]!;
      step += 1;
      out.push(`${(x1 + (x2 - x1) * t + nx * nudge).toFixed(2)},${(y1 + (y2 - y1) * t + ny * nudge).toFixed(2)}`);
    }
  });
  return `M${out.join(' L')} Z`;
}

const HOLE = tornPath(silhouette());

/**
 * The hole the doodle tore climbing out of the About Me photo: the card behind
 * shows through a ragged cut-out of his shape, with the photo's torn white edge
 * around it. A small nod to the interactive version, where he really is loose.
 */
export function TornDoodleHole({ className }: { className?: string }) {
  const clipId = useId();
  return (
    <svg viewBox="0 0 48 65" overflow="visible" className={className} aria-hidden>
      <path d={HOLE} fill="#fff" transform="translate(0.8 0.8)" />
      <path d={HOLE} fill="#d9cfbb" stroke="#1a1a1a" strokeOpacity={0.25} strokeWidth={0.6} strokeLinejoin="round" />
      <path
        d={HOLE}
        fill="none"
        stroke="#1a1a1a"
        strokeOpacity={0.12}
        strokeWidth={2.5}
        transform="translate(0.6 0.9)"
        clipPath={`url(#${clipId})`}
      />
      <clipPath id={clipId}>
        <path d={HOLE} />
      </clipPath>
    </svg>
  );
}
