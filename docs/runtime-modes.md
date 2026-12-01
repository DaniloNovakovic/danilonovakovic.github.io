# Runtime Modes

This note captures the current high-level scene and overlay transitions. The
code remains the source of truth.

## State

- `activeSceneId`: the Phaser scene world currently owned by scene lifecycle.
  `overworld` is the default scene.
- `activeOverlayId`: the React overlay currently rendered by `OverlayHost`, or
  `null` when no overlay is open.
- `loadingSceneId`: the scene currently being lazy-loaded, or `null`.
- `isPaused`: derived in the bridge from active overlay or scene loading state.
- `sceneUi`: optional scene-owned React status/panel requests plus a one-shot
  action from React UI back to the owning Phaser scene. This path does not
  derive pause by itself.
- `sceneControlPointerEvents`: optional owner-scoped pointer event queue for
  shell-level control mats. Potassium uses this to extend drag input outside
  the visible Phaser canvas; Stampede uses it to extend drag-to-move outside
  the visible survival page.

## Dev Starts

In development, `?startScene=<sceneId>` can boot directly into a Phaser scene
for fast iteration. Current useful targets include `hobbies`, `basement`,
`potassium`, `ridge`, and `stampedeSketch`.

Pair it with `?mode=interactive` to skip the path picker. Side-view rooms
generate the player sprite themselves, so deep links render the real player.

### Real World (Out of Bounds Act 4)

The Three.js real world has its own dev-only starts, parsed by `devOptions` in
`src/game/shell/realWorldBrowser.ts`:

- `?mode=interactive&oob=unplugged` opens on the "Wake up" card. Add `rw=deck`
  to wake on the ship deck instead of the lab.
- `&at=x,z[,yaw]` wakes at that room-local point (metres), facing `yaw`
  radians (`0` faces north, `3.14` south). Use it to stage a view or a
  stealth case; leave `SHIP_DECK.wake` alone.
- `?armed=1` wakes on the deck as the hack way leaves it (`startArmed`): break
  called over the PA, the cage open, the blaster in hand, standing at the cage
  (or at `&at=`). Start every blaster check here.
