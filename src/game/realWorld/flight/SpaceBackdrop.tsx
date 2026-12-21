import { useEffect, useRef } from 'react';
import { PerspectiveCamera, Vector3 } from 'three';
import { FLIGHT_HOME, runOf, SHIP_SKIPPED, stageStart, startFlight, type Flight } from '@/game/core/realWorld/flight';
import { createInkPass } from '../inkPass';
import { makeToon } from '../toon';
import { mountWebGLCanvas } from '../webglCanvas';
import { FLIGHT_INK } from './flightLook';
import { createFlightEarth } from './flightEarth';
import { danilosShip, disposeAll, flightStarField } from './flightMeshes';
import { createFlightSpace } from './flightSpace';
import { aimFlightCamera, flightScene } from './flightView';

export interface SpaceBackdropProps {
  /** Which stage (1 to 4). */
  stage: number;
  /** Seconds into the stage: where its landmarks and wreck chunks have got to. */
  seconds: number;
  /** As under reduced motion: everything has passed slower. */
  reducedMotion?: boolean;
  /** The end (#317): side-on, Earth come on to fill the view as the dive begins. */
  end?: boolean;
}

/** The flight `seconds` into stage `stage` (1 to 4), Earth as near as it would be by then (#317). */
function flightIn(stage: number, seconds: number): Flight {
  const index = Math.max(0, Math.min(stage - 1, FLIGHT_HOME.stages.length - 1));
  const wave = stageStart(FLIGHT_HOME, index);
  const waves = FLIGHT_HOME.stages[index].waves.length;
  const homeward = wave + Math.min(waves, seconds * FLIGHT_HOME.earth.pace);
  return { ...startFlight(SHIP_SKIPPED, FLIGHT_HOME, wave), stageT: seconds, homeward };
}

/** The end (#317): the whole way home flown, Earth come on to fill the view as the dive begins. */
const atTheEnd = (flight: Flight): Flight => ({
  ...flight,
  homeward: runOf(FLIGHT_HOME).length,
  phase: 'cleared',
  homeT: FLIGHT_HOME.ending.dive.from
});

/**
 * Space as a place (#275), stage by stage: the flight's own backdrop (Earth
 * from stage 3 on, #317, the stage's landmarks, its wreck chunks or nebula) drawn in WebGL through
 * the flight's own camera and pen, with Danilo's ship parked at its start
 * for scale and no enemies, so a stage's look can be judged on its own.
 * Dev only: rendered by its Storybook story, never by the game.
 */
export function SpaceBackdrop({ stage, seconds, reducedMotion = false, end = false }: SpaceBackdropProps) {
  const host = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const element = host.current;
    if (!element) return;
    const gl = mountWebGLCanvas(element, 'block h-full w-full');
    const scene = flightScene();
    const camera = new PerspectiveCamera(50, 1, 0.5, 200);
    const toon = makeToon();
    const ship = danilosShip(toon);
    const { start } = FLIGHT_HOME.ship;
    ship.position.set(start.x, 0.3, -start.y);
    const space = createFlightSpace(FLIGHT_HOME, toon, reducedMotion);
    const earth = createFlightEarth(FLIGHT_HOME, toon, reducedMotion);
    scene.add(earth.root, space.backdrop, space.field, flightStarField(), ship);
    const during = flightIn(stage, seconds);
    const flight = end ? atTheEnd(during) : during;
    space.show(flight);
    const ink = createInkPass(gl.renderer, camera, FLIGHT_INK.ink, FLIGHT_INK.pass);
    // The end as the flight sees it: side-on (#243).
    const side = Number(end);
    const draw = () => {
      const { clientWidth: w, clientHeight: h } = element;
      if (!w || !h) return;
      gl.renderer.setSize(w, h, false);
      const at = new Vector3();
      aimFlightCamera(FLIGHT_HOME, camera, at, w, h, side);
      earth.show(flight, { camera, at, facing: camera.quaternion, side }, 0);
      ink.resize();
      ink.render(scene, camera, 0);
    };
    const resizeObserver = new ResizeObserver(draw);
    resizeObserver.observe(element);
    draw();
    return () => {
      resizeObserver.disconnect();
      ink.dispose();
      disposeAll(scene);
      gl.unmount();
    };
  }, [stage, seconds, reducedMotion, end]);
  return <div ref={host} data-testid="space-backdrop" style={{ width: '100%', height: '100vh', background: '#000' }} />;
}
