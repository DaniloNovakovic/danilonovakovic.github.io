import { Color, Group, Vector3, type Camera } from 'three';
import {
  beamSeenAt,
  coneSeenAt,
  mostOf,
  searchlightSeenAt,
  type Flight,
  type FlightPlan,
  type Vec,
  waveIn
} from '@/game/core/realWorld/flight';
import { CONE_ALERT_OPACITY, CONE_OPACITY, CONE_TINT } from '../sightCone';
import { NIGHT_LAB, type Toon } from '../toon';
import { IMPACT_STYLE } from './flightImpacts';
import {
  coneFan,
  crewedSaucer,
  lostTo,
  saucerLightOn,
  saucerLightOut,
  searchlightLamp,
  tractorBeam
} from './flightMeshes';

/** Searchlight saucers hover as high as the formation's; their cones lie flat on the field, under everything. */
const SAUCER_HEIGHT = 0.6;
const CONE_HEIGHT = 0.02;
/** Where the beam meets Danilo's ship. */
const SHIP_HEIGHT = 0.3;
/** The "?" sits this far over the saucer, on screen. */
const MARKER_LIFT = 1.1;
/** Knocked out, it sputters down like the formation's saucers. */
const SPUTTER = { sink: 1.2, wobble: 0.25 };
/** A cone that isn't looking shows this share of its calm opacity. */
const IDLE_CONE = 0.35;
/**
 * The pen (#274) hatches a cone by how bright it is: this share of the deck's
 * opacities keeps a calm one to sparse strokes, so Danilo's ship reads inside
 * it; as the "?" fills it warms to orange and turns from hatching to spot colour.
 */
const CONE_INK = 0.6;
/** The beam shimmers a little (steady under reduced motion: no flashing). */
const BEAM = { opacity: 0.35, shimmer: 0.08, rate: 5 };

const css = (colour: number) => `#${colour.toString(16).padStart(6, '0')}`;
/**
 * The meter's colour as it fills, as on the deck: calm pink, yellow past a
 * third, orange past two; firing its beam, a red "!".
 */
const ORANGE = 0xff8a3d;
const meterColour = (alert: number) => (alert >= 2 / 3 ? ORANGE : alert >= 1 / 3 ? NIGHT_LAB.strip : NIGHT_LAB.brain);

export interface FlightSearchlights {
  /** Everything in the field: add it to the playfield. */
  root: Group;
  /** Draw the searchlights as `flight` has them, `dt` seconds on; `flashOf('searchlight:i')`, how white a hit has left one (#277). */
  show(flight: Flight, dt: number, clock: number, flashOf: (key: string) => number): void;
  /** Put each "?" over its saucer, on screen. Call after the camera has moved. */
  project(camera: Camera, width: number, height: number): void;
  dispose(): void;
}

/** The "?" over a searchlight saucer, on screen, with its meter under it: the deck's marker, without the deck's notch. */
function meterMarker(overlay: HTMLElement) {
  const marker = document.createElement('div');
  marker.setAttribute('aria-hidden', 'true');
  marker.className =
    'pointer-events-none absolute -translate-x-1/2 -translate-y-full flex-col items-center font-(family-name:--font-ui) text-2xl font-bold leading-none [text-shadow:0_0_3px_#000,0_1px_2px_#000]';
  const bar = document.createElement('div');
  bar.className = 'relative mt-1 h-1.5 w-10 overflow-hidden border border-current bg-black';
  const fill = document.createElement('div');
  fill.className = 'h-full origin-left';
  bar.append(fill);
  const mark = document.createTextNode('?');
  marker.style.display = 'none';
  marker.append(mark, bar);
  overlay.append(marker);
  return { marker, mark, fill };
}

/**
 * The searchlight saucers (#241): crewed saucers with a pink lamp under
 * them, each sweeping a flat pink cone down the field, the deck cameras'
 * pink, stronger and warmer as its "?" meter fills; full, a tractor beam
 * down to Danilo. Their rules are the core's `searchlight.ts`.
 */
