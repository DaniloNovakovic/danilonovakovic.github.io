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
  called over the PA, the armoury open, the blaster in hand, standing in the
  armoury by its empty pegs (or at `&at=`). Start every blaster check here.
- `&cones=1` draws every watcher's pink sight cone (the aliens' and the
  cameras', #270), for tuning sight. In play there are none: an alien's
  attention reads from the alien and its marker, and a camera's coverage shows
  in green hatching on every surface it sees once the corridor terminal has
  been used (dimmed while it's hacked off), never in the terminal's feeds (#292). The hook's
  `setCones(on)` switches them mid-check.
- **The camera corridor** (#188): `?armed=1&at=4.5,47,3.14` wakes armed at
  its checkpoint, in the dark just in from the post's corner door, facing
  south down into the corridor (the terminal is on the west wall at
  `4.2,49.5`, facing `1.57`; the cameras sweep over `13.5,49.5` and
  `22.5,49.5`; the story stop is at the bridge checkpoint's bulkhead door past `30,49.5`).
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
  `ensureDevServer` and `openRealWorld` from `scripts/real-world-check.mjs` in a scratch
  script. `ensureDevServer` starts this checkout's own vite on a free port (stop it
  after with `stop()`), so parallel worktrees never share a server or test each
  other's code; set `RW_ORIGIN` to reuse a server already running. `openRealWorld`
  launches headless Chromium,
  Edge or Chrome, forces `webdriver`, clicks Wake up and pauses, and hands
  back `state`, `step`, `teleport`, `aimAt`, `renderStats`, `hold`, `click`, `waitFor` and
  `shot` (clipped JPEG). Pass `context: { hasTouch: true, isMobile: true }`
  or `{ reducedMotion: 'reduce' }` for the touch and reduced-motion runs.
- **The flight home** (Act 5, #239–#244): `?mode=interactive&oob=flight` opens on the
  same black "Wake up" card, and waking boots straight into the flight,
  skipping the ship (the checkpoint leaves `rw=flight` in the URL for the
  takeover, parsed by `devStage`). The ship hands nothing over then: no stuns,
  nobody fled. Add `&fled=1` (`devFlightOptions`) to fly as if the crew fled by
  pod, so their pods drift by in the formation; `&gentle=1` starts it with the
  gentler fire (#279); `&stage=2` (1 to 4) starts at that stage's checkpoint
  with the weapons the earlier stages offer (#280). Between stages the
  takeover shows a results card ("Fly on" calls the flight's `nextStage()`).
  Drive it through `window.__flightDebug`
  ([Flight Debug Hook](#flight-debug-hook)). `pnpm rw:flight`
  (`scripts/flight-check.mjs`) is its smoke check, the whole way: it wakes
  armed on the ship, stages the hull breach's end (`stage({ fled })`: the bridge
  crew gone by pod, the pilot seat empty), sits in it, waits for the flight
  to boot in the ship's place, lets go one of each power-up (`letGo()`) and
  saves them side by side (`flight-power-ups.jpg` and `flight-power-ups-grey.jpg`
  in the temp folder: they must read apart by shape) before clearing them away,
  on keys holds Space until the blaster overheats and fires again after its
  lockout (#276), sits still until a shot lands (nothing fires meanwhile on
  keys; on touch the blaster fires by itself), then flies the whole run, all four
  stages (#280), reading each results card (the first saved as
  `flight-results.jpg`; it checks they show stats and no score) and flying on,
  checking both big ships are knocked out and the carrier launched drones, then
  fighting the mothership (#243): the camera swings side-on (cuts under reduced
  motion: it checks either way), the keys follow the view, it rides the lanes
  between the tractor beams shooting the emitters until every one is dark
  ("emitters dark") and it turns away, checking its beams came on, a small wave
  launched and the hangar scooped the fled crew's pods, and saving
  `flight-mothership-showing.jpg`, `-beams.jpg`, `-wave.jpg` and `-away.jpg`; going for any
  power-up drifting down near him (stepping aside from a wreck chunk drifting onto him,
  and never shooting at a ship behind one, #275) and holding Space like a player minding the
  heat. It saves the first saucer knocked out and its pilot's bubble
  (`flight-knock-out.jpg`, `flight-bubble.jpg`, #277) and checks the score went
  up. It checks a weapon is picked up on the way and, on keys, that 1 and E
  switch weapons (#278), saving `flight-weapon.jpg` the first time another
  weapon fires. It checks at least one power-up dropped by
  a ship is picked up (`picked` in its output: each one, in order), the fled crew's pods drift by, a bubble drifts off,
  both kinds of shot fly, a searchlight's "?" shows on screen and its tractor
  beam fires (never two at once; `flight-searchlight.jpg` in the temp folder
  shows the meter), and saves a greyscale JPEG (`flight-shots-grey.jpg` in the temp folder) the
  first time soft and spiky shots are out in the open together, to see they
  read apart by shape. Earth (#317) must not show before the relay station
  and must never shrink while flying (`state().earth`); it saves
  `flight-earth-first.jpg`, `flight-earth-mid.jpg` and `flight-earth-side.jpg`
  (as it first shows, half grown, side-on behind the mothership). Then the dive
  home (#317): it steps through to the `earthInView` story stop, checking Earth
  came on, the dive went and the white came up in that order, saving
  `flight-earth-dive.jpg` part way, and that the stop fades on warm white with
  no card into the homecoming (#318). On the way it
  checks `Esc` pauses and resumes cleanly (`pauseAndResume`): flying, side-on
  in the mothership's fight and in the ending, the pause card up, the game
  clock held on the real clock while paused, and running again after **Click
  to keep going**. Downed, the next try leans a little off what it goes for, as the
  tests' scripted pilot does, so a stage started over never replays the same way
  (it used to loop on one death under `--reduced`). Add `--touch` (drags steer) or `--reduced` (a hit
  doesn't roll the view; the camera cuts). Its `sitInThePilotSeat`, `takeAHit`, `lookAtPowerUps`
  and `flyHome` can be imported into a scratch script.
- **The homecoming** (Act 6, #318): the flight's `earthInView` story stop fades the
  takeover to warm white (`FadeToWarmWhite`), then the shell unmounts the takeover and
  mounts the homecoming (`HomecomingHandOff`, its own lazy chunk), which starts on the
  same white. `?mode=interactive&oob=home` opens on the black "Wake up" card, and waking
  goes straight to the porch (the checkpoint leaves `rw=home` in the URL, read by
  `devHome`). When the credits finish or are skipped it saves the true-ending flag
  (`localStorage` key `out-of-bounds:true-ending`) and switches to the static
  portfolio, as the takeover's way back does. Drive it through `window.__homecomingDebug`
  ([Homecoming Debug Hook](#homecoming-debug-hook)). `pnpm rw:home`
  (`scripts/homecoming-check.mjs`) is its smoke check: it wakes into the flight, calls
  `skipToEnd()`, steps the ending to `earthInView`, watches the fade to white and the
  porch take over, checks the line, her turn, Cicka settled, the song on and a Space
  strum, `Esc` to the thanks (no flag yet), the credits (rolling, or one line at a time
  under `--reduced`) and the dedication, then Skip home: the flag saved, the porch gone,
  no page errors. It saves `homecoming-*.jpg` in the temp folder. Add `--reduced` for
  reduced motion (no sway either).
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

For a scripted check, import `openRealWorld` from
`scripts/real-world-check.mjs` into a scratch script: it boots, forces
`webdriver`, wakes, pauses, and wraps the calls below (see
[headless checks](#real-world-out-of-bounds-act-4) above). Drive the Playwright MCP by
hand only for a one-off look.

- `state()`: a snapshot of the real world (types and field docs:
  `RealWorldDebugState` in `src/game/realWorld/debugHook.ts`):
  - Danilo's room (`lab`/`deck`), `x`, `z`, `yaw`, `pitch`
  - each guard's `kind`, position, `alert` (0..1), `state`, `onBreak` (`going`/`back`/`null`), blaster `hits`, `stunned`, and `fight` (armed: `{ phase: 'drawing'/'firing', seconds, shots }`, else `null`), `raising` (saw Danilo shoot: `{ panel, progress }`, the panel's id and how far it's pressed 0..1, `0` while still running; else `null`) and `reviving` (found a body: `{ body, progress }`, the body's index in `guards` and how far it's shaken awake 0..1; else `null`)
  - `checkpoint`, `doorOpen`, `cageOpen`, `armed`, `charge` (`{ heat, overheated, pips }`), `hurt` (Danilo's hit meter: `{ hits, level, sinceHit }`), `downed`, `stuns`, `breakTime` (`{ left }`), `shipAlert` (#265, the ship's alert, the same on every floor: `{ level, quiet, quietLeft, source, lastSeen }`, `level` `calm`/`alert`/`alarm`, `quiet` seconds nobody has seen Danilo, `quietLeft` seconds until it comes down a level (`null` when calm), `source` what raised it (`{ cause: 'camera' | 'panel', id, spot: { floor, at } }`, else `null`), `lastSeen` where Danilo was last seen since (`{ floor, x, z }`, else `null`)), `panels` (each alarm panel's `{ id, hacked }`, in plan order: `post`, `breakRoom`, `bridge`), `cameras` (#188, each camera's `{ id, state, yaw, meter, hackLeft }` in plan order, `west`, `east`: `state` is `sweeping`/`noticing`/`hacked`/`dead`, `meter` its "?" 0..1 (full raises the ship to `alarm`), `hackLeft` seconds until a hacked one is back on, else `null`), `upstairsCameras` (#234, the research floor's corridor cameras, the same shape, in plan order `gowning`, `office`; `hacked` only while the corridor's breaker is pulled, #263), `screen` (#202, the screen Danilo is at: `{ id, choices }`, `id` the terminal's (`corridor`, `antechamber`) or `pa`, the PA panel's, and each switch's `{ choice, status, pickable }` in order, `status` `on`/`off` (on: cameras watching, the side door locked, the alarm system live, break time called) and `pickable` whether picking it does anything now, as the screen shows it; else `null`), `lockedDoorOpen` (the side room's door, unlocked from the terminal, and locked again), `drone` (#255, the first drone out: `{ leg, x, z, givingWay }`, `leg` `round`/`docked`, `givingWay` while it waits for the other to clear a shared stretch; `null` asleep), `errand` (#232, the second drone on its errand: `{ leg, floor, x, z, givingWay }`; `null` asleep), `caught`, `storyStop` (`pilotSeat`, #189), `paused`, `waking`
- `teleport(x, z, yaw?, pitch?, floor?)`: Moves Danilo in his room, standing still; keeps his facing when `yaw` / `pitch` (up is +) are omitted. Under automation the mouse can't look: this is how a check aims. `floor` (`'deck'` or `'upper'`, the research floor round the lab) moves him to that floor's room first, in its own metres. The research floor only runs once Danilo has been on the deck, so start with `?rw=deck` (or `?armed=1`), step a frame, then `teleport(49.5, 16.5, 0, 0, 'upper')` (the goods-in bay)
- `pause()` / `resume()`: Freezes or restarts the game clock. No pause card; the view keeps rendering
- `step(seconds)`: Runs the game that long right now, in 1/60 s frames, paused or not; returns `state()`
- `screenPoint(choice)`: At a screen (#202): where `choice` (or `'back'`, the back button in its title bar) is on the page, in client pixels (`{ x, y }`), for `page.mouse.click` or `page.touchscreen.tap`; `null` away from one or for a choice it doesn't offer. Step a few frames after stepping up first: the view moves onto the glass over about 0.35 s (a cut under reduced motion)
- `stage({ shipAlert?, panels?, breakTime?, stunned?, upstairs?, fled? })`: Sets a scene up right now instead of playing up to it; only what's given changes, and the rules take it from the next `step`. `shipAlert`: `calm`, `alert` or `alarm`, its quiet spell just started (no source). `panels`: `{ post: true }` hacks by id. `breakTime: null` calls the break off, each alien on an errand back where it left its round. `stunned`: `{ 1: { x, z, yaw? } }` lays guard 1 down stunned there, a body to find. `upstairs`: `{ 0: { x, z, yaw? } }` brings guard 0 up to the research floor there, searching round it (as an officer answering an alarm up there would). `fled`: `[2, 3, 4, 5]` sends those guards off in their escape pods, as a hull breach leaves the crew (`gone`; the pilot seat is then free, and the flight gets `crewFled`). Returns `state()`
- `setCones(on)`: Shows or hides every watcher's pink sight cone (#270), as `&cones=1` does from the start; off in play
- `renderStats(frames = 30)`: what one frame costs to draw where Danilo
  stands: `msPerFrame` (median, waiting for the GPU), `calls` and `triangles`
  summed over every pass (colour, normals, ink), `meshes` / `visibleMeshes`,
  distinct `geometries` and `materials`, visible `lights` by type, and
  compiled `programs`. For performance work: `teleport` to a spot, measure,
  change, measure again at the same spot. Headless timings only compare
  with each other.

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

The ship on alarm (#187, #265) from `?armed=1`: `stage({ breakTime: null, shipAlert: 'alarm' })`
sets it straight away, and `stage({ panels: { post: true } })` hacks a panel.
To watch it raised in play, stand in the officer's eye inside the corridor door
(13.5, 36.5) and fire at the east wall: it goes `raising` to the `post` panel,
and `state().shipAlert.level` is `alarm` once it has pressed it (`source.cause` `panel`). Out of everyone's sight it comes down to `alert` after `SHIP_ALERT.alarmQuietSeconds`, then `calm` after `alertQuietSeconds` (`step` through them). A found body:
`stage({ breakTime: null, stunned: { 0: { x: 13.5, z: 37 } } })`, then `step`
until the officer is `reviving`. The alert frame is a
`[data-ship-alert]` element over the canvas, its value the level (hidden while `calm`).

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
anyone's in its doorway, the alarm panels live again). The screen's top row shows each camera's live feed (no coverage hatching in it, #292); stepping up to it reveals the cameras' coverage on the deck. Walking
(`KeyS` held through a `step`), `KeyE` again, a click or tap at
`screenPoint('back')`, a click off the screen, or `Escape` steps back (`screen`
is `null`). `Escape` isn't advertised: in fullscreen the browser takes it to
leave fullscreen too. Stand lit under a camera (`teleport(13.5, 50)`) and step until its
`meter` fills and `shipAlert.level` is `alarm`. Shoot one from the dark down the
corridor and its `state` is `dead` for good.

### Flight Debug Hook

Flight Home (Act 5, #239, #240, #241, #242) has its own dev-only hook, `window.__flightDebug`,
installed when the flight boots and removed on dispose. Source:
`src/game/realWorld/flight/flightDebugHook.ts`. Coordinates are the field's
own metres: `x` across (0 the middle), `y` up the field from Danilo's end.

- `state()`: a snapshot (types and field docs: `FlightDebugState`): `phase`
  (`flying`, `downed` behind the Try again card, `results` behind a stage's
  results card, #280, `cleared` past the last wave: the ending, then the story stop),
  `ending` (#317: `{ t, approach, dive, white, storyStop }`, seconds into the
  ending, how far Earth has come on to fill the view, the dive has gone and the
  warm white has faded in, each 0..1 on the ending's clock, and `'earthInView'`
  once the story stop is reached, `null` before), `earth` (#317:
  `{ homeward, size }`, how far home in waves, never back, and Earth's size,
  0 not in view yet to 1), `wave`
  (the kind: `droneSweep`, `formation`, `searchlight`, `carrier`, `core` or `mothership`),
  `stage` (0 the first) and `stageName`, `stats` (the stage so far:
  `{ knockOuts, hits, weaponsFound }`), `boss` (the wave's big ship:
  `{ name, x, y, hits, toughness, out, launched }`, `launched` its drones'
  places; `null` outside its wave), `mothership` (#243: `{ x, y, emitters, lit,
  phase, beams, launched, podsScooped, out }`, each emitter `{ x, y, hits,
  toughness, dark }`, `phase` where its beams are in their cycle, `coming`,
  `warn`, `beams` or `rest`, each beam `{ from, to, on }`, `out` when every
  emitter went dark; `null` outside its fight), `side` (the camera, 0 tilted
  top-down to 1 side-on), `t` (seconds into the wave), `ship`, `hurt` (`{ hits, level, sinceHit }`,
  OB4's meter), each drone's `{ x, y, popped }` (`null` before it has come
  on) and `dronesLeft`, each saucer's `{ x, y, hits, diving, out }` (front
  row first; `out` is when it was knocked out) and `saucersLeft`, each
  searchlight's `{ x, y, hits, out, alert, look, beaming }` (`alert` its "?"
  meter, `look` its cone's angle off straight down the field, `null` once
  out) and `searchlightsLeft`, the
  `bubbles` drifting off, the wreck `chunks` on the field (#275: `{ x, y, radius }`, stage 2 only), `stageT` (seconds into the stage), the fled crew's `pods` (one per pod, `null` when it
  isn't on the field: always, unless the crew fled), `heat` (`{ level, locked }`:
  the blaster's heat 0..1 and the seconds left of an overheat's lockout, #276),
  `score` (#277), `weapons` (#278: `{ held, levels, drops }`, the weapon in
  Danilo's hands, each one's level, `0` while it isn't his, and each weapon drop
  drifting down as `{ weapon, x, y }`), `shots`, the soft
  `bolts` (shots stun them out of the air), the `spikes` (they can't) and
  the `thrown` crates and spanners (`{ kind, x, y }`, dodge-only, #279),
  `windUps` (each shooter winding up a pattern: `{ shooter, index, pattern,
  progress, hard, wall }`, `progress` 0..1 to the volley, `hard` if it can't be
  stunned, `wall` the shots a wall will fire), `gentle` (the gentler fire is on),
  `powerUps` (`{ drops, on, buddy }`: each drop drifting down as `{ kind, x, y }`,
  the seconds left of each power-up Danilo has on, `0` when off, and where
  the drone buddy is, `null` while it isn't with him),
  `outcome` (what the ship handed over: `{ stuns, crewFled }`), `roll` (the
  view's jolt from a fresh hit; always `0` under reduced motion) and `paused`
- `pause()` / `resume()`: freezes or restarts the game clock, no card
- `step(seconds)`: runs the flight that long right now, in 1/60 s frames,
  paused or not; returns `state()`
- `letGo(gap?, kinds?)`: lets go one of each power-up (or of `kinds`) across
  the far end, `gap` metres apart, in place of any drifting down, to see them
  side by side; `letGo(0, [])` clears them away. Returns `state()`
- `skipTo(kind)`: skips to the run's first wave of `kind` (`'mothership'`,
  say), from its start, with the score and weapons he has (Earth as near as it
  would be there, or nearer). Returns `state()`
- `skipToEnd()`: stages the mothership's fight with every emitter dark and
  it turned away and the whole way home flown, so the next frame begins the
  dive home (#317). Returns `state()`

As on the ship, pause first, then step. Held keys count during `step`
(`ArrowLeft`/`ArrowRight`/`KeyW`… `keydown` before, `keyup` after; side-on, #243, they
follow the view: `ArrowUp`/`ArrowDown` steer across the field), and so
does a drag: `pointerdown`, then `pointermove` on the canvas's parent moves
the ship by as far as the pointer went on the next frame.

### Homecoming Debug Hook

The homecoming (Act 6, #318) has a dev-only hook, `window.__homecomingDebug`,
installed when it mounts and removed on unmount. Source:
`src/game/homecoming/homecomingDebugHook.ts`. Its clock is the wall clock
(seconds since the porch began to show), so there's nothing to freeze; jump it.

- `state()`: `t` (seconds in), `phase` (`arriving`, `together`, `thanks`,
  `credits`, `done`), `white`, `line`, `wifeTurned`, `cicka` (0..1 on her way
  over), `song`, `dim`, `credits` (0..1 rolled) and `strums` (strums along so far).
  The timeline's numbers are `HOMECOMING_TIMES` in `src/game/core/homecoming/timeline.ts`.
- `seek(t)`: jump the clock to `t` seconds in (the song follows when it crosses
  into or out of it).
- `skip()`: what Skip and `Esc` do: to the thanks, then to the end.
- `strum()`: one strum along, as a key or a tap does.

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
