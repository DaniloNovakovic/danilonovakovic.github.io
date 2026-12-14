import {
  CanvasTexture,
  Matrix4,
  Mesh,
  MeshBasicMaterial,
  PerspectiveCamera,
  PlaneGeometry,
  Quaternion,
  Raycaster,
  SRGBColorSpace,
  Vector2,
  Vector3,
  WebGLRenderTarget,
  type Scene,
  type WebGLRenderer
} from 'three';
import {
  cameraEye,
  canPick,
  choiceStatus,
  isRaised,
  isSolidAt,
  isWatching,
  NEIGHBOURS,
  PA_SCREEN,
  screenOf,
  SIGHT,
  type Camera,
  type CellCenter,
  type ChoiceStatus,
  type Escape,
  type EscapePlan,
  type HackChoice,
  type Terminal
} from '@/game/core/realWorld';
import type { BuiltRoom } from './buildRoom';
import { paPanel, terminal, type PaWords, type TerminalWords } from './deckProps';
import type { LogWords } from './logWords';
import {
  drawScreen,
  firstStop,
  isInside,
  nextStop,
  SCREEN_H,
  SCREEN_W,
  screenLayout,
  type ChoicePicture,
  type Rect,
  type ScreenPicture
} from './screenPicture';

/** Words the deck's screens show (#202), from the i18n messages. */
export interface ScreenText {
  terminalScreen: TerminalWords;
  paScreen: PaWords;
  log: LogWords;
  screen: Readonly<
    Record<HackChoice | 'locked' | 'hintKeys' | 'hintTouch' | 'hintRead' | 'hintReadTouch' | 'back', string> & {
      titles: Readonly<Record<string, string>>;
      states: Readonly<Record<HackChoice, Readonly<Record<ChoiceStatus, string>>>>;
      feeds: Readonly<Record<Camera['state'], string>>;
    }
  >;
}

/** How far a terminal's back stands out from its wall: the plan's point is its screen. */
const TERMINAL_DEPTH = 0.08;
/** How far the PA panel stands out from its wall: the plan's point is its face. */
const PANEL_DEPTH = 0.05;
/** Stepping up to a screen (or back) takes this long; under reduced motion it's a cut. */
const ZOOM_SECONDS = 0.35;
/** Stepped up, the glass fills the view but for this much round it: the console's edge shows. */
const ZOOM_MARGIN = 1.1;
/** A feed's picture, in pixels, and how it looks: the cameras' lenses tip down at the corridor like their housings. */
const FEED_PX = { w: 284, h: 150 } as const;
const FEED_TILT = -0.75;
/**
 * Side to side, a feed sees exactly the camera's sight cone (`SIGHT.camera`,
 * the core's rule, 14): nothing it shows is out of the camera's sight. As the
 * vertical field of view `PerspectiveCamera` takes, in degrees.
 */
const FEED_FOV = (2 * Math.atan(Math.tan(SIGHT.camera.halfAngle) / (FEED_PX.w / FEED_PX.h)) * 180) / Math.PI;
/** Clear of the camera's own housing round its lens. */
const FEED_NEAR = 0.4;
const FEED_FAR = 30;
/** A feed's picture sits this far inside its frame on the canvas. */
const FEED_INSET = 4;

/** The way out of the wall a point just off it looks: towards the open floor. */
function outOfWall(plan: EscapePlan, x: number, z: number): readonly [number, number] {
  return NEIGHBOURS.find(([dx, dz]) => isSolidAt(plan.room.walls, x - dx * 0.2, z - dz * 0.2)) ?? [0, 1];
}

/** The seconds left on the longest-hacked camera, and on break time, rounded up for a countdown. */
const offFor = (escape: Escape) =>
  Math.ceil(Math.max(0, ...escape.cameras.map((c) => (c.state === 'hacked' ? c.left : 0))));
const breakFor = (escape: Escape) => Math.ceil(Math.max(0, escape.breakTime?.left ?? 0));

