// @vitest-environment happy-dom
import { afterEach, describe, expect, it } from 'vitest';
import { cleanup, render } from '@testing-library/react';
import { SHIP_SKIPPED, startFlight, type Flight } from '@/game/core/realWorld/flight/flight';
import { FLIGHT_HOME } from '@/game/core/realWorld/flight/flightPlan';
import { firstWave } from '@/game/core/realWorld/flight/stages';
import { MothershipLayer } from './MothershipPlan';

/** The mothership's flat drawing for the FlightPlan story (#243): what it shows at each turn of the fight. */

const PLAN = FLIGHT_HOME;
const fight = (): Flight => startFlight(SHIP_SKIPPED, PLAN, firstWave(PLAN, 'mothership'));

function draw(flight: Flight) {
  return render(
    <svg>
      <MothershipLayer plan={PLAN} flight={flight} sx={(x) => x} sy={(y) => y} scale={10} />
    </svg>
  ).container;
}

afterEach(cleanup);

describe('the mothership drawn flat', () => {
  it('draws nothing outside its fight', () => {
    const before = startFlight(SHIP_SKIPPED, PLAN, 0);
    expect(before.mothership).toBeNull();
    expect(draw(before).querySelector('g')).toBeNull();
  });

  it('draws its hull, hangar and every emitter, lit, at full strength', () => {
    const svg = draw(fight());
    const layer = svg.querySelector('svg > g')!;
    expect(layer.getAttribute('opacity')).toBe('1');
    expect(svg.querySelectorAll('circle[fill="url(#hatch)"]')).toHaveLength(PLAN.mothership.hull.length);
    expect(svg.querySelectorAll('rect')).toHaveLength(1);
    expect([...svg.querySelectorAll('text')].map((text) => text.textContent)).not.toContain('✕');
  });

  it('crosses out an emitter once it is shot out, and fades once it has turned away', () => {
    const start = fight();
    const shotOut: Flight = {
      ...start,
      mothership: {
        ...start.mothership!,
        emitters: start.mothership!.emitters.map((_, i) => (i === 0 ? PLAN.mothership.emitter.toughness : 0)),
        out: { t: start.t, at: { x: 0, y: 20 } }
      }
    };
    const svg = draw(shotOut);
    expect(svg.querySelector('svg > g')!.getAttribute('opacity')).toBe('0.35');
    expect([...svg.querySelectorAll('text')].filter((text) => text.textContent === '✕')).toHaveLength(1);
  });
});
