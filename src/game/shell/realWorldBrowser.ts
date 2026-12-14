import type { RealWorldOptions } from '@/game/realWorld';
import type { FlightOptions } from '@/game/realWorld/flight';
/** Browser checks for the real-world takeover (ADR-0007), kept out of the Three.js chunk. */
/**
 * Wake up takes the whole screen. Not for a browser an agent or test drives
 * (`navigator.webdriver`): a headed run would take over the screen someone,
 * or another agent, is using.
 */
export function requestFullscreenQuietly() {
  if (typeof document === 'undefined' || document.fullscreenElement || navigator.webdriver) return;
  document.documentElement.requestFullscreen?.().catch(() => {});
}

/** Leave fullscreen if Wake up entered it, so the way back is the page as it was. */
export function exitFullscreenQuietly() {
  if (typeof document === 'undefined' || !document.fullscreenElement) return;
  document.exitFullscreen?.().catch(() => {});
}

export function hasWebGL(): boolean {
  try {
    const canvas = document.createElement('canvas');
    return Boolean(canvas.getContext('webgl2') ?? canvas.getContext('webgl'));
  } catch {
    return false;
  }
}

/**
 * Dev only, for playtests and browser checks:
 * - `?rw=deck` wakes up on the ship deck, skipping the lab and the vent.
 * - `&at=x,z[,yaw]` wakes up there instead (room-local metres, yaw in radians).
 * - `?armed=1` wakes up on the deck already armed: break called, armoury open,
 *   blaster in hand, standing in the armoury (or `&at=`).
 * - `&cones=1` draws every watcher's pink sight cone (#270), for tuning.
 * - Under Playwright (`navigator.webdriver`), losing the pointer lock doesn't pause.
 */
export function devOptions(search: string, automated: boolean): RealWorldOptions {
  const params = new URLSearchParams(search);
  const [x, z, yaw = 0] = (params.get('at') ?? '').split(',').map(Number);
  const armed = params.get('armed') === '1';
  return {
    start: armed || params.get('rw') === 'deck' ? 'deck' : 'lab',
    ...(armed ? { armed } : {}),
    ...(Number.isFinite(x) && Number.isFinite(z) && params.has('at') ? { at: { x, z, yaw: yaw || 0 } } : {}),
    ...(automated ? { automated } : {}),
    ...(params.get('cones') === '1' ? { cones: true } : {})
  };
}

/**
 * Dev only: `?rw=flight` (which `?oob=flight` leaves behind) wakes straight into
 * the flight home, skipping the ship; anything else starts on the ship.
 */
export function devStage(search: string): 'ship' | 'flight' {
  return new URLSearchParams(search).get('rw') === 'flight' ? 'flight' : 'ship';
}

/** Dev only: `?rw=home` (which `?oob=home` leaves behind) wakes straight into the homecoming (#318). */
export const devHome = (search: string) => new URLSearchParams(search).get('rw') === 'home';

/**
 * Dev only: `&fled=1` on a flight start (`?oob=flight&fled=1`) flies as if the
 * crew had fled the ship by pod, so their pods drift by in the formation;
 * `&gentle=1` starts it with the gentler fire (#279); `&stage=2` (1 to 4) starts
 * at that stage's checkpoint (#280), with the weapons the earlier ones offer.
 */
/** `&stage=N`, counting from 1, as the flight's stage index (from 0); none if it isn't a whole number from 1. */
function stageAsked(query: URLSearchParams): { stage: number } | null {
  const asked = Number(query.get('stage'));
  return Number.isInteger(asked) && asked >= 1 ? { stage: asked - 1 } : null;
}

export function devFlightOptions(search: string): Pick<FlightOptions, 'crewFled' | 'gentle' | 'stage'> {
  const query = new URLSearchParams(search);
  return {
    ...(query.get('fled') === '1' ? { crewFled: true } : {}),
    ...(query.get('gentle') === '1' ? { gentle: true } : {}),
    ...(stageAsked(query) ?? {})
  };
}
