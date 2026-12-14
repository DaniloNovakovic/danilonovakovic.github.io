import { useEffect, useRef } from 'react';
import { PerspectiveCamera, Vector3 } from 'three';
import { FLIGHT_HOME, SHIP_SKIPPED, stageStart, startFlight, type Flight } from '@/game/core/realWorld/flight';
import { createInkPass } from '../inkPass';
import { makeToon } from '../toon';
import { mountWebGLCanvas } from '../webglCanvas';
import { FLIGHT_INK } from './flightLook';
import { danilosShip, disposeAll, starField } from './flightMeshes';
import { createFlightSpace } from './flightSpace';
import { aimFlightCamera, flightScene } from './flightView';

export interface SpaceBackdropProps {
  /** Which stage (1 to 4). */
  stage: number;
  /** Seconds into the stage: where its landmarks and wreck chunks have got to. */
  seconds: number;
  /** As under reduced motion: everything has passed slower. */
  reducedMotion?: boolean;
  /** The end, the story stop (#244): the camera pulled back side-on, Earth risen into view. */
  end?: boolean;
}

/**
 * Space as a place (#275), stage by stage: the flight's own backdrop (Earth,
 * the stage's landmarks, its wreck chunks or nebula) drawn in WebGL through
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
    scene.add(space.backdrop, space.field, starField(), ship);
    const wave = stageStart(FLIGHT_HOME, Math.max(0, Math.min(stage - 1, FLIGHT_HOME.stages.length - 1)));
    const flight: Flight = {
      ...startFlight(SHIP_SKIPPED, FLIGHT_HOME, wave),
      stageT: seconds,
      phase: end ? 'cleared' : 'flying',
      // The end's reveal, all the way.
      homeT: end ? FLIGHT_HOME.ending.storyStop : 0
    };
    space.show(flight, 0);
    const ink = createInkPass(gl.renderer, camera, FLIGHT_INK.ink, FLIGHT_INK.pass);
    // The end as the flight sees it: side-on (#243), pulled all the way back (#244).
    const atTheEnd = Number(end);
    const draw = () => {
      const { clientWidth: w, clientHeight: h } = element;
      if (!w || !h) return;
      gl.renderer.setSize(w, h, false);
      aimFlightCamera(FLIGHT_HOME, camera, new Vector3(), w, h, atTheEnd, atTheEnd);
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
