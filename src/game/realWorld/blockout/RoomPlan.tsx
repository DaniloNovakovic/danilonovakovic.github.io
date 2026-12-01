import { Fragment, type ReactNode } from 'react';
import {
  footprintOf,
  REAL_WORLD_CELL,
  type Area,
  type Facing,
  type RealWorldRoom,
  type WallFinish
} from '@/game/core/realWorld/labRoom';
import { lightAt, STEALTH } from '@/game/core/realWorld/stealth';
import type { Actor, BlockoutPlan, DraftProp, Mark, MarkKind } from './blockout';

/**
 * A blockout drawn top-down (#207): walls and doors by cell, the furniture's
 * real footprints, the light the strips throw (as the stealth rules see it),
 * the aliens' rounds, and the encounter's marks. Dev only: rendered by its
 * Storybook stories, never by the game.
 */

const CELL = REAL_WORLD_CELL;
const INK = '#1a1a1a';
const PAPER = '#fbfbf9';
const ROUND = '#d63384';
/** How many screen pixels a metre takes. */
const DEFAULT_SCALE = 14;
/** Light is sampled on this grid, in metres. */
const LIGHT_STEP = 0.5;

const FINISH_TINT: Readonly<Record<WallFinish, string>> = {
  tiles: '#e3eef1',
  panelling: '#f2e6d6',
  security: '#f6e0e0',
  service: '#e7e9dc',
  bridge: '#e2e5f3'
};

/** What each wall-map character is, for the legend and the drawing. */
const CELL_KEY: Readonly<Record<string, { label: string; fill: string; glyph?: string }>> = {
  '#': { label: 'wall', fill: INK },
  P: { label: 'sliding door (opens for anyone)', fill: '#9a9a9a', glyph: 'P' },
  S: { label: 'service door (opens for drones)', fill: '#3f8f7f', glyph: 'S' },
  L: { label: 'locked door (a terminal opens it)', fill: '#c0392b', glyph: 'L' },
  D: { label: 'locked door', fill: '#c0392b', glyph: 'D' },
  V: { label: 'vent grate', fill: '#6b6b6b', glyph: 'V' },
  M: { label: 'wall monitor', fill: '#3b6fb6', glyph: 'M' },
  A: { label: 'armoury cage', fill: '#d9822b', glyph: 'A' },
  W: { label: 'window onto space', fill: '#7fb3e6', glyph: 'W' },
  E: { label: 'escape pod hatch', fill: '#8e5bb5', glyph: 'E' }
};

const MARK_STYLE: Readonly<Record<MarkKind, { fill: string; glyph: string }>> = {
  camera: { fill: '#c0392b', glyph: 'C' },
  console: { fill: '#3b6fb6', glyph: 'T' },
  alarm: { fill: '#d9822b', glyph: '!' },
  checkpoint: { fill: '#2e8b57', glyph: '✓' },
  pod: { fill: '#8e5bb5', glyph: 'E' },
  seat: { fill: INK, glyph: '★' },
  dock: { fill: '#3f8f7f', glyph: 'D' },
  note: { fill: '#777', glyph: '?' }
};

const words = (kind: string) => kind.replace(/([A-Z])/g, ' $1').toLowerCase();

/** A yaw (0 north, π/2 west) as a step on the plan. */
const headingOf = (yaw: number) => ({ dx: -Math.sin(yaw), dz: -Math.cos(yaw) });

const FACING_STEP: Readonly<Record<Facing, { dx: number; dz: number }>> = {
  north: { dx: 0, dz: -1 },
  south: { dx: 0, dz: 1 },
  east: { dx: 1, dz: 0 },
  west: { dx: -1, dz: 0 }
};

const shiftOf = (room: RealWorldRoom, base: RealWorldRoom) => ({
  x: (room.offset?.x ?? 0) - (base.offset?.x ?? 0),
  z: (room.offset?.z ?? 0) - (base.offset?.z ?? 0)
});

function boundsOf(plan: BlockoutPlan): Area {
  if (plan.view) return plan.view;
  const rooms = [{ room: plan.room, shift: { x: 0, z: 0 } }];
  for (const ghost of plan.ghosts ?? []) rooms.push({ room: ghost.room, shift: shiftOf(ghost.room, plan.room) });
  let area: Area = { x0: Infinity, z0: Infinity, x1: -Infinity, z1: -Infinity };
  for (const { room, shift } of rooms) {
    const cols = Math.max(...room.walls.map((row) => row.length));
    area = {
      x0: Math.min(area.x0, shift.x),
      z0: Math.min(area.z0, shift.z),
      x1: Math.max(area.x1, shift.x + cols * CELL),
      z1: Math.max(area.z1, shift.z + room.walls.length * CELL)
    };
  }
  return area;
}

