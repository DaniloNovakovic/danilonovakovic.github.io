import { BoxGeometry, CylinderGeometry, Group, MeshBasicMaterial } from 'three';
import { slopedConsole } from './bridgeProps';
import { hangingCoat } from './deckProps';
import { mesh, noInk, type PropKit } from './labProps';
import { NIGHT_LAB, seededRandom } from './toon';

/**
 * The ops room and the pod corridor (#214): comms with a message waiting for
 * the captain, the captain's empty chair, the emergency suits by the pods.
 * Each builder's front faces +z, its footprint centred on the origin; a piece
 * on a wall has its back at -depth/2.
 */

const CAPTAIN = 0x5a2f3a;
const CAPTAIN_TRIM = 0xd9a63a;
const SUIT = 0xe07a2f;

/** Comms: a sloped console, a handset on its hook, and the lamp of a message waiting for the captain, blinking. */
export function commsConsole(kit: PropKit) {
  const group = slopedConsole(kit, 2, 7);
  group.add(mesh(new BoxGeometry(0.12, 0.08, 0.3), kit.toon(NIGHT_LAB.ink), 0.75, 1.08, -0.1));
  const waiting = new MeshBasicMaterial({ color: NIGHT_LAB.alert });
  group.add(noInk(mesh(new CylinderGeometry(0.05, 0.05, 0.05, 8), waiting, 0.5, 1.12, -0.25)));
  if (!kit.reducedMotion) kit.animate((t) => waiting.color.setHex(Math.sin(t * 3) > 0 ? NIGHT_LAB.alert : 0x5a1f1f));
  return group;
}

/** The captain's chair: high-backed, on a pedestal, gold piping. Empty. */
export function captainsChair(kit: PropKit) {
  const group = new Group();
  const body = kit.toon(CAPTAIN);
  const trim = kit.toon(CAPTAIN_TRIM);
  const steel = kit.toon(NIGHT_LAB.steel);
  group.add(mesh(new CylinderGeometry(0.5, 0.55, 0.08, 14), steel, 0, 0.04));
  group.add(mesh(new CylinderGeometry(0.1, 0.1, 0.4, 8), steel, 0, 0.28));
  group.add(mesh(new BoxGeometry(0.95, 0.14, 0.85), body, 0, 0.53));
  group.add(mesh(new BoxGeometry(0.95, 0.85, 0.14), body, 0, 1.0, -0.38));
  group.add(mesh(new BoxGeometry(0.99, 0.05, 0.18), trim, 0, 1.43, -0.38));
  for (const side of [-1, 1]) {
    group.add(mesh(new BoxGeometry(0.12, 0.08, 0.7), trim, side * 0.52, 0.78, 0));
    group.add(mesh(new BoxGeometry(0.08, 0.22, 0.08), steel, side * 0.52, 0.66, 0.2));
  }
  return group;
}

/** Emergency suits on a wall rail by the pods, a helmet on the shelf over each. */
export function emergencySuits(kit: PropKit) {
  const group = new Group();
  const steel = kit.toon(NIGHT_LAB.steel);
  group.add(mesh(new CylinderGeometry(0.025, 0.025, 2, 6), steel, 0, 1.85, -0.1).rotateZ(Math.PI / 2));
  group.add(mesh(new BoxGeometry(2, 0.04, 0.4), steel, 0, 2.15, -0.05));
  const random = seededRandom(214);
  for (let i = 0; i < 4; i++) {
    const x = -0.72 + i * 0.48;
    const suit = hangingCoat(kit, SUIT, x, (random() - 0.5) * 0.2);
    suit.position.z = -0.1;
    group.add(suit);
    group.add(mesh(new CylinderGeometry(0.16, 0.16, 0.24, 10), kit.toon(NIGHT_LAB.paper), x, 2.29, -0.05));
  }
  return group;
}
