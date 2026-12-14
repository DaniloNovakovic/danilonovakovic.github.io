import {
  BufferAttribute,
  BufferGeometry,
  Color,
  Group,
  LineBasicMaterial,
  LineSegments,
  Matrix4,
  Mesh,
  MeshBasicMaterial,
  SphereGeometry,
  Vector3,
  type Camera
} from 'three';
import {
  cameraEye,
  cameraMount,
  cameraPlansOn,
  camerasOn,
  coverageGrid,
  isWatching,
  meterOf,
  SIGHT,
  sightFan,
  sightOf,
  sightRange,
  visibilityAt,
  type Camera as CameraState,
  type CoverageGrid,
  type Escape,
  type EscapePlan,
  type Floor,
  type RealWorldRoom
} from '@/game/core/realWorld';
import type { BuiltRoom } from './buildRoom';
import { COVERAGE_STRENGTH, type CoverageLayer } from './coverageOverlay';
import { alertMarker, CONE_EASE, CONE_RAYS, meterStage, shapeFan, sightCone, STAGE } from './deckActors';
import { CONE_ALERT_OPACITY, CONE_OPACITY, CONE_TINT } from './sightCone';
import { securityCamera } from './deckProps';
import { NIGHT_LAB } from './toon';

/** Sparks off a shot camera: this many, flying this long; under reduced motion they show still, this long. */
const SPARKS = 18;
const SPARK_SECONDS = 0.8;
const SPARK_STILL_SECONDS = 0.5;
const SPARK_GRAVITY = 9;
/** A spark's streak: this long a slice of its flight. */
const SPARK_TRAIL = 0.1;
/** The flash at the lens as it's hit: this big, this long (it fades, it doesn't move). */
const FLASH_RADIUS = 0.28;
const FLASH_SECONDS = 0.25;
/** Its "?" floats this far over the lens. */
const MARKER_LIFT = 0.45;

interface CameraView {
  body: ReturnType<typeof securityCamera>;
  cone: ReturnType<typeof sightCone>;
  marker: HTMLDivElement;
  fill: HTMLDivElement;
  /** How far it sees you where you stand now, eased. */
  sees: number;
  /** Shown dead already: the sparks have flown. */
  dead: boolean;
}

/** A burst of sparks off a lens: short streaks flying out and falling. Still, under reduced motion. */
function sparkBurst(material: LineBasicMaterial, reducedMotion: boolean) {
  const geometry = new BufferGeometry();
  const position = new BufferAttribute(new Float32Array(SPARKS * 6), 3);
  geometry.setAttribute('position', position);
  const streaks = new LineSegments(geometry, material);
  streaks.userData.noInk = true;
  streaks.frustumCulled = false;
  const flashMaterial = new MeshBasicMaterial({ color: NIGHT_LAB.strip, transparent: true, depthWrite: false });
  const flash = new Mesh(new SphereGeometry(FLASH_RADIUS, 12, 8), flashMaterial);
  flash.userData.noInk = true;
  const lines = new Group();
  lines.add(streaks, flash);
  lines.visible = false;
  const from = new Vector3();
  const velocities = Array.from({ length: SPARKS }, (_, i) => {
    const turn = (i / SPARKS) * Math.PI * 2 + Math.sin(i * 12.9) * 0.4;
    const out = 2.2 + 1.4 * Math.abs(Math.sin(i * 7.7));
    return new Vector3(Math.cos(turn) * out, 1.5 + Math.abs(Math.cos(i * 3.3)) * 2, Math.sin(turn) * out);
  });
  let age = -1;
  const place = (t: number) => {
    flashMaterial.opacity = Math.max(0, 1 - t / FLASH_SECONDS);
    flash.visible = t < FLASH_SECONDS;
    velocities.forEach((v, i) => {
      const at = (s: number) => [from.x + v.x * s, from.y + v.y * s - 0.5 * SPARK_GRAVITY * s * s, from.z + v.z * s];
      // Under reduced motion each spark sits still, a short streak out from the lens.
      const head = reducedMotion ? 0.18 : t;
      position.setXYZ(i * 2, ...(at(Math.max(0, head - SPARK_TRAIL)) as [number, number, number]));
      position.setXYZ(i * 2 + 1, ...(at(head) as [number, number, number]));
    });
    position.needsUpdate = true;
  };
  return {
    lines,
    start(at: Vector3) {
      from.copy(at);
      flash.position.copy(at);
      age = 0;
      lines.visible = true;
      place(0);
    },
    step(dt: number) {
      if (age < 0) return;
      age += dt;
      if (age >= (reducedMotion ? SPARK_STILL_SECONDS : SPARK_SECONDS)) {
        age = -1;
        lines.visible = false;
        return;
      }
      // Under reduced motion the sparks hold still; the flash still fades.
      place(age);
    },
    dispose() {
      geometry.dispose();
      flash.geometry.dispose();
      flashMaterial.dispose();
    }
  };
}