function Walls({ room, faint = false }: { room: RealWorldRoom; faint?: boolean }) {
  const cells: ReactNode[] = [];
  room.walls.forEach((row, rowIndex) => {
    [...row].forEach((char, colIndex) => {
      if (char === ' ' || char === '.') return;
      const x = colIndex * CELL;
      const z = rowIndex * CELL;
      const key = CELL_KEY[char] ?? { label: char, fill: '#999', glyph: char };
      const id = `${rowIndex}:${colIndex}`;
      if (faint) {
        cells.push(
          <rect
            key={id}
            x={x}
            y={z}
            width={CELL}
            height={CELL}
            fill="#3b6fb6"
            fillOpacity={char === '#' ? 0.12 : 0.3}
          />
        );
        return;
      }
      if (char === '#') {
        cells.push(<rect key={id} x={x} y={z} width={CELL} height={CELL} fill={INK} />);
        return;
      }
      cells.push(
        <g key={id}>
          <rect x={x} y={z} width={CELL} height={CELL} fill={key.fill} fillOpacity={0.85} />
          <text
            x={x + CELL / 2}
            y={z + CELL / 2}
            fontSize={1.3}
            fill={PAPER}
            textAnchor="middle"
            dominantBaseline="central"
          >
            {key.glyph}
          </text>
        </g>
      );
    });
  });
  return <g>{cells}</g>;
}

function Floor({ room }: { room: RealWorldRoom }) {
  const cells: ReactNode[] = [];
  room.walls.forEach((row, rowIndex) => {
    [...row].forEach((char, colIndex) => {
      if (char !== '.') return;
      const x = colIndex * CELL;
      const z = rowIndex * CELL;
      const finish = room.finishes?.find(
        ({ area }) =>
          x + CELL / 2 >= area.x0 && x + CELL / 2 <= area.x1 && z + CELL / 2 >= area.z0 && z + CELL / 2 <= area.z1
      )?.finish;
      cells.push(
        <rect
          key={`${rowIndex}:${colIndex}`}
          x={x}
          y={z}
          width={CELL}
          height={CELL}
          fill={finish ? FINISH_TINT[finish] : PAPER}
        />
      );
    });
  });
  return <g>{cells}</g>;
}

/** The strips' pools, as the stealth rules light them: dark is ambient, full yellow is a pool's core. */
function Light({ room }: { room: RealWorldRoom }) {
  const samples: ReactNode[] = [];
  room.walls.forEach((row, rowIndex) => {
    [...row].forEach((char, colIndex) => {
      if (char !== '.') return;
      for (let dz = 0; dz < CELL; dz += LIGHT_STEP) {
        for (let dx = 0; dx < CELL; dx += LIGHT_STEP) {
          const x = colIndex * CELL + dx;
          const z = rowIndex * CELL + dz;
          const lit = (lightAt(room, x + LIGHT_STEP / 2, z + LIGHT_STEP / 2) - STEALTH.ambient) / (1 - STEALTH.ambient);
          if (lit < 0.03) continue;
          samples.push(
            <rect
              key={`${x}:${z}`}
              x={x}
              y={z}
              width={LIGHT_STEP}
              height={LIGHT_STEP}
              fill="#f5c542"
              fillOpacity={lit * 0.6}
            />
          );
        }
      }
    });
  });
  const strips = (room.strips ?? []).map(({ x, z }) => (
    <rect
      key={`strip ${x}:${z}`}
      x={x - 0.8}
      y={z - 0.175}
      width={1.6}
      height={0.35}
      fill="#e0a800"
      stroke={INK}
      strokeWidth={0.05}
    />
  ));
  return (
    <g>
      {samples}
      {strips}
    </g>
  );
}

function Piece({
  x,
  z,
  halfX,
  halfZ,
  facing,
  label,
  draft
}: {
  x: number;
  z: number;
  halfX: number;
  halfZ: number;
  facing: Facing;
  label: string;
  draft?: boolean;
}) {
  const front = FACING_STEP[facing];
  const fx = x + front.dx * halfX;
  const fz = z + front.dz * halfZ;
  const along = front.dx ? { x: 0, z: halfZ } : { x: halfX, z: 0 };
  return (
    <g>
      <rect
        x={x - halfX}
        y={z - halfZ}
        width={halfX * 2}
        height={halfZ * 2}
        fill={draft ? '#fff3c4' : '#ffffff'}
        stroke={INK}
        strokeWidth={0.08}
        strokeDasharray={draft ? '0.3 0.2' : undefined}
      />
      <line x1={fx - along.x} y1={fz - along.z} x2={fx + along.x} y2={fz + along.z} stroke={INK} strokeWidth={0.22} />
      <text
        x={x}
        y={z}
        fontSize={0.5}
        fill={INK}
        textAnchor="middle"
        dominantBaseline="central"
        transform={halfZ > halfX ? `rotate(-90 ${x} ${z})` : undefined}
      >
        {label}
      </text>
    </g>
  );
}