/** One screen: the canvas on the glass, and its camera feeds laid over it. */
interface ScreenView {
  screen: Terminal;
  /** The picture, over the prop's own little screen; shown while Danilo is at it, or stepping back from it. */
  glass: Mesh;
  canvas: HTMLCanvasElement;
  texture: CanvasTexture;
  layout: ReturnType<typeof screenLayout>;
  feeds: { mesh: Mesh; target: WebGLRenderTarget }[];
  /** What's on the canvas now, as JSON: redrawn only when it changes. */
  drawn: string;
}

/** A point on `glass`'s canvas, in the glass's own frame. */
const onGlass = (glass: Mesh, px: number, py: number, out: Vector3) => {
  const { width, height } = (glass.geometry as PlaneGeometry).parameters;
  return out.set((px / SCREEN_W - 0.5) * width, (0.5 - py / SCREEN_H) * height, 0);
};

/** `glass`'s picture (a canvas) over a prop's screen, with a feed plane over each of `feeds`' rects. */
function screenView(prop: Mesh, screen: Terminal, cameras: number): ScreenView {
  const { width, height } = (prop.geometry as PlaneGeometry).parameters;
  const canvas = document.createElement('canvas');
  canvas.width = SCREEN_W;
  canvas.height = SCREEN_H;
  const texture = new CanvasTexture(canvas);
  texture.colorSpace = SRGBColorSpace;
  const glass = new Mesh(new PlaneGeometry(width, height), new MeshBasicMaterial({ map: texture }));
  glass.userData.noInk = true;
  glass.position.z = 0.001;
  glass.visible = false;
  prop.add(glass);
  const layout = screenLayout(screen.choices.includes('cameras') ? cameras : 0, screen.choices.length);
  const feeds = layout.feeds.map((rect: Rect) => {
    const target = new WebGLRenderTarget(FEED_PX.w, FEED_PX.h);
    target.texture.colorSpace = SRGBColorSpace;
    const mesh = new Mesh(
      new PlaneGeometry(
        ((rect.w - FEED_INSET * 2) / SCREEN_W) * width,
        ((rect.h - FEED_INSET * 2) / SCREEN_H) * height
      ),
      new MeshBasicMaterial({ map: target.texture, color: 0xc8ffe4 })
    );
    mesh.userData.noInk = true;
    onGlass(glass, rect.x + rect.w / 2, rect.y + rect.h / 2, mesh.position).setZ(0.0005);
    mesh.visible = false;
    glass.add(mesh);
    return { mesh, target };
  });
  return { screen, glass, canvas, texture, layout, feeds, drawn: '' };
}

/**
 * A screen with nothing on it to pick, only to read (the logger upstairs,
 * #233; a page left open, #262): stepped up to like a terminal. `screen` is
 * the prop's own glass (or page), already in the world; `lines` what it
 * reads, as the escape has it. `paint`, if given, draws it in place of a
 * screen's look (a page is paper): the picture still has the back button,
 * the hint and the pointer, where a screen has them.
 */
export interface Readout {
  id: string;
  screen: Mesh;
  lines(escape: Escape): readonly string[];
  paint?(g: CanvasRenderingContext2D, picture: ScreenPicture): void;
}