export interface DeckCameras {
  /** Danilo is on this floor at `player` (room coordinates): the cameras as the escape has them. */
  show(escape: Escape, player: { x: number; z: number }, dt: number): void;
  /** Dev only: draw each watching camera's pink sight cone, for tuning (#270); off in play. */
  setCones(on: boolean): void;
  /** What the cameras' coverage shows on this floor now (#292), for the coverage overlay: null for nothing. */
  coverage(): CoverageLayer | null;
  /** Put the "?" over each lens, on screen. Call after the view has moved. */
  project(camera: Camera, width: number, height: number): void;
  dispose(): void;
}

/**
 * How strong camera `camera`'s coverage shows (#292), 0 for not at all: once
 * the terminal has revealed the cameras (`revealed`), full while it watches,
 * dimmed while it's hacked off, none once it's shot.
 */
function coverageStrength(camera: CameraState, revealed: boolean) {
  if (!revealed || camera.state === 'dead') return 0;
  return camera.state === 'hacked' ? COVERAGE_STRENGTH.off : COVERAGE_STRENGTH.on;
}

/**
 * A floor's cameras, drawn: the camera corridor's on the deck (#188), or the
 * research floor's corridor's upstairs (#234), in `deck`, that floor's built
 * room. Each on its bracket, turning with its sweep, and its "?" meter, like
 * the aliens'. Off from a terminal or shot, it droops and its lens goes dark;
 * shot, sparks fly. Once the terminal has revealed the deck's cameras, what
 * each watches (the core's `coverageGrid`, the look itself) is handed to the
 * coverage overlay (`coverage`, #292): dimmed while it's hacked off. Nothing
 * upstairs reveals the research floor's. Its pink sight cone
 * is dev only (`setCones`). Rendered from the core's `Escape`; no rules here.
 */