function Furniture({ room, faint = false }: { room: RealWorldRoom; faint?: boolean }) {
  return (
    <g opacity={faint ? 0.35 : 1}>
      {room.furniture.map((piece, index) => {
        const footprint = footprintOf(piece);
        const label = words(piece.kind);
        if ('radius' in footprint) {
          const front = FACING_STEP[piece.facing];
          return (
            <g key={index}>
              <circle
                cx={footprint.x}
                cy={footprint.z}
                r={footprint.radius}
                fill="#ffffff"
                stroke={INK}
                strokeWidth={0.08}
              />
              <circle
                cx={footprint.x + front.dx * footprint.radius}
                cy={footprint.z + front.dz * footprint.radius}
                r={0.14}
                fill={INK}
              />
              <text
                x={footprint.x}
                y={footprint.z}
                fontSize={0.45}
                fill={INK}
                textAnchor="middle"
                dominantBaseline="central"
              >
                {label}
              </text>
            </g>
          );
        }
        return <Piece key={index} {...footprint} facing={piece.facing} label={label} />;
      })}
    </g>
  );
}

function Props({ props }: { props: readonly DraftProp[] }) {
  return (
    <g>
      {props.map((prop, index) => {
        const sideways = prop.facing === 'east' || prop.facing === 'west';
        return (
          <Piece
            key={index}
            x={prop.x}
            z={prop.z}
            halfX={(sideways ? prop.depth : prop.width) / 2}
            halfZ={(sideways ? prop.width : prop.depth) / 2}
            facing={prop.facing}
            label={prop.label}
            draft
          />
        );
      })}
    </g>
  );
}

function Rounds({ actors }: { actors: readonly Actor[] }) {
  return (
    <g>
      {actors.map((actor) => {
        const points = actor.posts.map(({ x, z }) => `${x},${z}`).join(' ');
        const first = actor.posts[0];
        return (
          <g key={actor.name}>
            <polyline points={points} fill="none" stroke={ROUND} strokeWidth={0.12} strokeDasharray="0.5 0.25" />
            {actor.posts.map((post, index) => {
              const look = post.look === undefined ? null : headingOf(post.look);
              return (
                <Fragment key={index}>
                  <circle cx={post.x} cy={post.z} r={0.28} fill={ROUND} />
                  {look && (
                    <line
                      x1={post.x}
                      y1={post.z}
                      x2={post.x + look.dx * 1.4}
                      y2={post.z + look.dz * 1.4}
                      stroke={ROUND}
                      strokeWidth={0.14}
                    />
                  )}
                  {post.wait ? (
                    <text x={post.x + 0.4} y={post.z + 0.7} fontSize={0.45} fill={ROUND}>
                      {post.wait}s
                    </text>
                  ) : null}
                </Fragment>
              );
            })}
            {first && (
              <text x={first.x + 0.4} y={first.z - 0.45} fontSize={0.55} fontWeight={700} fill={ROUND}>
                {actor.name}
              </text>
            )}
          </g>
        );
      })}
    </g>
  );
}

function Marks({ marks }: { marks: readonly Mark[] }) {
  return (
    <g>
      {marks.map((mark, index) => {
        const style = MARK_STYLE[mark.kind];
        const look = mark.look === undefined ? null : headingOf(mark.look);
        return (
          <g key={index}>
            {look && (
              <line
                x1={mark.x}
                y1={mark.z}
                x2={mark.x + look.dx * 2.5}
                y2={mark.z + look.dz * 2.5}
                stroke={style.fill}
                strokeWidth={0.12}
                strokeDasharray="0.3 0.2"
              />
            )}
            <circle cx={mark.x} cy={mark.z} r={0.42} fill={style.fill} stroke={PAPER} strokeWidth={0.06} />
            <text x={mark.x} y={mark.z} fontSize={0.5} fill={PAPER} textAnchor="middle" dominantBaseline="central">
              {style.glyph}
            </text>
            <text x={mark.x + 0.55} y={mark.z + 0.2} fontSize={0.45} fill={style.fill}>
              {mark.label}
            </text>
          </g>
        );
      })}
    </g>
  );
}