export function createFlightSearchlights(
  plan: FlightPlan,
  toon: Toon,
  overlay: HTMLElement,
  reducedMotion: boolean
): FlightSearchlights {
  // The cones' shape is the plan's own; how many, and how tough, are each wave's (#280).
  const { searchlight } = plan;
  const root = new Group();
  const lightOn = saucerLightOn();
  const lightOut = saucerLightOut();
  const views = Array.from({ length: mostOf(plan).searchlights }, () => {
    const saucer = crewedSaucer(toon);
    saucer.body.add(searchlightLamp());
    const cone = coneFan(searchlight.cone.range, searchlight.cone.halfAngle);
    const beam = tractorBeam();
    root.add(saucer.root, cone.fan, beam.beam);
    return { saucer, cone, beam, ...meterMarker(overlay), at: null as Vec | null };
  });
  const tint = new Color();
  const up = new Vector3(0, 1, 0);
  const from = new Vector3();
  const to = new Vector3();
  const head = new Vector3();

  const showSaucer = (view: (typeof views)[number], flight: Flight, i: number, white: number) => {
    const light = flight.searchlights[i];
    const { root: saucer, body, lights, plates, flash } = view.saucer;
    saucer.visible = false;
    view.at = null;
    if (!light) return;
    const { searchlight } = waveIn(plan, flight.wave);
    lights.forEach((rim, k) => {
      rim.material = lostTo(k, lights.length, light.hits, searchlight.toughness) ? lightOut : lightOn;
    });
    plates.forEach((plate, k) => {
      plate.visible = !lostTo(k, plates.length, light.hits, searchlight.toughness);
    });
    flash.visible = white > 0;
    flash.material.opacity = white * IMPACT_STYLE.flash.opacity;
    const since = light.out ? flight.t - light.out.t : 0;
    if (since >= searchlight.sputter) return;
    const at = searchlightSeenAt(plan, flight, i);
    saucer.visible = true;
    saucer.position.set(at.x, SAUCER_HEIGHT - SPUTTER.sink * since * since, -at.y);
    const wobble = reducedMotion ? 0 : Math.sin(since * 25) * SPUTTER.wobble;
    body.rotation.set(light.out ? 0.3 * since : 0, 0, light.out ? 0.5 * since + wobble : 0);
    if (!light.out) view.at = at;
  };

  /** Its cone, turned to look where it looks, tinted by its meter; how full that is (null once knocked out). */
  const showCone = (view: (typeof views)[number], flight: Flight, i: number, dt: number) => {
    const cone = coneSeenAt(plan, flight, i);
    view.cone.fan.visible = !!cone;
    if (!cone) return null;
    view.cone.fan.position.set(cone.from.x, CONE_HEIGHT, -cone.from.y);
    view.cone.fan.rotation.y = cone.look;
    tint.setHex(meterColour(cone.alert));
    view.cone.material.color.lerp(tint, Math.min(1, dt * CONE_TINT));
    // Not looking (still flying in, or a beam holds): faint, so it reads as harmless.
    view.cone.material.opacity =
      CONE_INK * (cone.looking ? CONE_OPACITY + cone.alert * CONE_ALERT_OPACITY : CONE_OPACITY * IDLE_CONE);
    return cone.alert;
  };

  /** The beam, from Danilo's ship up to the saucer: a unit column stretched and turned to fit. */
  const showBeam = (view: (typeof views)[number], flight: Flight, i: number, clock: number) => {
    const beam = beamSeenAt(plan, flight, i);
    view.beam.beam.visible = !!beam;
    if (!beam) return false;
    from.set(beam.to.x, SHIP_HEIGHT, -beam.to.y);
    to.set(beam.from.x, SAUCER_HEIGHT, -beam.from.y);
    const length = from.distanceTo(to);
    view.beam.beam.position.copy(from).add(to).multiplyScalar(0.5);
    view.beam.beam.quaternion.setFromUnitVectors(up, to.sub(from).normalize());
    view.beam.beam.scale.set(1, length, 1);
    view.beam.material.opacity = BEAM.opacity + (reducedMotion ? 0 : Math.sin(clock * BEAM.rate) * BEAM.shimmer);
    return true;
  };

  /** The "?" and its meter while it fills (`alert`: null once knocked out); firing its beam, a full red "!". */
  const showMarker = (view: (typeof views)[number], alert: number | null, beaming: boolean) => {
    const showing = alert !== null && (beaming || alert > 0.02);
    view.marker.style.display = showing ? 'flex' : 'none';
    if (!showing) return;
    const look = beaming
      ? { mark: '!', colour: NIGHT_LAB.alert, fill: 1 }
      : { mark: '?', colour: meterColour(alert), fill: alert };
    view.mark.textContent = look.mark;
    view.marker.style.color = view.fill.style.background = css(look.colour);
    view.fill.style.transform = `scaleX(${look.fill})`;
  };

  return {
    root,
    show(flight, dt, clock, flashOf) {
      views.forEach((view, i) => {
        showSaucer(view, flight, i, flashOf(`searchlight:${i}`));
        showMarker(view, showCone(view, flight, i, dt), showBeam(view, flight, i, clock));
      });
    },
    project(camera, width, height) {
      for (const view of views) {
        if (view.marker.style.display === 'none' || !view.at) continue;
        head.set(view.at.x, SAUCER_HEIGHT + MARKER_LIFT, -view.at.y).project(camera);
        view.marker.style.left = `${((head.x + 1) / 2) * width}px`;
        view.marker.style.top = `${((1 - head.y) / 2) * height}px`;
      }
    },
    dispose() {
      for (const view of views) view.marker.remove();
    }
  };
}
