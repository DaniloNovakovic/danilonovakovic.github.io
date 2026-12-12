import { describe, expect, it } from 'vitest';
import { beaconsOf, LAB_ROOM, SHIP_DECK } from '@/game/core/realWorld';
import { BEACON_FLASH_HZ, beaconPool } from './alarmLights';
import { fakeAudio } from './fakeAudio';
import { chimeFor, createKlaxon, klaxonLoudness } from './klaxon';

/**
 * The alarm, seen and heard (#268): the beacons never flash faster than is
 * safe, the PA chimes as the level changes, and the klaxon sounds only on
 * alarm, louder by a beacon, quieter through a wall and under reduced motion.
 */

const [door] = beaconsOf(SHIP_DECK);
const byTheDoor = { room: SHIP_DECK, x: door.x + 0.5, z: door.z };

describe('the beacons’ light (#268)', () => {
  it('flashes under 3 Hz, the photosensitivity limit', () => {
    expect(BEACON_FLASH_HZ).toBeLessThanOrEqual(3);
  });

  it('pulses as the beams sweep past, and holds steady under reduced motion', () => {
    const seen = [0, 0.1, 0.2, 0.3, 0.4].map((seconds) => beaconPool(seconds, false));
    expect(Math.max(...seen) - Math.min(...seen)).toBeGreaterThan(0.1);
    for (const seconds of [0, 0.1, 0.2, 0.3]) expect(beaconPool(seconds, true)).toBe(beaconPool(0, true));
  });
});

describe('the PA and the klaxon (#268)', () => {
  it('chimes as the level changes: falling for trouble, rising for the all clear', () => {
    expect(chimeFor('calm', 'calm')).toEqual([]);
    expect(chimeFor('calm', 'alarm')).toHaveLength(3);
    const search = chimeFor('calm', 'alert');
    expect(search[0]).toBeGreaterThan(search[1]);
    const clear = chimeFor('alert', 'calm');
    expect(clear[0]).toBeLessThan(clear[1]);
  });

  it('is heard everywhere, louder by a beacon, quieter through a wall, held lower under reduced motion', () => {
    expect(klaxonLoudness(1, true, false)).toBeGreaterThan(klaxonLoudness(30, true, false));
    expect(klaxonLoudness(30, true, false)).toBeGreaterThan(0);
    expect(klaxonLoudness(4, false, false)).toBeLessThan(klaxonLoudness(4, true, false));
    expect(klaxonLoudness(1, true, true)).toBeLessThan(klaxonLoudness(1, true, false));
    expect(klaxonLoudness(1, true, true)).toBeGreaterThan(0);
  });

  it('sounds on alarm only, upstairs too, and stops when it comes down', () => {
    const fake = fakeAudio();
    const klaxon = createKlaxon(fake.audio, false);
    klaxon.show('calm', byTheDoor);
    expect(fake.playing.size).toBe(0);
    klaxon.show('alarm', byTheDoor);
    // The chime's three bells, and the klaxon's two horns, sounding on.
    expect(fake.started.length).toBe(5);
    expect(fake.playing.size).toBe(2);
    klaxon.show('alarm', { room: LAB_ROOM, x: 20, z: 20 });
    expect(fake.started.length).toBe(5);
    fake.end();
    klaxon.show('alert', byTheDoor);
    // Two bells for the search; the horns stopped.
    expect(fake.started.length).toBe(7);
    expect(fake.playing.size).toBe(0);
  });

  it('goes quiet when hushed or with nobody to hear it, and stays silent where Web Audio won’t start', () => {
    const fake = fakeAudio();
    const klaxon = createKlaxon(fake.audio, false);
    klaxon.show('alarm', byTheDoor);
    klaxon.hush();
    klaxon.show('alarm', null);
    fake.end();
    const horns = fake.started.length;
    klaxon.show('alarm', null);
    expect(fake.started.length).toBe(horns);
    const silent = createKlaxon({ context: () => null }, false);
    expect(() => {
      silent.show('alarm', byTheDoor);
      silent.dispose();
    }).not.toThrow();
  });
});
