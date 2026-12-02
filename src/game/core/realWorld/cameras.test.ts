import { describe, expect, it } from 'vitest';
import { cameraYaw, CAMERA, hackCamera, meterOf, startCamera, stepCamera, type Camera } from './cameras';
import { angleBetween } from './patrol';
import { DECK_ESCAPE, SHIP_DECK } from './shipDeck';
import { lightAt } from './stealth';

const DT = 1 / 30;
const [west] = DECK_ESCAPE.hack.cameras;
/** Lit, in front of the service passage's door: straight down the west camera's look, under the door's strip. */
const underIt = { x: west.lens.x - Math.sin(west.look) * 2.6, z: west.lens.z - Math.cos(west.look) * 2.6 };

function run(camera: Camera, seconds: number, player: { x: number; z: number } | null = null) {
  let raised = 0;
  for (let t = 0; t < seconds - 1e-9; t += DT) {
    const step = stepCamera(SHIP_DECK, true, west, camera, player, 1, DT);
    camera = step.camera;
    if (step.raised) raised++;
  }
  return { camera, raised };
}

describe('a camera (#188)', () => {
  it('sweeps slowly from side to side across the corridor, and back', () => {
    let camera = startCamera(west);
    const yaws: number[] = [];
    for (let t = 0; t < west.period; t += DT) {
      camera = stepCamera(SHIP_DECK, true, west, camera, null, 1, DT).camera;
      yaws.push(cameraYaw(west, camera));
    }
    expect(camera.state).toBe('sweeping');
    expect(Math.max(...yaws) - west.look).toBeCloseTo(west.sweep, 1);
    expect(west.look - Math.min(...yaws)).toBeCloseTo(west.sweep, 1);
    // Slowly: never more than a fraction of a radian a second.
    const fastest = Math.max(...yaws.slice(1).map((yaw, i) => Math.abs(angleBetween(yaws[i], yaw)) / DT));
    expect(fastest).toBeLessThan(1);
    // Back where it started after a whole sweep.
    expect(Math.abs(angleBetween(cameraYaw(west, camera), cameraYaw(west, startCamera(west))))).toBeLessThan(0.05);
  });

  it('notices Danilo lit in its cone: the "?" meter fills and it stops sweeping to stare', () => {
    expect(lightAt(SHIP_DECK, underIt.x, underIt.z)).toBeGreaterThan(0.8);
    // Wait until it looks straight down the middle, at him.
    let camera = startCamera(west);
    while (Math.abs(angleBetween(cameraYaw(west, camera), west.look)) > 0.05)
      camera = stepCamera(SHIP_DECK, true, west, camera, null, 1, DT).camera;
    const seen = run(camera, 0.2, underIt).camera;
    expect(seen.state).toBe('noticing');
    expect(meterOf(seen)).toBeGreaterThan(0.1);
    expect(meterOf(seen)).toBeLessThan(1);
    expect(cameraYaw(west, seen)).toBeCloseTo(cameraYaw(west, camera));
    // Out of sight, the meter drains, and it sweeps on from where it stopped.
    const lost = run(seen, 3).camera;
    expect(lost.state).toBe('sweeping');
    expect(meterOf(lost)).toBe(0);
  });

  it('only sees a few steps into the dark, and nothing behind it', () => {
    let camera = startCamera(west);
    for (let t = 0; t < west.period; t += DT) {
      // Down the dark corridor, well out of its pool.
      const step = stepCamera(SHIP_DECK, true, west, camera, { x: west.lens.x - 6.5, z: 50 }, 1, DT);
      camera = step.camera;
      expect(camera.state).toBe('sweeping');
    }
    // Behind the wall it hangs on.
    expect(run(startCamera(west), west.period, { x: west.lens.x, z: west.lens.z - 3 }).camera.state).toBe('sweeping');
  });

  it('raises the alarm itself once its meter is full', () => {
    const { camera, raised } = run(startCamera(west), west.period, underIt);
    expect(raised).toBeGreaterThan(0);
    expect(camera.state).not.toBe('dead');
  });

  it('hacked off, it sees nothing for ~30 s, then comes back sweeping', () => {
    const off = hackCamera(startCamera(west));
    expect(off.state).toBe('hacked');
    expect(CAMERA.offSeconds).toBeCloseTo(30, -1);
    const still = run(off, CAMERA.offSeconds - 1, underIt);
    expect(still.camera.state).toBe('hacked');
    expect(still.raised).toBe(0);
    expect(meterOf(still.camera)).toBe(0);
    const back = run(still.camera, 1.5).camera;
    expect(back.state).toBe('sweeping');
    expect(run(back, west.period, underIt).raised).toBeGreaterThan(0);
  });
});
