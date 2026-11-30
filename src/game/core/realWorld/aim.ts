/** Where the eye looks: `yaw` as for walking (0 towards -z), `pitch` up is positive. */
export interface View {
  x: number;
  y: number;
  z: number;
  yaw: number;
  pitch: number;
}

export interface Point3 {
  x: number;
  y: number;
  z: number;
}

export function lookDirection({ yaw, pitch }: View): Point3 {
  return {
    x: -Math.sin(yaw) * Math.cos(pitch),
    y: Math.sin(pitch),
    z: -Math.cos(yaw) * Math.cos(pitch)
  };
}

/**
 * How far the look ray passes from `point` and how far along it, or null
 * when the point is behind the eye or out of `reach`.
 */
export function aimMiss(view: View, point: Point3, reach: number): { miss: number; along: number } | null {
  const look = lookDirection(view);
  const dx = point.x - view.x;
  const dy = point.y - view.y;
  const dz = point.z - view.z;
  const along = dx * look.x + dy * look.y + dz * look.z;
  const squared = dx * dx + dy * dy + dz * dz;
  if (along <= 0 || squared > reach * reach) return null;
  return { miss: Math.sqrt(Math.max(0, squared - along * along)), along };
}

/**
 * `aimMiss` for something standing upright at (x, z), from `low` up to
 * `high` (a body, feet to head): how far the look ray passes from the
 * nearest point of it, and how far along.
 */
export function aimMissUpright(
  view: View,
  x: number,
  z: number,
  low: number,
  high: number,
  reach: number
): { miss: number; along: number } | null {
  const look = lookDirection(view);
  // The height on the upright line nearest the look line (looking straight up or down: its middle).
  const across = 1 - look.y * look.y;
  const toward = (x - view.x) * look.x + (z - view.z) * look.z;
  const nearest = across < 1e-6 ? (low + high) / 2 : view.y + (look.y * toward) / across;
  return aimMiss(view, { x, y: Math.max(low, Math.min(high, nearest)), z }, reach);
}