- **The camera corridor** (#188): `?armed=1&at=4.5,47,3.14` wakes armed at
  its checkpoint, in the dark just in from the post's corner door, facing
  south down into the corridor (the terminal is on the west wall at
  `4.2,49.5`, facing `1.57`; the cameras sweep over `13.5,49.5` and
  `22.5,49.5`; the story stop is at the antechamber's door past `30,49.5`).
- When `navigator.webdriver` is true, a failed pointer lock doesn't pause the
  game, a click on the canvas acts, Danilo is up at once (no slow wake rise),
  and Wake up doesn't go fullscreen (an agent's browser leaves the screen
  to whoever, or whatever, else is using it). The Playwright MCP and wmux
  browsers report `false`; force it before `goto`:
  `page.addInitScript(() => Object.defineProperty(Navigator.prototype, 'webdriver', { get: () => true }))`,
  or, in a browser without init scripts, define it on `navigator` before
  clicking Wake up.
- Phaser's canvas stays on the page underneath, so scope locators to the real
  world: `page.getByTestId('real-world').locator('canvas')`.
- Once booted, drive it through `window.__realWorldDebug`
  ([Real World Debug Hook](#real-world-debug-hook)) rather than timed key holds.
- **Headless checks:** `pnpm rw:check` is a smoke check (boots `?armed=1`,
  fires, saves a clipped JPEG). For a slice's own check, import
  `openRealWorld` from `scripts/real-world-check.mjs` in a scratch script: it
  starts vite if none is up (and stops it after), launches headless Chromium,
  Edge or Chrome, forces `webdriver`, clicks Wake up and pauses, and hands
  back `state`, `step`, `teleport`, `aimAt`, `hold`, `click`, `waitFor` and
  `shot` (clipped JPEG). Pass `context: { hasTouch: true, isMobile: true }`
  or `{ reducedMotion: 'reduce' }` for the touch and reduced-motion runs.
- Stopping a background `pnpm dev` on Windows leaves `vite` holding port 5173;
  free it with `Stop-Process` on the port's owner, or let the harness own vite.

### Dev Debug Hook

In development only, `window.__sketchbookDebug` reads and moves the live game,
so browser checks can assert numbers instead of eyeballing screenshots. It is
installed at game boot, removed on teardown, and absent from `vite build`
output. Source: `src/game/shell/devDebugHook.ts`.

| Call              | Returns                                                                        |
| ----------------- | ------------------------------------------------------------------------------ |
| `scene()`         | Topmost running scene with a player, as a scene id (`overworld`, `hobbies`, …) |
| `scenes()`        | Every running scene id, bottom to top                                          |
| `player()`        | `{ x, y }` of the player, rounded, or `null`                                   |
| `worldBounds()`   | Physics world bounds of the active scene                                       |
| `teleport(x, y?)` | Moves the player (y kept when omitted); `false` if no player                   |

```js
// Playwright: wait for the room, jump near the wall, sprint, assert.
await page.goto('/?mode=interactive&startScene=hobbies');
await page.waitForFunction(() => window.__sketchbookDebug?.scene() === 'hobbies');
await page.evaluate(() => window.__sketchbookDebug.teleport(800));
// ...hold Shift+ArrowRight...
const { x } = await page.evaluate(() => window.__sketchbookDebug.player());
```

Prefer the Game Console Core for progression and state questions; use the hook
when the answer depends on what Phaser actually renders (bounds, positions).

### Real World Debug Hook

The Three.js real world has its own dev-only hook, `window.__realWorldDebug`,
installed when the real world boots and removed on dispose. Source:
`src/game/realWorld/debugHook.ts`. Coordinates are room-local metres, as in
`?at=`.

| Call                                                   | Does                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                |
| ------------------------------------------------------ | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `state()`                                              | Danilo's room (`lab`/`deck`), `x`, `z`, `yaw`, `pitch`; each guard's `kind`, position, `alert` (0..1), `state`, `onBreak` (`going`/`back`/`null`), blaster `hits`, `stunned`, and `fight` (armed: `{ phase: 'drawing'/'firing', seconds, shots }`, else `null`), `raising` (saw Danilo shoot: `{ panel, progress }`, the panel's id and how far it's pressed 0..1, `0` while still running; else `null`) and `reviving` (found a body: `{ body, progress }`, the body's index in `guards` and how far it's shaken awake 0..1; else `null`); `checkpoint`, `doorOpen`, `cageOpen`, `armed`, `charge` (`{ heat, overheated, pips }`), `hurt` (Danilo's hit meter: `{ hits, level, sinceHit }`), `downed`, `stuns`, `breakTime` (`{ left }`), `highAlert` (`{ left }`, seconds until it dies down; `null` when calm), `panels` (each alarm panel's `{ id, hacked }`, in plan order: `post`, `breakRoom`), `cameras` (#188, each camera's `{ id, state, yaw, meter, hackLeft }` in plan order, `west`, `east`: `state` is `sweeping`/`noticing`/`hacked`/`dead`, `meter` its "?" 0..1 (full raises high alert), `hackLeft` seconds until a hacked one is back on, else `null`), `screen` (#202, the screen Danilo is at: `{ id, choices }`, `id` the terminal's (`corridor`) or `pa`, the PA panel's, and each switch's `{ choice, status, pickable }` in order, `status` `on`/`off` (on: cameras watching, the side door locked, the alarm system live, break time called) and `pickable` whether picking it does anything now, as the screen shows it; else `null`), `lockedDoorOpen` (the side room's door, unlocked from the terminal, and locked again), `caught`, `storyStop` (`antechamber`), `paused`, `waking` |
| `teleport(x, z, yaw?, pitch?)`                         | Moves Danilo in his room, standing still; keeps his facing when `yaw` / `pitch` (up is +) are omitted. Under automation the mouse can't look: this is how a check aims                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                              |
| `pause()` / `resume()`                                 | Freezes or restarts the game clock. No pause card; the view keeps rendering                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                         |
| `step(seconds)`                                        | Runs the game that long right now, in 1/60 s frames, paused or not; returns `state()`                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                               |
| `screenPoint(choice)`                                  | At a screen (#202): where `choice` (or `'back'`, the back button in its title bar) is on the page, in client pixels (`{ x, y }`), for `page.mouse.click` or `page.touchscreen.tap`; `null` away from one or for a choice it doesn't offer. Step a few frames after stepping up first: the view moves onto the glass over about 0.35 s (a cut under reduced motion)                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                  |
| `stage({ highAlert?, panels?, breakTime?, stunned? })` | Sets a scene up right now instead of playing up to it; only what's given changes, and the rules take it from the next `step`. `highAlert`: seconds left (`null`: calm). `panels`: `{ post: true }` hacks by id. `breakTime: null` calls the break off, each alien on an errand back where it left its round. `stunned`: `{ 1: { x, z, yaw? } }` lays guard 1 down stunned there, a body to find. Returns `state()`                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                  |

Pause first, then step: the game holds still between tool calls, so a check is
deterministic and can be split across calls. A stepped second costs about
150 ms of real time, so keep each call to tens of seconds. Held keys count
during `step`: dispatch `keydown` before it and `keyup` after. Under
`navigator.webdriver` a left click on the canvas acts without pointer lock
(with the blaster in hand, it fires); step a frame after `teleport` so the
crosshair's aim catches up before clicking. Look input (a mouse move or touch
drag) waits while paused and turns the view on the next `step`, so drags can
be measured frame-exactly. Without automation, `state().waking` is true while
Danilo is still getting up with the view tipped down: step until it's false
before aiming.

```js
// The PA hack: hold E at the panel, pick break time on its screen, hide, and watch the break play out.
await page.evaluate(() => {
  const rw = window.__realWorldDebug;
  rw.pause();
  rw.teleport(3.6, 4, 0); // facing the panel; wait for the researcher to leave first
  rw.step(0.1); // aim at it
  window.dispatchEvent(new KeyboardEvent('keydown', { code: 'KeyE' }));
  rw.step(1.2); // state().screen.id === 'pa'
  window.dispatchEvent(new KeyboardEvent('keyup', { code: 'KeyE' }));
  window.dispatchEvent(new KeyboardEvent('keydown', { code: 'Digit1' })); // or click screenPoint('break')
  rw.teleport(20.75, 22.5); // the storeroom: walking off steps back from the screen
});
const after = await page.evaluate(() => window.__realWorldDebug.step(45));
// after.breakTime === null, every guard back on 'patrol' with onBreak === null
```

High alert (#187) from `?armed=1`: `stage({ breakTime: null, highAlert: 60 })`
sets it straight away, and `stage({ panels: { post: true } })` hacks a panel.
To watch it raised in play, stand in the officer's eye inside the corridor door
(13.5, 36.5) and fire at the east wall: it goes `raising` to the `post` panel,
and `state().highAlert` is set once it has pressed it. A found body:
`stage({ breakTime: null, stunned: { 0: { x: 13.5, z: 37 } } })`, then `step`
until the officer is `reviving`. The high-alert frame is a
`[data-high-alert="on"]` element over the canvas.

The camera corridor (#188) from `?armed=1&at=4.5,47,3.14`: `teleport(4.3, 49.5,
1.57, -0.15)` faces the terminal; hold `E` about a second (`step(1.2)` between
`keydown` and `keyup`) and Danilo steps up to its screen (#202):
`state().screen.id` is `corridor`, the view on its glass (`step(0.5)` for the
move), the crosshair hidden (the real-world host carries `data-at-screen`). A
mouse click or a tap at `screenPoint('cameras')` (or `door`, `alarm`) picks it,
and so do `Digit1`–`Digit3`, or `ArrowUp`/`ArrowDown` to move the highlight (from
the first pickable switch, past any that aren't, to BACK) and `Enter`/`Space` to
pick it; the screen stays up, and each switch toggles: its `status` goes `off`,
and picked again `on` (cameras back on early, the side door locked unless
anyone's in its doorway, the alarm panels live again). The screen's top row shows each camera's live feed. Walking
(`KeyS` held through a `step`), `KeyE` again, a click or tap at
`screenPoint('back')`, a click off the screen, or `Escape` steps back (`screen`
is `null`). `Escape` isn't advertised: in fullscreen the browser takes it to
leave fullscreen too. Stand lit under a camera (`teleport(13.5, 50)`) and step until its
`meter` fills and `highAlert` is set. Shoot one from the dark down the
corridor and its `state` is `dead` for good.

## Transition Owners

- `src/game/bridge/store.ts` owns observable cross-boundary state and actions:
  `enterScene`, `returnToOverworld`, `openOverlay`, and `closeOverlay`.
  `openOverlay(overlayId, options)` can carry overlay params and return-scene
  intent from Phaser scenes to React overlays.
- `src/game/sceneLifecycle/SceneLifecycleController.ts` maps bridge scene changes to
  `SceneManager` transitions and maps pause changes to active Phaser scenes.
- `src/game/overlays/OverlayHost.tsx` renders React overlays from the active
  overlay id.
- `src/game/sceneUi/SceneUiHost.tsx` renders scene-owned React UI from bridge
  `sceneUi` state. Status surfaces can live in the shell footer, while panel
  surfaces sit above the game card without being clipped by the Phaser frame;
  the owning scene gates gameplay and consumes UI actions.
- `src/game/shell/sceneHeaderChrome.ts` maps presentation scenes to shell-owned
  header controls. Stampede returns to Ridge from the header Back button;
  Potassium returns to the City/Overworld.
- `src/game/shell/notebookShellProfile.ts` maps selected presentation scenes to
  Notebook Shell runtime profiles. Potassium uses the `ruledBoardPage` focus
  profile, and Stampede uses the `survivalPage` focus profile.
- Phaser scenes keep local pause state only as a scene runtime concern; they do
  not decide whether an overlay should pause the engine.

## Smoke Path

Use this path when checking pattern refactors:

1. Move and interact in the overworld.
2. Open and close a React overlay from a building.
3. Enter and exit the hobbies Phaser scene.
4. Open and close a hobby overlay from inside the hobbies scene.
5. Enter the Developer Basement, open the computer console, and close it back
   to the basement scene.
6. Boot `?startScene=ridge`; verify the Ridge shell renders the Bridge tracer,
   movement works from the nature/hill entry, Cicka appears with the toy car,
   the Bridge Draftsperson advances the missing-span beat, Cicka Parallel Play
   shares the toy car (or keeping it starts Cicka's Standoff: the ring closes,
   Space/tap dodges, and winning hands over the car), returning it to the Draftsperson opens the Blueprint
   Bridge drawing table (draw beams by drag/touch, a bare
   deck fails, the traced sketch passes), the passed test visibly opens the
   crossing, and the opened crossing triggers the Bridge-to-Concert handoff.
7. In Potassium, confirm the Notebook shell renders with Back and Static Mode,
   then drag/release from outside the visible board area and confirm launch or
   recall still works. Clear or dev-skip a wave and confirm the upgrade-choice
   panel is a React scene UI panel above the notebook stage; choose an upgrade
   and confirm play continues. Confirm terminal Retry/Return actions work from
   the React panel.
8. Verify mobile touch movement, jump, and interact one-shots.
