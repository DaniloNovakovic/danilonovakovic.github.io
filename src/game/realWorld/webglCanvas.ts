import { WebGLRenderer } from 'three';

export interface WebGLCanvas {
  canvas: HTMLCanvasElement;
  renderer: WebGLRenderer;
  /** Free the WebGL context at once (not whenever the GC gets to it) and take the canvas off the page. */
  unmount(): void;
}

/**
 * A stage's canvas and renderer, filling `host` (ADR-0007): one per boot, and
 * one boot owns the GPU at a time, so `unmount()` gives the context back
 * before the next stage makes its own.
 */
export function mountWebGLCanvas(host: HTMLElement, className: string): WebGLCanvas {
  const canvas = document.createElement('canvas');
  canvas.className = className;
  canvas.setAttribute('aria-hidden', 'true');
  host.append(canvas);
  const renderer = new WebGLRenderer({ canvas, antialias: false });
  renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
  return {
    canvas,
    renderer,
    unmount() {
      renderer.dispose();
      renderer.forceContextLoss();
      canvas.remove();
    }
  };
}