export function createDeckCameras(
  deck: BuiltRoom,
  plan: EscapePlan,
  overlay: HTMLElement,
  floor: Floor = 'deck'
): DeckCameras {
  const { kit } = deck;
  const plans = cameraPlansOn(plan, floor);
  const sparkMaterial = new LineBasicMaterial({ color: NIGHT_LAB.strip });
  const sparks = sparkBurst(sparkMaterial, kit.reducedMotion);
  deck.root.add(sparks.lines);
  const views: CameraView[] = plans.map((camera) => {
    const { lens } = camera;
    // Its bracket back into the wall it hangs on (#298), whichever way it looks.
    const mount = cameraMount(floor === 'deck' ? plan.room : plan.upstairs.room, camera);
    const body = securityCamera(kit, Math.atan2(mount.x, mount.z));
    body.root.position.set(lens.x, lens.y, lens.z);
    const cone = sightCone();
    cone.cone.position.set(lens.x, 0, lens.z);
    cone.cone.visible = false;
    deck.root.add(body.root, cone.cone);
    return { body, cone, ...alertMarker(overlay), sees: SIGHT.camera.darkSight, dead: false };
  });
  const tint = new Color();
  const at = new Vector3();
  let cones = false;

  /** The floor's coverage, and what it was worked out for: redone only when that changes (a door, the alarm). */
  let grid: { grid: CoverageGrid; room: RealWorldRoom; doorsOpen: boolean; sight: number } | null = null;
  const gridFor = (room: RealWorldRoom, doorsOpen: boolean, sight: number) => {
    if (!grid || grid.room !== room || grid.doorsOpen !== doorsOpen || grid.sight !== sight)
      grid = { grid: coverageGrid(room, doorsOpen, plans, sight), room, doorsOpen, sight };
    return grid.grid;
  };
  const strengths = plans.map(() => 0);
  const toRoom = new Matrix4();
  let layer: CoverageLayer | null = null;
  /** Camera `i`'s "?" meter and (dev only) its pink cone, as it watches; Danilo at `player`, as `visible` as he is there. */
  const showWatching = (
    i: number,
    camera: CameraState,
    escape: Escape,
    player: { x: number; z: number },
    visible: number,
    dt: number
  ) => {
    const view = views[i];
    const meter = meterOf(camera);
    const stage = STAGE[meterStage(meter)];
    view.marker.style.color = stage.css;
    view.fill.style.background = stage.css;
    view.fill.style.transform = `scaleX(${meter})`;
    if (!cones) return;
    // The same look as the rule: what you see is what sets the alarm off.
    const { room, doorsOpen } = camerasOn(plan, escape, floor);
    const sight = sightOf(escape);
    const eye = cameraEye(plans[i], camera);
    const sees = sightRange('camera', visible, sight);
    view.sees += (sees - view.sees) * Math.min(1, dt * CONE_EASE);
    view.cone.cone.rotation.y = eye.yaw;
    const clear = sightFan(room, doorsOpen, 'camera', eye, [player], CONE_RAYS, sight);
    shapeFan(view.cone.sees, SIGHT.camera.halfAngle, clear, view.sees);
    tint.setHex(stage.colour);
    view.cone.fan.color.lerp(tint, Math.min(1, dt * CONE_TINT));
    view.cone.fan.opacity = CONE_OPACITY + meter * CONE_ALERT_OPACITY;
  };

  return {
    show(escape, player, dt) {
      const { cameras, room, doorsOpen } = camerasOn(plan, escape, floor);
      const sight = sightOf(escape);
      const visible = visibilityAt(room, player.x, player.z);
      // The terminal reveals the deck's cameras; nothing upstairs reveals the research floor's.
      const revealed = floor === 'deck' && escape.camerasRevealed;
      cameras.forEach((camera, i) => {
        const view = views[i];
        const watching = isWatching(camera);
        view.body.aim(cameraEye(plans[i], camera).yaw, watching);
        if (camera.state === 'dead' && !view.dead) {
          view.body.root.updateMatrixWorld();
          sparks.start(view.body.head.localToWorld(at.copy(view.body.lens)).sub(deck.root.position));
        }
        view.dead = camera.state === 'dead';
        strengths[i] = coverageStrength(camera, revealed);
        view.cone.cone.visible = watching && cones;
        view.marker.style.display = watching && meterOf(camera) > 0.02 ? 'flex' : 'none';
        if (watching) showWatching(i, camera, escape, player, visible, dt);
      });
      // Worked out only once there's something to show.
      layer = strengths.some((s) => s > 0) ? { grid: gridFor(room, doorsOpen, sight), plans, strengths, toRoom } : null;
      sparks.step(dt);
    },
    coverage() {
      if (!layer) return null;
      toRoom.copy(deck.root.matrixWorld).invert();
      return layer;
    },
    setCones(on) {
      cones = on;
    },
    project(camera, width, height) {
      plans.forEach(({ lens }, i) => {
        const view = views[i];
        if (view.marker.style.display === 'none') return;
        at.set(lens.x, lens.y + MARKER_LIFT, lens.z);
        deck.root.localToWorld(at);
        at.project(camera);
        // On the other floor, this one's hidden: no meter shows through the floor.
        const onScreen = deck.root.visible && at.z < 1 && Math.abs(at.x) < 1.2 && Math.abs(at.y) < 1.2;
        view.marker.style.visibility = onScreen ? 'visible' : 'hidden';
        view.marker.style.left = `${((at.x + 1) / 2) * width}px`;
        view.marker.style.top = `${((1 - at.y) / 2) * height}px`;
      });
    },
    dispose() {
      sparkMaterial.dispose();
      sparks.dispose();
      for (const view of views) {
        view.body.dispose();
        view.marker.remove();
      }
    }
  };
}