/** Metres along the edges, a tick every cell. */
function Grid({ area }: { area: Area }) {
  const lines: ReactNode[] = [];
  const startX = Math.ceil(area.x0 / CELL) * CELL;
  const startZ = Math.ceil(area.z0 / CELL) * CELL;
  for (let x = startX; x <= area.x1; x += CELL) {
    lines.push(
      <line
        key={`x${x}`}
        x1={x}
        y1={area.z0}
        x2={x}
        y2={area.z1}
        stroke="#000"
        strokeOpacity={0.06}
        strokeWidth={0.05}
      />
    );
    lines.push(
      <text key={`xt${x}`} x={x + 0.15} y={area.z0 + 0.6} fontSize={0.45} fill="#888">
        {x}
      </text>
    );
  }
  for (let z = startZ; z <= area.z1; z += CELL) {
    lines.push(
      <line
        key={`z${z}`}
        x1={area.x0}
        y1={z}
        x2={area.x1}
        y2={z}
        stroke="#000"
        strokeOpacity={0.06}
        strokeWidth={0.05}
      />
    );
    lines.push(
      <text key={`zt${z}`} x={area.x0 + 0.15} y={z - 0.15} fontSize={0.45} fill="#888">
        {z}
      </text>
    );
  }
  return <g>{lines}</g>;
}

export interface RoomPlanProps {
  plan: BlockoutPlan;
  /** Screen pixels per metre. */
  scale?: number;
  /** Draw the light the strips throw. */
  showLight?: boolean;
  /** Draw the aliens' rounds. */
  showRounds?: boolean;
}

export function RoomPlan({ plan, scale = DEFAULT_SCALE, showLight = true, showRounds = true }: RoomPlanProps) {
  const area = boundsOf(plan);
  const width = area.x1 - area.x0;
  const height = area.z1 - area.z0;
  return (
    <svg
      role="img"
      aria-label="Room blockout, seen from above"
      width={width * scale}
      height={height * scale}
      viewBox={`${area.x0} ${area.z0} ${width} ${height}`}
      style={{ background: '#f4f1ea', fontFamily: 'ui-monospace, monospace', display: 'block' }}
    >
      <Floor room={plan.room} />
      {showLight && <Light room={plan.room} />}
      <Grid area={area} />
      <Walls room={plan.room} />
      <Furniture room={plan.room} />
      <Props props={plan.props ?? []} />
      {(plan.ghosts ?? []).map(({ room, label }) => {
        const shift = shiftOf(room, plan.room);
        return (
          <g key={label} transform={`translate(${shift.x} ${shift.z})`} pointerEvents="none">
            <Walls room={room} faint />
            <Furniture room={room} faint />
            <text x={CELL * 1.2} y={CELL * 1.6} fontSize={1} fontWeight={700} fill="#3b6fb6">
              {label}
            </text>
          </g>
        );
      })}
      {showRounds && <Rounds actors={plan.actors ?? []} />}
      <Marks marks={plan.marks ?? []} />
    </svg>
  );
}

/** What the symbols mean. */
export function RoomPlanLegend() {
  const swatch = (fill: string, glyph?: string) => (
    <svg width={18} height={18} viewBox="0 0 3 3" aria-hidden>
      <rect width={3} height={3} fill={fill} />
      {glyph && (
        <text x={1.5} y={1.5} fontSize={1.6} fill={PAPER} textAnchor="middle" dominantBaseline="central">
          {glyph}
        </text>
      )}
    </svg>
  );
  const rows: Array<{ key: string; icon: ReactNode; label: string }> = [
    ...Object.entries(CELL_KEY).map(([char, { label, fill, glyph }]) => ({
      key: char,
      icon: swatch(fill, glyph),
      label
    })),
    ...Object.entries(MARK_STYLE).map(([kind, { fill, glyph }]) => ({
      key: kind,
      icon: swatch(fill, glyph),
      label: kind
    })),
    { key: 'light', icon: swatch('#f5c542'), label: 'light (as the stealth rules see it)' },
    { key: 'round', icon: swatch(ROUND), label: "an alien's round: posts, waits, looks" },
    { key: 'draft', icon: swatch('#fff3c4'), label: 'draft prop (no game piece yet)' }
  ];
  return (
    <ul
      style={{
        display: 'grid',
        gridTemplateColumns: 'repeat(auto-fill, minmax(220px, 1fr))',
        gap: 6,
        fontSize: 12,
        listStyle: 'none',
        padding: 0
      }}
    >
      {rows.map(({ key, icon, label }) => (
        <li key={key} style={{ display: 'flex', gap: 8, alignItems: 'center' }}>
          {icon}
          {label}
        </li>
      ))}
    </ul>
  );
}
