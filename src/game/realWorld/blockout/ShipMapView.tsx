import { useState, type ReactNode } from 'react';
import { focusOf, frameOf, type ShipMap } from './blockout';
import { RoomPlan, RoomPlanLegend } from './RoomPlan';

/**
 * A ship's blockout as a game-style map (#207): pick a floor, see the others
 * faint over it, zoom, and focus on the part a draft is about. Every floor
 * shares one frame, so switching floors keeps the lift and the rooms lined up.
 */

const ZOOMS = [1, 1.5, 2, 3] as const;

export interface ShipMapViewProps {
  title: string;
  map: ShipMap;
  notes?: readonly string[];
  /** Which floor to open on (index into `map.floors`). */
  floor?: number;
  /** Open zoomed to the floor's `focus`. */
  focused?: boolean;
}

const buttonStyle = (on: boolean) => ({
  padding: '4px 10px',
  border: '1.5px solid #1a1a1a',
  borderRadius: 4,
  background: on ? '#1a1a1a' : '#fbfbf9',
  color: on ? '#fbfbf9' : '#1a1a1a',
  fontSize: 13,
  cursor: 'pointer'
});

function Group({ label, children }: { label: string; children: ReactNode }) {
  return (
    <div role="group" aria-label={label} style={{ display: 'flex', gap: 6, alignItems: 'center', flexWrap: 'wrap' }}>
      <span style={{ fontSize: 12, color: '#555' }}>{label}</span>
      {children}
    </div>
  );
}

export function ShipMapView({ title, map, notes, floor: firstFloor = 0, focused = false }: ShipMapViewProps) {
  const [floor, setFloor] = useState(firstFloor);
  const [zoom, setZoom] = useState<number>(1);
  const [focus, setFocus] = useState(focused);
  const [showOthers, setShowOthers] = useState(true);
  const [showLight, setShowLight] = useState(true);
  const [showRounds, setShowRounds] = useState(true);

  const current = map.floors[floor] ?? map.floors[0];
  if (!current) return null;
  const focusArea = focusOf(current.plan);
  const frame = focus && focusArea ? focusArea : frameOf(map);
  const others = showOthers ? map.floors.filter((other) => other !== current) : [];

  return (
    <div style={{ padding: 16, display: 'grid', gap: 12, color: '#1a1a1a' }}>
      <h2 style={{ fontSize: 18, fontWeight: 700 }}>{title}</h2>
      {notes && (
        <ul style={{ fontSize: 13, maxWidth: 820, paddingLeft: 18, listStyle: 'disc' }}>
          {notes.map((note) => (
            <li key={note}>{note}</li>
          ))}
        </ul>
      )}
      <div style={{ display: 'flex', gap: 18, flexWrap: 'wrap', alignItems: 'center' }}>
        <Group label="Floor">
          {map.floors.map(({ name }, index) => (
            <button
              key={name}
              type="button"
              style={buttonStyle(index === floor)}
              aria-pressed={index === floor}
              onClick={() => setFloor(index)}
            >
              {name}
            </button>
          ))}
        </Group>
        <Group label="Zoom">
          {ZOOMS.map((level) => (
            <button
              key={level}
              type="button"
              style={buttonStyle(level === zoom)}
              aria-pressed={level === zoom}
              onClick={() => setZoom(level)}
            >
              {level === 1 ? 'fit' : `${level}×`}
            </button>
          ))}
        </Group>
        <Group label="Show">
          {focusArea && (
            <button type="button" style={buttonStyle(focus)} aria-pressed={focus} onClick={() => setFocus(!focus)}>
              focus on the draft
            </button>
          )}
          {map.floors.length > 1 && (
            <button
              type="button"
              style={buttonStyle(showOthers)}
              aria-pressed={showOthers}
              onClick={() => setShowOthers(!showOthers)}
            >
              other floors
            </button>
          )}
          <button
            type="button"
            style={buttonStyle(showLight)}
            aria-pressed={showLight}
            onClick={() => setShowLight(!showLight)}
          >
            light
          </button>
          <button
            type="button"
            style={buttonStyle(showRounds)}
            aria-pressed={showRounds}
            onClick={() => setShowRounds(!showRounds)}
          >
            rounds
          </button>
        </Group>
      </div>
      <div style={{ overflow: 'auto', maxWidth: '100%', border: '1px solid #ddd' }}>
        <RoomPlan
          plan={current.plan}
          frame={frame}
          others={others}
          zoom={zoom}
          showLight={showLight}
          showRounds={showRounds}
        />
      </div>
      <RoomPlanLegend />
    </div>
  );
}