export interface DeckScreens {
  /**
   * Show the terminals, the PA panel and the screen Danilo is at as the
   * escape has them; `login` is the screen (its id) being logged into and how
   * far it's got.
   */
  show(escape: Escape, login: { screen: string; progress: number } | null, player: CellCenter | null): void;
  /**
   * Move the view onto the screen Danilo's at, or back to his eyes, `dt`
   * seconds on. Call after the view's own look is set; true while it's off
   * his eyes (anything held is out of the way).
   */
  frame(camera: PerspectiveCamera, dt: number): boolean;
  /** Draw the camera feeds of the screen he's at, if it has any. Call before rendering the view. */
  renderFeeds(renderer: WebGLRenderer, scene: Scene): void;
  /** The pointer on the screen, under (`clientX`, `clientY`) on the page; false if that's off the screen. */
  pointAt(clientX: number, clientY: number): boolean;
  /** Pick what's under (`clientX`, `clientY`); false if that's off the screen. */
  pickAt(clientX: number, clientY: number): boolean;
  /** The arrow keys: move the highlight `by` one stop (the choices, then BACK), over done and locked choices. */
  moveSelection(by: 1 | -1): void;
  /** `Enter` or `Space`: pick the highlighted stop (BACK steps back). */
  pickSelected(): void;
  /** A number key: the choice by that number on the screen he's at, if it has one; true if taken. */
  choose(number: number): boolean;
  /** Dev only: where `choice` (or its back button, `'back'`) is on the page, on the screen he's at (for a browser check's mouse). */
  whereIs(choice: HackChoice | 'back'): { x: number; y: number } | null;
  dispose(): void;
}

/**
 * Terminals and the PA panel, and stepping up to their screens (#188, #202):
 * the view moves onto the glass, a pointer moves on it, the choices are
 * picked there, as many as Danilo likes; the corridor terminal shows each
 * camera's live feed from its lens. Walking off, `E`, the back button
 * in its title bar, a click off it or Esc steps back. Rendered from the core's `Escape` (rule 14: each choice as
 * `choiceStatus` has it, each feed from `cameraEye`); the rules are the
 * core's `hack`, called through `onChoose`.
 */
export function createDeckScreens(
  deck: BuiltRoom,
  plan: EscapePlan,
  host: HTMLElement,
  text: ScreenText,
  isTouch: boolean,
  hooks: { onChoose(choice: HackChoice): void; onBack(): void },
  readouts: readonly Readout[] = []
): DeckScreens {
  const { kit } = deck;
  const terminals = plan.hack.terminals.map(({ face }) => {
    const view = terminal(kit, text.terminalScreen);
    const [dx, dz] = outOfWall(plan, face.x, face.z);
    view.root.position.set(face.x - dx * TERMINAL_DEPTH, face.y, face.z - dz * TERMINAL_DEPTH);
    view.root.rotation.y = Math.atan2(dx, dz);
    deck.rootAt(face.x, face.z).add(view.root);
    return view;
  });
  const pa = paPanel(kit, text.paScreen);
  const { x, y, z } = plan.breakTime.panel;
  // On the break room's north wall, facing into the room (+z).
  pa.root.position.set(x, y, z - PANEL_DEPTH);
  deck.root.add(pa.root);

  const props = [...terminals.map((each) => each.screen), pa.screen, ...readouts.map((each) => each.screen)];
  const readoutOf = new Map(readouts.map((each) => [each.id, each]));
  const views = new Map(
    [...plan.hack.terminals.map(({ id }) => id), PA_SCREEN, ...readoutOf.keys()].map((id, i) => [
      id,
      screenView(props[i], screenOf(plan, id)!, plan.hack.cameras.length)
    ])
  );
  const feedCamera = new PerspectiveCamera(FEED_FOV, FEED_PX.w / FEED_PX.h, FEED_NEAR, FEED_FAR);
  feedCamera.rotation.order = 'YXZ';

  /** The screen Danilo is at, as of the last `show`; and the one the view is on (stepping back, the last one). */
  let open: ScreenView | null = null;
  let shown: ScreenView | null = null;
  /** How far the view is onto the screen, 0 (his eyes) to 1. */
  let zoom = 0;
  /** The pointer, in the screen's pixels (desktop); null until it's over the screen. */
  let pointer: { x: number; y: number } | null = null;
  /** The highlight (desktop): a stop, the choices then BACK (`nextStop`); moved by the arrow keys or the pointer. */
  let selected = -1;
  let escapeNow: Escape | null = null;
  /** Where Danilo stands, as of the last `show`: the side door won't lock on him. */
  let playerNow: CellCenter | null = null;

  const pickableOf = (choice: HackChoice) => !!escapeNow && canPick(plan, escapeNow, choice, playerNow);
  const pickablesOf = (view: ScreenView) => view.screen.choices.map(pickableOf);
  /** The stop under the screen pixel `at` (a choice, or BACK at `choices.length`); -1 for none. */
  const stopAt = (view: ScreenView, at: { x: number; y: number }) =>
    isInside(view.layout.back, at.x, at.y)
      ? view.screen.choices.length
      : view.layout.buttons.findIndex((rect) => isInside(rect, at.x, at.y));

  // ---- what's on a screen (rule 14: as the core has it) ----
  /** How a switch stands ("LOCKED", "OFF 27s": cameras off and break time on count down). */
  const readingOf = (choice: HackChoice, status: ChoiceStatus, escape: Escape) => {
    const timer =
      choice === 'cameras' && status === 'off'
        ? offFor(escape)
        : choice === 'break' && status === 'on'
          ? breakFor(escape)
          : 0;
    const word = text.screen.states[choice][status];
    return timer ? `${word} ${timer}s` : word;
  };
  const feedLabel = (i: number, camera: Camera) => {
    const off = camera.state === 'hacked' ? ` ${Math.ceil(camera.left)}s` : '';
    return `CAM ${plan.hack.cameras[i].id.toUpperCase()} · ${text.screen.feeds[camera.state]}${off}`;
  };
  const pictureOf = (view: ScreenView, escape: Escape): ScreenPicture => {
    const at = pointer && { x: Math.round(pointer.x), y: Math.round(pointer.y) };
    const choices = view.screen.choices.map((choice, i): ChoicePicture => {
      const status = choiceStatus(escape, choice);
      // Break time can't be called while the ship is on alert: the screen says why.
      const alert = choice === 'break' && status === 'off' && isRaised(escape.shipAlert);
      return {
        label: text.screen[choice].toUpperCase(),
        reading: alert ? text.screen.locked : readingOf(choice, status, escape),
        pickable: canPick(plan, escape, choice, playerNow),
        alert,
        selected: selected === i
      };
    });
    const feeds = view.layout.feeds.map((_, i) => {
      const camera = escape.cameras[i];
      return { state: camera.state, label: feedLabel(i, camera), word: text.screen.feeds[camera.state] };
    });
    const title = text.screen.titles[view.screen.id] ?? view.screen.id.toUpperCase();
    const back = { label: text.screen.back, selected: selected === view.screen.choices.length };
    const lines = readoutOf.get(view.screen.id)?.lines(escape);
    return { title, back, feeds, choices, hint: hintOf(!!lines), lines, pointer: at };
  };
  /** The hint along the bottom: picking (keys, or touch), or only reading. */
  const hintOf = (reading: boolean) => {
    if (reading) return isTouch ? text.screen.hintReadTouch : text.screen.hintRead;
    return isTouch ? text.screen.hintTouch : text.screen.hintKeys;
  };
  const draw = (view: ScreenView, escape: Escape) => {
    const picture = pictureOf(view, escape);
    const key = JSON.stringify(picture);
    if (key === view.drawn) return;
    view.drawn = key;
    const g = view.canvas.getContext('2d');
    if (!g) return;
    const paint = readoutOf.get(view.screen.id)?.paint;
    if (paint) paint(g, picture);
    else drawScreen(g, view.layout, picture);
    view.texture.needsUpdate = true;
  };

  /** Stepped up to `at` (or back from the last one): a fresh visit has the pointer in the middle. */
  const follow = (at: ScreenView | null) => {
    if (at === open) return;
    pointer = at && !isTouch ? { x: SCREEN_W / 2, y: SCREEN_H / 2 } : null;
    selected = at && !isTouch ? firstStop(pickablesOf(at)) : -1;
    open = at;
    if (at) shown = at;
  };
  /** The props' own little screens: logging in, Danilo at one, break time on. */
  const showProps = (escape: Escape, login: { screen: string; progress: number } | null) => {
    const progressOf = (id: string) => (login?.screen === id ? login.progress : 0);
    plan.hack.terminals.forEach(({ id }, i) => {
      const progress = progressOf(id);
      terminals[i].show(escape.screen === id ? 'open' : progress > 0 ? 'login' : 'idle', progress);
    });
    const hijacking = progressOf(PA_SCREEN);
    const called = (escape.breakTime?.left ?? 0) > 0;
    pa.show(called ? 'break' : hijacking > 0 ? 'hijacking' : 'idle', hijacking);
  };

  // ---- the view onto the glass ----
  const eyeAt = new Vector3();
  const eyeTurn = new Quaternion();
  const glassAt = new Vector3();
  const glassTurn = new Quaternion();
  const scale = new Vector3();
  const out = new Vector3();
  const blended = new Matrix4();
  const parentInverse = new Matrix4();
  const unit = new Vector3(1, 1, 1);
  /** Where the view sits to fill itself with `view`'s glass: straight out from it, as far as the view's angle needs. */
  const poseFor = (view: ScreenView, camera: PerspectiveCamera) => {
    view.glass.updateWorldMatrix(true, false);
    view.glass.matrixWorld.decompose(glassAt, glassTurn, scale);
    const { width, height } = (view.glass.geometry as PlaneGeometry).parameters;
    const tan = Math.tan((camera.fov * Math.PI) / 360);
    const far = Math.max((height * scale.y) / 2 / tan, (width * scale.x) / 2 / (tan * camera.aspect));
    out.set(0, 0, 1).applyQuaternion(glassTurn);
    glassAt.addScaledVector(out, far * ZOOM_MARGIN);
  };
  /** The view `zoom` of the way from Danilo's eyes onto `view`'s glass, eased. */
  const moveOnto = (view: ScreenView, camera: PerspectiveCamera, parent: NonNullable<PerspectiveCamera['parent']>) => {
    camera.updateWorldMatrix(true, false);
    camera.matrixWorld.decompose(eyeAt, eyeTurn, scale);
    poseFor(view, camera);
    const ease = zoom * zoom * (3 - 2 * zoom);
    eyeAt.lerp(glassAt, ease);
    eyeTurn.slerp(glassTurn, ease);
    blended.compose(eyeAt, eyeTurn, unit);
    blended.premultiply(parentInverse.copy(parent.matrixWorld).invert());
    blended.decompose(camera.position, camera.quaternion, scale);
    camera.updateMatrixWorld(true);
  };
  const stepZoom = (dt: number) => {
    const to = open ? 1 : 0;
    zoom = kit.reducedMotion ? to : Math.max(0, Math.min(1, zoom + (open ? dt : -dt) / ZOOM_SECONDS));
  };

  // ---- the pointer ----
  const ray = new Raycaster();
  const ndc = new Vector2();
  let lastCamera: PerspectiveCamera | null = null;
  /** The screen's pixel under (`clientX`, `clientY`), on the screen he's at; null off it. */
  const pixelAt = (clientX: number, clientY: number) => {
    if (!open || !lastCamera) return null;
    const box = host.getBoundingClientRect();
    ndc.set(((clientX - box.left) / box.width) * 2 - 1, -((clientY - box.top) / box.height) * 2 + 1);
    ray.setFromCamera(ndc, lastCamera);
    const [hit] = ray.intersectObject(open.glass, false);
    return hit?.uv ? { x: hit.uv.x * SCREEN_W, y: (1 - hit.uv.y) * SCREEN_H } : null;
  };
  const pick = (view: ScreenView, index: number) => {
    const choice = view.screen.choices[index];
    if (choice && pickableOf(choice)) hooks.onChoose(choice);
  };

  // ---- the feeds ----
  /** Camera `i`'s view from its lens into `target`, as the core has it looking. */
  const renderFeed = (renderer: WebGLRenderer, scene: Scene, i: number, camera: Camera, target: WebGLRenderTarget) => {
    const { lens } = plan.hack.cameras[i];
    feedCamera.position.set(lens.x, lens.y, lens.z);
    deck.root.localToWorld(feedCamera.position);
    feedCamera.rotation.set(FEED_TILT, cameraEye(plan.hack.cameras[i], camera).yaw, 0);
    feedCamera.updateMatrixWorld();
    renderer.setRenderTarget(target);
    renderer.render(scene, feedCamera);
  };

  return {
    show(escape, login, player) {
      escapeNow = escape;
      playerNow = player;
      follow(escape.screen ? (views.get(escape.screen) ?? null) : null);
      showProps(escape, login);
      for (const view of views.values()) view.glass.visible = view === shown && zoom > 0;
      if (shown && zoom > 0) draw(shown, escape);
    },
    frame(camera, dt) {
      lastCamera = camera;
      stepZoom(dt);
      camera.position.set(0, 0, 0);
      if (zoom <= 0) shown = open;
      if (zoom <= 0 || !shown || !camera.parent) return false;
      shown.glass.visible = true;
      moveOnto(shown, camera, camera.parent);
      return true;
    },
    renderFeeds(renderer, scene) {
      const view = shown;
      if (!view || zoom <= 0 || !view.feeds.length || !escapeNow) return;
      const { cameras } = escapeNow;
      // The glass and the feeds are out of their own pictures.
      view.glass.visible = false;
      const was = renderer.getRenderTarget();
      view.feeds.forEach(({ mesh, target }, i) => {
        mesh.visible = isWatching(cameras[i]);
        if (mesh.visible) renderFeed(renderer, scene, i, cameras[i], target);
      });
      renderer.setRenderTarget(was);
      view.glass.visible = true;
    },
    pointAt(clientX, clientY) {
      const at = pixelAt(clientX, clientY);
      if (!at || !open) return false;
      pointer = at;
      const stop = stopAt(open, at);
      if (stop >= 0) selected = stop;
      return true;
    },
    pickAt(clientX, clientY) {
      const at = pixelAt(clientX, clientY);
      if (!open || !at) return false;
      pointer = isTouch ? null : at;
      const stop = stopAt(open, at);
      if (stop === open.screen.choices.length) hooks.onBack();
      else if (stop >= 0) pick(open, stop);
      return true;
    },
    moveSelection(by) {
      if (!open || isTouch) return;
      selected = nextStop(pickablesOf(open), selected, by);
    },
    pickSelected() {
      if (!open || selected < 0) return;
      if (selected === open.screen.choices.length) hooks.onBack();
      else pick(open, selected);
    },
    choose(number) {
      if (!open?.screen.choices[number - 1]) return false;
      pick(open, number - 1);
      return true;
    },
    whereIs(choice) {
      const index = open && choice !== 'back' ? open.screen.choices.indexOf(choice) : -1;
      if (!open || !lastCamera || (choice !== 'back' && index < 0)) return null;
      const rect = choice === 'back' ? open.layout.back : open.layout.buttons[index];
      const point = onGlass(open.glass, rect.x + rect.w / 2, rect.y + rect.h / 2, new Vector3());
      open.glass.localToWorld(point).project(lastCamera);
      const box = host.getBoundingClientRect();
      return { x: box.left + ((point.x + 1) / 2) * box.width, y: box.top + ((1 - point.y) / 2) * box.height };
    },
    dispose() {
      for (const view of terminals) view.dispose();
      for (const view of views.values()) {
        view.texture.dispose();
        view.glass.geometry.dispose();
        (view.glass.material as MeshBasicMaterial).dispose();
        for (const { mesh, target } of view.feeds) {
          target.dispose();
          mesh.geometry.dispose();
          (mesh.material as MeshBasicMaterial).dispose();
        }
      }
    }
  };
}
