# Out of Bounds — The Fourth-Wall Secret Arc

> Status: **idea / pre-production**. Nothing here is shipped or canon until
> it's built and written into [`../player-manual.md`](../player-manual.md).
> Live slice status belongs in GitHub Issues, not here.

## Pitch

Players usually walk right, so the secret is to the left. If you keep walking
left in the Hobbies room you leave the drawn room and walk into the blank,
unfinished edge of the sketchbook. Something is waiting out there. You pick it
up, an alarm goes off, and there's no way back. You come up through the
basement onto the street, where the chick that always ran from you is waiting,
and it's evil now. You fight with a hammer, pigeons dive at you, every smash
cracks the _screen itself_, and you keep breaking it until nothing is left. On
the other side it turns into a different game, and the first thing in the
whole portfolio that isn't drawn: you wake up unplugged aboard a real, 3D alien
ship. You sneak, grab a gun, shoot your way through insect-like aliens, take over the
ship, fly it home in an invaders-style arcade shooter, and land in a quiet
closing scene: playing guitar with Cicka and your wife.
_Thank you for playing._ That is the **true ending**.

The fun comes from escalation and surprise. Each act should make the player
ask "wait, how far does this go?"

## Design Pillars

1. **Reward curiosity, not grinding.** Each act is short, about 2–5 minutes.
   Walking left should get you somewhere fast.
2. **Every act ends on a payoff.** We ship one act at a time, so each slice
   needs a satisfying cliffhanger, never a dead end.
3. **The style breaks on purpose.** Each act shifts the Digital Sketchbook look
   (sketch → blank paper → glitch → cracked glass → **real 3D** → warm final
   watercolor). Inside the simulation (Acts 1–3) and in the ending it stays
   hand-drawn. **The exception is the real world** (Acts 4–5): chunky
   low-poly 3D with flat/toon shading and thick ink outlines, stylised rather
   than realistic. It's the first thing that isn't a drawing, on purpose. The
   outlines tie it back to the sketchbook's ink so it never reads as stock
   assets. See [`../../design/style-guide.md`](../../design/style-guide.md).
4. **No turning back past the point of no return.** Until the Debugging
   Tools are taken, the static-mode switch is always there, so a recruiter
   who wanders in is never stuck. Taking them is a warned, confirmed choice
   ("POINT OF NO RETURN"), and from then on the static switch is gone: going
   back to the portfolio would break the fourth wall the escape is built on
   (Danilo's direction, 2026-11-28). A reload starts the game over (nothing
   is saved).
5. **Inspired by, never a copy.** The references below are feelings. Characters,
   enemies, art and music are ours.

## Entry Points

| Entry                                | Role                   | Notes                                                                                                                                                                                                                                                    |
| ------------------------------------ | ---------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| **Hobbies room, far left**           | Main entrance          | The current bug becomes the feature. Today the physics world is wider than the drawn room, so the player can walk off either side. Make the **left** side a disguised collision bug that opens onto the void. Fix the **right** side so it stays a wall. |
| **Street, left of the `START` sign** | Hint / second entrance | The sign is at `x=60`, at the world edge, so the street needs negative-x space. Possible uses: a hint ("the edges aren't finished yet"), a smudge that's only visible later, or a quick return to the void once you've found it.                         |

Reference points in the current code: `src/game/scenes/hobbies/runtime/HobbiesScene.ts`
(world and camera bounds), `src/game/core/console/hobbiesLogic.ts` (headless
clamp `60..900`), `src/game/core/console/content/overworldSpots.ts`
(`OVERWORLD_SIGNPOST.x = 60`).

## The Arc

### Act 1 — Walk Off the Page

It should look like a bug, not a secret. The left wall is inked as solid as the
right one, but it has no collision: walk into it and you just walk through, like
a collision bug. The camera, which was framed on the room, comes unstuck and
follows you out. Outside is blank paper, and the walk is long (about 20 seconds).
There are only a few marks, far apart: "TODO: fix left wall collision" in the
margin, a coffee ring, a placeholder labelled `ROOM_END`. Danilo says very little, three short thoughts across the whole walk: "...did I
just walk through the wall?" just outside, "...this wasn't finished." near the
first mark, and "Wait. There's something up ahead." before the end. The only sound is a sparse pencil scratch per few steps.

**Payoff:** something glowing faintly on the floor at the very end of the page.

### Act 2 — The Debugging Tools

The artifact is a **Debugging Tools** kit: a beat-up developer's toolbox lying
on the floor where the room should end. The only tool inside is a **hammer**
(decided 2026-11-26, #139: the screen destroyer plays well with one tool;
reopen only if a later act needs a new one).

The kit goes in the Backpack as a **hidden slot**. It does _not_ count toward the
`START` sign's `Secrets found: n/6` tally, so nothing gives the secret away.
As built (#148): the toolbox lies on the floor in a pulsing glow. Press `E` and
it lifts toward Danilo, a latch clacks, and he thinks "...debugging tools?
There's a hammer in here." Only a dusty footprint is left. The Backpack lists
the kit under "Off the page", outside the tally, and owning only the kit is
enough to show the Backpack button. Like every item today, it lasts for the
session.

**Point of no return (#149).** Before the pickup, a clear video-game style
warning asks whether to go on. Confirming is a choice: from here **the
simulation is broken** and you are escaping it.

**Cliffhanger (#149):** the pickup becomes a short cinematic (input locked,
the camera zooms in on Danilo and the toolbox, then back out). Then an
**alert** goes off. The way back right is shut, and the only way is to keep
walking **left**.

As built (#149):

- The warning is the one place the sketchbook flips: an **ink card with
  cream lettering**, hazard tape top and bottom, and a misprinted
  `POINT OF NO RETURN` title. It reads as the page itself warning you. "Leave it"
  has focus first, so a stray `Enter` is safe. `Y`/`N` answer directly. `Esc`
  is left to the scene and leaves the room, as everywhere else. It is a
  scene-owned panel (`pointOfNoReturn` in the scene UI registry), so screen
  readers get an `alertdialog`.
- Confirming collects the kit immediately (leaving mid-cinematic still
  counts). The player is held through the controller only, so `Esc` stays
  live. The camera zooms to 1.7× on Danilo and the toolbox (0.7 s), the kit
  lifts, and the camera eases back. Then the alert: an `OUT_OF_BOUNDS` rubber
  stamp slams across the top of the view, the view's border is re-scribbled
  every ~110 ms for ~3 s, a graphite-scratch alarm whoops six times, the
  camera shakes once, and an ink **scribble wall** draws itself in just right
  of the toolbox spot, with the page beyond it hatched out. Danilo: "...okay.
  That sounds bad." Reduced motion: every camera move is a cut, no shake,
  the wall and stamp appear whole, the border holds still.
- Walking into the wall: "It scribbled itself shut. No going back." (once per
  visit). Left past the toolbox spot the floor runs on as hurried dashes to a
  **torn opening** with a scratched arrow, 700 px further left. "The page
  keeps going. Left, then." #162 continues from that opening.
- **The broken simulation is owning the Debugging Tools.** Confirming the
  warning is the only way to get them, so no separate flag. A return visit
  starts just inside the wall, facing left, with the walk-in thoughts already
  spent. Geometry and copy: `src/game/core/console/content/outOfBoundsVoid.ts`.
  Headless: `interact toolbox` → `confirm` / `decline`, and `look` reports
  `escape: way back blocked`.

### Act 3 — Breakout

Danilo's vision (2026-11-25), one continuous sequence:

1. **Through the basement.** Further left the void runs into the side of the
   real **Developer Basement**, and the old exit ladder climbs up and out onto
   the street.
2. **The evil chick.** Outside, the chick that always ran away from you has
   turned **evil** and confronts you. The first hammer swing is on it.
3. **Pigeons.** More enemies dive in **from the sky**. Smashing them damages
   **the screen itself**: cracks across the whole browser viewport, over the
   game _and_ the portfolio chrome.
4. **Screen destroyer.** The player keeps wrecking the screen, freely, layer
   after layer: the header peels, building labels slide, the drawn street
   falls away, even Danilo's own drawing can vanish, as the illusion of the
   screen comes apart. New enemies keep coming in from the screen edges. It
   is inspired by desktop-destruction toys, never a copy.

As built (#162, step 1):

- Walking into the torn opening (past its middle) fades the view into its ink
  and lands Danilo at the **right wall of the real Basement**, facing left,
  through a ragged hole showing the blank page. It scribbles itself shut
  behind him (ink with alert-red strokes). "...my basement? Someone's been
  through here." Pressing into the shut hole: "Shut behind me too. Up the
  ladder, then." (once per visit). Reduced motion: cuts, the hole is shown shut.
- **Ransacked den** whenever the simulation is broken: desk tipped up, the
  corkboard hanging off one pin with its notes on the floor, the shelf
  leaning over, papers everywhere, claw marks, a `WANTED` poster and red
  circles scrawled around "his PC" and "his bench". Same stations, same spots.
- **Alert red** is now a shared escape token
  (`src/game/sharedSceneRuntime/escapeAlert.ts`, rules in the style guide);
  the #149 stamp and barrier use it.
- Every way out of the Basement during the escape (ladder, `Esc`, header Back)
  comes up through the **hatch onto the street** (x=280), where #163 takes
  over.
- Geometry and copy: `src/game/core/console/content/outOfBoundsBreakout.ts`.
  Headless: walking `go left` into the opening enters the basement; `look`
  reports `escape: ransacked, way back blocked`; `interact exit` lands on the
  street at the hatch.

As built (#163, steps 2–3):

- **The street in alarm** (Danilo's direction, 2026-11-26): whenever the
  simulation is broken, the street is a prison-break manhunt at night. It is
  still the street: a dark wash over the same drawing, a hatched moon,
  searchlight cones sweeping up behind the buildings, an ink helicopter
  circling with a spotlight that sweeps near Danilo, and every door crossed
  with red, ink-chevroned tape. The helicopter's nav light is a steady red,
  never blinking. Reduced motion: lights and helicopter hold still.
- **Lockdown.** Nothing on the street can be entered (buildings, the hatch,
  the CRT, the litter pile, the chick talk) and `H`/`Esc` no longer go back to
  Hobbies: "Taped shut." So a
  later Hobbies visit can't happen any more during the escape.
- **The evil chick.** Up the hatch (once Danilo has landed), the street chick
  is waiting, 2.4× its size, hackles up, a scribble of rage over its head and
  an alert-red eye under a hard ink brow (its conversation portrait gets the
  same eye). Two lines, Danilo's "...is that chick bigger than I remember?",
  then it stalks him and taunts ("run, little doodle." / "bring it."), and
  pecks (Danilo's direction, 2026-11-26: the chick attacks too): an alert-red
  `!` for ~0.6 s, then a beak-first lunge that lands within ~108 px
  (`PECK!`), then ~0.9 s before the next. A parried peck
  leaves it dizzy (ink stars) for ~1.5 s.
- **The hammer** is drawn in Danilo's hand during the escape, with two moves
  (Danilo's direction, 2026-11-26): **Swing** (`F`) connects only with an
  enemy in front of him, the way he last walked (the shared player movement
  now keeps the last facing when idle, in every scene); **Parry** (`R`) raises
  a ~0.28 s guard (an ink arc in front of him, hammer held across), ~0.65 s
  apart. A swing flattens **everything** in reach at once, so a pack can go
  down in one hit. **Swing** and **Parry** buttons come with the `streetFight` scene
  panel, which also says what's going on. On touch screens they sit off the frame so
  thumbs never cover the fight: in a row under it, or stacked in the right margin on
  a sideways phone. With a mouse on a wide screen they stay docked in the corner. Whiffs
  are free. Stepped swing, no easing.
- **The horde is endless** (reworked 2026-11-28, Danilo's direction: the
  screen cracking on every enemy hit got annoying on replays). After the
  chick, raccoons pour in from alternating sides of the view, one every
  ~0.75 s, at most 4 on the street at once, under 2 pigeons; every one
  knocked out is replaced, forever. Smashing them is fun and never moves
  anything on, and nothing cracks. Gaps are left on purpose, so a swing can
  miss them and find the building behind (step 4).
  - **Pigeons** cross the sky left and right, alternating between a low lane
    150 px above the street (jump and swing) and a high one 230 px up (out of
    the hammer's reach). As they approach they lob an egg or a dropping on an
    arc that lands where Danilo is standing at that moment: standing still
    gets hit, stepping aside dodges, and a miss splats on the street and dries
    off the page. **Parried**, it flies back (`RETURN!`) and knocks out the
    pigeon that dropped it (`BOINK!`), or the nearest one if that's gone; that
    is the only way to bring down the high lane (never needed).
  - **Raccoons** (the dumpster raccoons from the litter-pile secret) rush in
    along the ground, stop beside Danilo (each at its own distance, so a pack
    doesn't stack on one spot), raise a claw with an alert-red `!`
    over their heads for ~0.56 s (the tell; the claw carries it in
    greyscale), swipe, back off and come again. Stepping back during the tell
    dodges it; a **parried** swipe (`PARRY!`) leaves the raccoon dizzy, stars
    over its head, for ~1.5 s.
  - **Getting hit** (`PECK!` / `SWIPE!` / `SPLAT!`) knocks
    him back and stuns him for ~0.5 s (no walking, swinging or parrying,
    hammer dropped), then ~0.6 s where nothing else lands, so hits never
    chain. Nothing flickers. There is no game over: the fight only ends by
    winning.
  - Hits read muted: `BONK!`/`THWACK!`/`WHACK!` in ink, the chick folds flat
    and skids off, pigeons tumble with crossed-out eyes and feathers,
    raccoons spin off into the gutter.
- Pure progress and copy: `src/game/core/console/content/outOfBoundsStreetFight.ts`
  and `streetFightLogic.ts`. Phaser: `StreetFight.ts` plus
  `street/fight/` (one module per enemy). Headless: `swing` (or `smash`) hits
  the chick, then a raccoon of the horde (`swing pigeon|raccoon` is what the
  live scene sends; neither moves anything on); the headless fight is
  discrete, so nothing attacks back there. `look` reports `alarm: doors taped
  shut` and `fight: evil chick` / `fight: horde (endless)`.

As built (#164, step 4; reworked 2026-11-28 into an escalation, Danilo's
direction: "wait a second... what if..."). The horde never ends, so the way
on is to hit what's behind it, and it escalates outward so the player works
it out a step at a time. One number drives it: the smashes the shell keeps
(`screenDamage.smashes` in the bridge: the chick, then every smash on the
page), so it resumes after any remount.

Danilo keeps quiet through it (Danilo's direction, 2026-11-28: the player
can have their own thoughts, and the searchlights, the helicopter and the
horde are plain to see). The street gives no thoughts at all except
"Taped shut." on a taped-shut door and the one beat below, "Wait a
second... what if...". Getting hit is a shake and a knock-back, not a line.

One kind of thing breaks at a time, and a hit on any one of them is a hit on
them all, so there's no walking the street to find the right building. The
damage spreads out along the street from where the hammer landed.

- **Layers**, in order (`SCREEN_LAYERS` in
  `src/game/core/console/content/outOfBoundsScreenDestroyer.ts`; Phaser in
  `street/StreetComingApart.ts`):
  1. **labels**, 2 smashes: a swing that meets no enemy, in front of any
     building (within ~200 px of one, so the gaps between them count too),
     hits it (`CLANG!`). Every label on the street jolts and tilts
     on its bolts; on the 2nd they all tumble off. The labels stay dark
     under the night wash.
  2. **buildings**, 2: every building shudders and is left leaning
     (`CRUNCH!`); on the 2nd they all fold over and crash down, the door tape
     with them, and the first third of the rest of the street (the alarm,
     front to back) comes loose. The street's own drawing stops moving from
     the first building hit.
  3. **street**, 2: what's left to hit is the poles and signs (the telegraph
     poles, the START sign, the billboard, the CRT). Any of them (within
     ~140 px, the billboard ~180): every one
     wobbles and another third of the street falls; on the 2nd they topple
     and the rest goes with them: blank paper.
  4. **card**, 4: ~2.6 s later, "Wait a second... what if...", and the hammer
     is on the screen: a click or tap anywhere is a smash (a scene UI action
     from the `streetFight` panel; controls keep their own click; the cursor
     is a hammer), and a swing at nothing hits the glass in front of him
     (`CRACK!`). The horde thins (3 raccoons, one every ~1.5 s). Each smash
     cracks the **card that frames the game** from its nearest corner, runs
     stopping short of the middle so Danilo stays in view
     (`screenDamage.cardCracks`, drawn by `src/game/shell/ScreenDestroyerCard.tsx`).
     The Dev/Backpack header group tilts with it. On the 4th the cracked card (border, shadow, cracks)
     drops out of the picture, the header group and footer hint go with it,
     and the game is left on the page's own paper (`#f4f1ea`) edge to edge,
     the frame keeping its size so the canvas never resamples
     (`src/game/shell/screenDestroyerShell.ts`).
  5. **glass**, 6: each smash cracks the **browser viewport itself**, bursting
     from where it landed and running across the whole screen, middle
     included (`screenDamage.cracks`, `ScreenDamageLayer` mounted in
     `src/App.tsx`: one SVG, `fixed`, `z-[70]`, `pointer-events-none`,
     `aria-hidden`, over every mode until reload, or until "Back to the portfolio" from the real world mends it). The newest runs out in
     260 ms.
- **Shattering into black.** The last smash shatters the screen along its
  own crack: the glass between its runs breaks into pieces (snapped across
  at its outer ring and twice further out), every crack so far still on
  them, and after a beat for that crack to run out they fall away into
  black, nearest the last smash first (~1.5 s); then the **Unplugged** screen fades in
  (`src/game/shell/UnpluggedHandOff.tsx`): "...signal lost. Somewhere that
  isn't a drawing, something opens its eyes." Its only button, **Wake up**
  (focused), opens the real world (Act 4, `RealWorldTakeover`, ADR-0007).
- Reduced motion: no animated sliding, falling, shuddering or shattering, no
  shake; the card is just gone and the black is a cut. Nothing flashes.
- Headless: `swing page` (or `building`, `street`, `screen`, `glass`, `card`)
  aims past the horde at the page; `look` reports
  `screen: breaking=<layer> (<hits>/<of>) layers left=…`, then
  `screen: black — every layer gone, unplugged`. 16 page swings reach the end.
- Dev switcher checkpoints: `street` (the chick), `destroyer` (endless horde,
  nothing hit), `screen` (street gone), `unplugged`.

**Payoff:** once everything is destroyed, the page falls into black and the
game becomes the first-person 3D alien ship (Act 4).

_Implementation note:_ the screen damage is an app-shell layer above the
Phaser canvas and portfolio UI (Architect check first). It must never block
the way out, must honor `prefers-reduced-motion`, and must avoid strobe/flash
patterns.

Acts are numbered as built: Acts 1 and 2 play as one sequence (milestone
OB1). The old Acts 4–6 (Unplugged, Sneak, Armed) merged into one act, and the
old Acts 7–8 became Acts 5–6 (#140, 2026-11-26).

### Act 4 — The Ship

**Real life is 3D.** The whole portfolio, hammer included, was a drawn
simulation. The hammer was a virtual tool and stays behind. The real world is
first-person 3D for full immersion: low-poly toon with ink outlines (pillar 3).

**Look (#144 prototype, Danilo 2026-11-26).** Leaning towards **ink linework
over flat colour**: crisp edge lines on flat, barely shaded fills (prototype
look **C**). Mood references: _Sable_ and _Rollerdrome_ (feelings only, never
their art). Runner-up: **A**, toon shading with ink outlines. Out: **B**, flat
low-poly with no lines. The lines are what keeps the real world related to the
sketchbook.
Round 2 (2026-11-26): Danilo likes look C done as a **screen-space ink
pass** (edges found from depth and normals, so the line keeps one weight at
any distance, with a slight hand-drawn wobble and thinning into the
distance). The line should be a little thinner than the prototype's 2.2 CSS px
(about 1.8). Palette: **Night lab** (deep navy walls and floor, near-black
ink, warm yellow light strips, pink aliens). A dark ship suits the escape:
the light strips are where you get seen, the dark between them is where you
hide. Real-phone check passed: it runs, and the touch controls feel good.
The look is settled (#144 closed).

The act has two halves, a stealth escape and then an action fight (Danilo,
2026-11-26). Mood references: _Thief_, _Deus Ex_ and _Vampire: The
Masquerade – Bloodlines_ for the first half (light and shadow, vents, rooms
that feel like real places and more than one way through them), _Doom_ for
the second (pace and swagger only: stuns, no gore).

**The aliens are non-lethal** (Danilo, 2026-11-26). They look insect-like and
frightening, but they never kill: getting downed always leaves Danilo alive,
and their blasters only stun (so does Danilo's, once he has one). They keep
humans plugged in for containment and study: they are trying to understand
why humans are aggressive, what makes them commit evil and destroy other
species. The lab is that research. Hint at it quietly and never spell it out:
you always wake up unharmed, the lab is clinical rather than cruel, and the
aliens react to things goofily. Until the true ending ships, failure here is
"Try again" from the latest checkpoint. The alternate failure path that
builds on this (the Coop, `disconnect --all`) is parked in #173.

1. **Wake up.** The black screen's only button is **Wake up** (it replaces
   "Back to the portfolio" in `UnpluggedHandOff`; the click is the gesture
   the browser needs for fullscreen and pointer lock). Danilo is unplugged
   from the VR rig, a pod in an alien **lab**: the portfolio was the
   simulation running inside it. ~30 s.

   **The lab** (Danilo, 2026-11-26; built in #171). The aliens research the
   human mind here, and it should feel like it: a little horror, never gore
   or jump-scare flashes. It is small and full rather than big and empty,
   and laid out like a room someone works in, in zones (Danilo: "it should
   make sense layout-wise"):
   - **The ward** (north): the pods in a row against the wall, cabled up
     into a ceiling tray that runs to a life-support rack in the corner. One
     lamp on the rack is dark: Danilo's.
   - **The watch desk** (west): under the two monitors, a researcher's chair
     turned to them, a keypad, a drink, a bin of crumpled sketches.
   - **The procedure bay** (middle): the operating table over a floor drain,
     an instrument cart beside it, the specimen shelves on the nearest wall.
     A cable runs from the crown on the table to the desk.
   - **The way out** (south): the locked door with delivery crates beside
     it, and the vent half hidden behind a stack of crates in the corner.
   - The way from Danilo's pod to the door and to the vent stays clear.
     Heavy things stand against walls; the middle is open floor.
   - **Other people are still plugged in**: asleep in pods of glowing fluid,
     reading helmets on their heads, wires up into the pod caps.
   - **Danilo's pod is smashed open from the inside**: jagged glass teeth,
     shards across the floor, a puddle, the torn-out plug. It mirrors the
     hammer smashing the page.
   - **Ties to the old world**: a monitor shows the drawn street with the
     screen destroyer's cracks and black hole (the aliens were watching), and
     a sketchbook page lies on the watch desk under a lamp, being studied (a
     stick figure swinging a hammer).
   - **The research**: an operating table with straps, a pronged
     mind-reading crown and a surgical lamp; shelves of brains in jars (one
     jar holds an eye); a second monitor reads a sleeping brain.
   - **Mood**: fog in the far corners, a strip light that sags now and then,
     a slow red breath on the locked door. All motion stops under reduced
     motion.
   - **Toys**: a rubber ball, a crumpled page and a squishy brain can be
     picked up and thrown (click or `E`; a Grab / Throw button on touch).
     They bounce off walls and furniture and land on the table, the desk and
     the crates.

2. **Escape the lab**, ~1–2 min, no weapon. Crawl through **vents** and keep
   to the **shadows**: in the light strips patrolling aliens see you, in the
   dark they don't. You can't fight back yet. Getting caught resets to a
   nearby checkpoint, never the start of the act.

   **The vent** (Danilo, 2026-11-26; first slice). The locked door stays
   locked (aiming at it says so); the vent is the only way out for now.
   - **Pry**: aim at the grate behind the crates and hold click / `E` / the
     touch **Pry** button for about a second. It bends out and rattles, and
     springs back if you let go too soon. Then it tips flat onto the floor.
   - **Crawl**: walking into the open vent ducks you down on your own (no
     crouching needed). Inside you crawl, slower, hands busy (no throwing);
     backing out stands you up again. The duct is dark sheet metal, and the
     dark closes in (the fog comes near).
   - **Where it leads**: a short duct through the wall, a bend north in the
     dark, then east over two grates in the duct floor. The pattern (Danilo,
     2026-11-27): the first gap only shows you what you're up against, a
     later one lets you through.
   - **The first grate: the glimpse.** Bolted from below. Warm light comes up
     through its slats from a lit ship corridor. An alien researcher in a lab
     coat walks along below, stops right under you with its antennae working
     the air, then walks on. Its first round is cued: it waits out of sight
     until you crawl into the duct, arrives as you reach the grate, and stays
     under it until you've had a few seconds' look, so the first look down
     always finds it. After that it comes round every so often. Mood only: it doesn't see you and doesn't look
     up (yet). Under reduced motion it just stands there.
   - **The second grate: the way down.** On over the corridor wall and a bend
     south: this grate pries off like the first one (hold) and falls through.
     Crawl over the hole and you drop into the **storeroom**: a short fall,
     landing on your feet. There's no climbing back up.
   - **The storeroom** (#145): a cramped, dim supply closet next to the
     corridor, where the ship's cleaners live. Racks down the back (spare
     light tubes and bulbs; boxes, pod fluid, folded spare lab coats), a mop
     bucket and a pegboard of tools by the door, drums of cleaning fluid, a
     cleaner's cart left out in the middle, and two cleaning drones asleep on
     their docks, standby lights breathing. One light strip at the back. Its
     door, onto the corridor, is a service door with a drone on its sign:
     aiming at it says it opens for cleaning drones. The sneaking starts here.
   - Loose things stay in the lab: crawling takes both hands, so whatever
     you're holding is put down at the vent's mouth.

   **The ship deck** (Danilo, 2026-11-28; the corridor slice). The storeroom
   is one room of a deck laid out like a working place, rooms off the
   corridor Danilo looked down into from the vent (same corridor, same strips,
   the researcher on the same round):
   - **Out of the storeroom: wake a drone.** Aim at a sleeping drone and hold
     (click / `E` / the touch **Wake** button). Its lens lights up, it rolls
     off its dock to the door, the door slides open for it (lamp red to
     green), and it trundles out on its round. The door stays open; the
     other drone sleeps on.
   - **The drones' own ways, and giving way** (#255). Each drone has its own
     way round, and they don't cross. The first goes **left** out of the
     door: down the corridor, across the security post, in by the laundry's
     far door, up the laundry weaving round the drying sheets, out into the
     break room, where it rests ~10 s by the end of the mess table, then
     back down the corridor to its dock. It rests there ~8 s, charging, and
     goes round again. The second (the lift's, below) goes **right**, up the
     corridor to the lift lobby. Where their ways share the deck (the
     storeroom's aisle, the service door, and the corridor from the break
     room's doorway down past the lobby), one rule keeps them apart: one
     drone in that stretch at a time. The other stops where its way meets the
     stretch, waits until it's clear, holds a beat, and rolls on. Whoever's in
     the stretch has right of way; reaching it together, the lift drone goes
     first. The rule is `droneTraffic.ts`; long headless runs, with both
     drones' timings varied, check their bodies never overlap and neither
     waits for ever.
   - **The rooms.** The corridor runs north–south past the storeroom. North:
     the crew's **break room** (mess table, drinks machine, lockers, a notice
     board with the crew's mascot). West, alongside the corridor: the
     **laundry**, laid out the way it's used: washers, a dryer stack and a
     folding table under the one light; sheets drying across the middle, one
     line from each wall, a dark zig-zag nobody sees through; racks of clean
     coats (one officer's jacket among them) at the far end. Each room's walls
     are done up as its own place: tiles in the laundry, warm panelling in
     the break room, a red band and hazard chevrons at security. South: the **security
     post**, where both ways meet: the officer's desk with camera screens
     (one shows the lab, Danilo's pod empty), lockers, and the **armoury
     cage** in the south wall with the stun blaster behind bars (the walk-in
     armoury since #212, below).
   - **More than one way through.** Straight down the lit corridor past the
     researcher, or the long way round: north behind it, through the break
     room and the dark laundry, in along the lockers.
   - **Light and shadow** (#145, #291). Each strip is a real downlight: it
     lights the floor under it, the walls and whoever stands near, bright
     close by and falling off with distance (no painted pool on the floor;
     on the deck the all-over light dims, so the strips do the lighting).
     The rules' light (`lightAt`) falls off the same way, a bright core
     and a dim tail out to 3.5 m from the panel's edge, and walls stop it
     (interior glass doesn't). How visible you are (`visibilityAt`, 0..1)
     shades with that light: a little light shows you only a little, more
     the brighter it gets; it is 0 only where no light reaches. Every
     watcher's sight range follows it, from its dark sight at 0 to its full
     range at 1. An alien sees you far off in full light but only a few
     steps (3 m) in the dark, and only ahead of it (unless you walk into it).
     The dark doesn't make you invisible: stand right in front of one and it
     makes you out, just more slowly than in the light. Dark spots: between
     the corridor's pools, the storeroom doorway, a nook at the corridor's
     south end. An eye at the bottom of the screen shows how lit you are (see
     "The eye" below).
   - **Two aliens.** The **researcher** from the glimpse (lab coat): a drink
     at the machine, down the corridor, a sniff under the grate, a look
     towards security, and back. The **officer** (police-style uniform, cap,
     holstered blaster): stands behind the security desk, its back to the
     south wall and the desk facing the way in (#272), watches the corridor
     door, the armoury's door, the room, then turns round to the doors board
     on the wall behind it and ticks the watch log for a while (the window to
     slip past). The officer makes up its mind faster.
   - **Distractions.** Loose things on the deck: a spanner on the cleaners'
     cart (the first thing you find), empty cans in the break room and on the
     laundry's folding table. Thrown, they clatter where they land: a ring
     spreads on the floor out to how far the noise carries (through open
     doorways, hardly through walls). An alien inside it shows a "?", stops and
     turns its head to the sound first, then walks
     over the way anyone would (round the walls and the furniture), looks
     round for a few seconds, and walks back to where it left off; a can
     still rattling where it's looking doesn't start it over. It still sees
     you on the way. Put down (E, or a long press on touch) instead of
     thrown, a thing makes no sound. Holding one on the deck, the prompt says
     it: "the clatter draws them over". The officer is the one this is for: a can lobbed up the
     corridor's end from the laundry door takes it off the desk.
   - **Being seen is readable, in stages** (the Thief / Dishonored / Hitman
     pattern: unaware, suspicious, searching, caught). In play an alien's
     attention reads from the alien itself (its head turn, its "?" or "!"
     meter) and from the HUD's eye; there are no sight cones (#270). For
     tuning, dev mode (`&cones=1`) draws a pink cone on the floor for every
     watcher: how far it would spot you where you stand now, long in the
     light, a few steps in the dark, stopping where its sight does (walls,
     shut doors, anything tall), so it never shows through a wall.
     Seen, a "?" fills over its head with a meter under it. Past a third it
     goes yellow, stops and stares. Past the notch (60%), once it loses sight
     of you, it walks to where it last saw you and searches: a long look round
     the spot, then up to three hiding spots near it (dark corners, anywhere
     out of sight of the spot, within ~6 m' walk, rooms next door included),
     a shorter look at each, then back to its round. Full is a red "!",
     caught. Under the notch, out of sight, it calms down and goes back to its
     round. The marker (and the dev cone) takes the state's colour.
   - **The guard state machine** (#267, `core/realWorld/guardBehaviour.ts`).
     Every alien runs one explicit machine, stepped by `dt`: `patrol` /
     `dozing` → `suspicious` (stop, turn, stare; a noise: turn to it, a
     beat, then go) → `investigating` (walk to the noise or the last
     sighting) → `searching` (the spot, then its hiding spots; a noise gets
     the look round only) → `returning` (back where it left its round).
     **The guards answer the alarm** (#269, `alarmResponse.ts`). The cap:
     every guard on the alarm's floor, plus the nearest free officer from
     the other floor, who comes by the freight lift (`guardLift.ts`; one at
     a time). On the alarm's floor an officer goes `hunting` (an orange
     "!", running) to where Danilo was last seen (or what raised it), then
     searches there; an officer posted in its own room (the security desk,
     the checkpoint desk, the pilot) is `holding` its post, facing the way
     in; a researcher doesn't fight: it runs for safety (`sheltering`, its
     plan's `shelter`: the break room, the cockpit) and, seeing him, is
     `pointing` him out ("He's here!"), which raises the ship to alarm on
     him. A researcher never catches. At `alarm` an officer that sees him
     goes to `combat` ("There!"), turns on him and **draws** rather than
     catching: the shoot-back rules, a 0.7 s warning beat, then a stun bolt
     every 1.2 s, three hits and he's down. It stays survivable: out of its
     sight it stops (a posted one holds its post again), his hits mend, and
     hacking the alarm off stands everyone down. The ship coming down to
     `alert`, the posted and the sheltering go back to their rounds and the
     hunters search on; at `calm` everyone goes back, the visitor by the
     lift. A Try again puts the guards back on their rounds and the ship
     calm. After any search an alien
     stays **wary** for ~45 s: it makes you out 1.4× quicker, and a faint
     "?" hangs over it. Every change of state has a cue: the head turn, the
     "?" or "!" and its colour, and a short call over its marker ("Hm?",
     "Who's there?", "I'll take a look.", "Where are you…", "Must've been
     nothing.", "On my way!", "There!", "Got you!", "Man down!",
     "Intruder!"), readable muted. All of it goes through `clarity`: no
     sight through walls, or out of the dark further than it allows, and a
     search picks hiding spots from the room, never from where Danilo is.
     Each state's numbers are named constants there (`SUSPICIOUS`,
     `INVESTIGATE`, `SEARCH`, `HUNT`, `COMBAT`, `WARY`).
   - **A dozing post** (#209). An alien can be posted dozing, late in a long
     shift. While it dozes at that post it sees nothing: not Danilo stood in
     the light in front of it, not a body, not the armoury standing open. It
     shows a calm "z" and no cone. Any noise it would hear wakes it, and it
     goes to look like any alien that heard one; the ship going above calm wakes it too.
     Woken, it stays awake until the next Try again.
   - **The eye.** At the bottom of the screen, an eye shows how visible you
     are where you stand (`visibilityAt`, the same value the aliens and cameras read): shut and dark in the shadows, where
     every alien makes you out only within its dark sight, wide open and
     glowing yellow in a pool of light.
   - **Crouching** (#304). `C` on desktop, a round **Crouch** / **Stand**
     button beside the action button on touch; a toggle. Crouched, the eye
     drops from 1.6 m to 1.05 m (eased over 0.2 s), walking slows from 4 to
     2 m/s, and how visible Danilo is drops by one factor on the same value
     everyone reads: `visibilityOf` = `visibilityAt` x `STEALTH.crouched`
     (0.5), in `core/realWorld/stealth.ts`. Aliens, cameras (and their
     cones) and the eye all read it, so a dim spot at a pool's edge hides
     him crouched where standing would not, while full light still shows
     him across a room, and right up close in the dark he's still made out.
     A camera's painted coverage stays as it is for someone standing. The
     duct is a crawl either way; a fall, Try again and a floor change
     through the hatch stand him up; the lift keeps him as he is.
   - **Night vision** (#305). Where the rules' light leaves the spot he
     stands on and the spot 2 m ahead both at the dark floor (`darkAround`
     in `realWorld/nightVision.ts`, from `visibilityAt` on the floor as it
     stands: alarm beacons, a pulled breaker), the view fades over about
     0.6 s into a grainy, low-colour green: one tint on the ink pass
     (`inkPass.ts`, `nightVision`), the dark lifted, falling off with
     distance and towards the edges, the lines still ink. Not in the lab or
     the duct, which keep their own dark. Reduced motion keeps the grain
     still. It changes nothing in the rules: the aliens still make him out
     only within their dark sight, and he sees them as ever.
   - **One visibility rule** (#266, decision (c)). `clarity` in
     `core/realWorld/stealth.ts` decides how clearly anyone makes out someone
     at a distance, from how visible the one being seen is where they stand (`visibilityAt`): an alien looking
     for Danilo, and Danilo looking at an alien. The renderer draws each alien
     by it (`alienShade.ts`): unlit and out of Danilo's dark sight it fades
     into the dark, its eye glints and a cold rim showing first as it gets
     close. Sight is mostly even (Danilo 12 m into full light, 4 m in the
     dark; the aliens 8–10 m and 3 m): they see a little worse in the dark.
     The research note that explains why goes in with #260. All numbers in
     `STEALTH` and `SIGHT`. Hidden in the dark, the view says so too: its
     edges darken and the colour drains (a fade, no movement).
   - **The laundry's sliding doors.** The laundry opens off the break room
     through a sliding door that keeps the damp off the food, and out into
     the security post through another. They slide open for whoever comes up
     to them, Danilo, an alien or a drone (their lamps are green: anyone may
     pass), and while one's shut nobody sees through it. Every floor's sliding
     doors work by this one rule, the research floor's included (#259). The break room has a galley to
     wash up in: sink, cupboards, plates drying.
   - **Interior glass** (#210, `G` on a room's plan). A glass wall between two
     rooms stops feet, thrown things and shots, but not sight: aliens and
     cameras see through it as through open air, so the light where Danilo
     stands still sets how far they see him. An armed alien that sees him
     through it holds its fire, and one that fills its "?" on him through it
     can't catch him from there (#214): it goes round by a door to where it
     saw him, and catches him only if he's still there when it arrives.
     Noise carries through it as through a wall.
     A `G` cell is one thin pane down its middle (#253), along the wall it's
     set in, in a slim frame (sill, header, posts where a run ends); the rest
     of the cell either side is floor, so each room comes right up to the
     glass. Feet, throws and shots stop at the pane, not at the cell's edge;
     sight passes through it, and routes reach either side of it. The face
     towards the brighter room catches a faint sheen.
   - **Picking up.** Whatever's under the crosshair and within reach glows a
     little, so you know what you'd pick up. Held, it turns with your view.
   - **Caught.** "It saw you. A sting in the neck, then nothing…" and **Try
     again** puts you at the latest checkpoint (the storeroom, then the
     laundry or the corridor nook), the aliens back on their rounds, the door
     still open. Non-lethal, as always.
   - **The end of OB3: the blaster, out of reach.** Reach the cage: the
     blaster hangs there behind bars, charged and humming, locked in. "To be
     continued."
   - Dev: `?mode=interactive&oob=unplugged&rw=deck` wakes up in the storeroom.

   **After the blaster** (Danilo, 2026-11-28): OB4 stays Deus Ex-like. The
   blaster opens a way, it doesn't close the others: every encounter keeps a
   sneaking route, a hacking or tool option (a computer that turns cameras
   off, distractions), waiting it out, and going in blasting. The instinct
   will be to shoot; letting a player notice that, and that they didn't have
   to, quietly answers what the aliens are studying.

   **The aliens** (Danilo, 2026-11-26). A bit scary, never goofy blobs, and
   never gore: upright insect people, part ant, part machine. A long chitin
   head on a thin neck, glowing compound eyes, hooked mandibles, elbowed
   antennae that twitch, a hunch, claws for hands and a small second pair
   folded at the chest, reverse-jointed legs, the gaster pushing out behind,
   and steel bolted on (a plate and a red lens over the skull, cables into
   the collar). They wear what their job needs: lab coats for researchers,
   officer or police uniforms for the armed ones.

3. **The gun.** A chunky alien stun blaster, from the armoury off the
   security post. Taking it is quiet: the "Doom" pace only arrives if you
   choose to shoot (OB4 rules below).
4. **Fight through the ship**, ~3 min, first-person, to the **control room**,
   and take the ship over. The aliens are the ones who kept Danilo in the
   simulation and want Danilo back in the pod: the insect people above, the
   armed ones in uniform. The blaster **stuns**: they seize up, spin and
   flop over with a buzz. No blood, nobody dies (same tone as Act 3's knock-outs). Each
   alien shows an alert-red tell before it shoots.

   **OB4 rules** (Danilo, 2026-11-30; grilled on #138). Introduce a system,
   then let the player use it; every moment offers at least two ways.
   - **Opening the armoury.** Two ways: lob a can to draw the officer off its
     desk and hold the **release button** on the desk; or **hack the PA
     panel** in the break room's galley, by the sink (hold to step up to its
     screen, #202, and switch "Break time" on). It announces **break time**: both aliens walk to
     the break room for ~35 s, then a chime sends them back. You slip out
     through the laundry's sliding door as they come in, and take the long
     way round to the empty security post. Whoever comes back to the armoury
     standing open starts searching.
   - **The blaster.** Stun only. A researcher goes down in 1 hit, an officer
     in 2. A stunned alien stays down until another alien finds it: the
     finder goes orange, calls it in (the ship goes to `alert`, never
     `alarm`: a body isn't an intruder seen, #267), kneels and shakes it
     awake (~5 s), then both search the area. No ammo pickups: the charge overheats
     after ~4 quick shots and cools down, shown as pips on the gun.
   - **Noise and alert.** Every shot makes a big noise ring (like a can).
     The ship has one **alert state** (#265, `core/realWorld/shipAlert.ts`),
     the same on every floor: `calm`, `alert` (searching) or `alarm`
     (intruder confirmed). It goes to `alarm` only when an alien that saw you
     shoot reaches an alarm panel (stun it or hack the panel first), or a
     camera catches you, and up to `alert` when an alien finds a stunned
     crewmate (#267); it remembers what raised it and where you were last
     seen. `alarm` holds while anyone can see you, comes down to `alert`
     after ~45 s with nobody seeing you, and to `calm` after ~60 s more; never
     straight from `alarm` to `calm`, except by hacking the alarm system. Above
     calm: faster patrols, longer sight (more on `alarm`), dozers woken, no
     break-time hack. Every sneak route must still be possible on alarm.
   - **The alarm, seen and heard** (#268). A beacon over every sliding door
     (`P`), on both floors, a lamp each side of it. `calm`: a dim standby green, a small light by the door that lights nothing (#291). `alert`: a
     steady amber glow, the light a little warmer, the PA's two falling
     chimes; it lights nothing more. `alarm`: red, two beams sweeping round
     each lamp (1.2 Hz, never past 3 Hz), the strips and all-over light
     shifted to red, three falling chimes and then a klaxon whooping through
     the ship, louder by a beacon, muffled through walls. Back to `calm`: two
     rising chimes. **Fewer shadows, by the rule:** on alarm each beacon
     throws a pool (`BEACON` in `stealth.ts`) that `lightAt` counts, for the
     aliens and cameras as well as on screen: the ship as it stands on alarm
     is `underAlarm(room)`, so a dark doorway gives you away. The corridors
     between the doors stay dark. Reduced motion: no beams, steady pools,
     the same red, and the klaxon held quieter. The PA's lines caption
     every change, so it all reads with the sound off.
   - **Aliens once you're armed.** A full red "!" means it draws and fires
     after a ~0.7 s alert-red tell. Unarmed, a full "!" is still caught.
   - **Danilo.** About 3 hits down him; the meter refills after a few seconds
     unhit, shown as the screen edges going blue and fuzzy (no bars or
     numbers; the eye stays). Downed is "Try again" from the latest
     checkpoint: after taking the blaster and on entering each encounter.
     Stunned aliens stay stunned across a Try again. Light aim assist on
     touch only.
   - **Hacking, second step.** Holding on a terminal (or the PA panel) steps
     you up to its screen (#202): the view moves onto the glass, an in-screen
     pointer on desktop, or `↑`/`↓` and `Enter` (a tap on touch), 2–3 big switches, each reading how it
     stands (cameras ON/OFF / side door LOCKED/OPEN / alarm system ON/OFF;
     break time on the PA), `1`–`3` too. They switch back as well, like a
     Deus Ex security console (the side door won't lock on anyone in it;
     break time can't be called off). It stays up for as many as you like; the corridor terminal shows
     each camera's live feed. Walking away steps back (on every device; `E`
     again, or **‹ BACK** on the screen, too; `Esc` works but isn't on the
     hint, since the browser keeps it for leaving fullscreen). The world doesn't pause: that's the
     tension at the quiet moments. Alarm panels stay a quick hold (you're under fire
     there).
   - **Cameras.** They sweep slowly with the aliens' "?" meter.
     Full, the camera raises the alarm itself. Hacked off for ~30 s, or shot
     (1 hit, sparks, gone for good, but loud). **Coverage** (#270, #292): once
     Danilo has stepped up to the terminal that switches them (its feeds show
     him the cameras), every camera's coverage is painted in green diagonal
     hatching on everything it sees, in the world: floor, walls, doors and
     props, so it's never mistaken for an alien's. Full strength while it
     watches, dimmed while it's hacked off, gone once it's shot; never in the
     terminal's feeds (looking through the camera, you don't need it). A
     surface counts as seen where someone standing against it would be seen,
     if it faces the lens and isn't above it (`surfaceCovered` in
     `core/realWorld/coverage.ts`); the renderer paints it per pixel by the
     same sum, as a step of the ink pass (`realWorld/coverageOverlay.ts`), apart
     from the lighting. Coverage is
     the whole sweep: every spot where its look would see you at some point
     of it, from the light you'd stand in, stopped by walls, shut doors and
     anything tall, through interior glass (`cameraCoverage` in
     `core/realWorld/cameras.ts`, which calls the look itself). A shot camera
     shows none.
   - **Encounters.** (1) The security post, the officer back at its desk.
     (2) A camera corridor, where hacking gets its second step. (3) The
     control-room antechamber: two officers. Its terminal can fake a **hull
     breach**: the crew file into the escape pods and launch, and the
     control room is empty. Or stun the crew and tip the pilot off the seat.
     The corridor's terminal offers cameras off (~30 s), opening the locked
     service passage that runs alongside it, and calming the alarm (high
     alert off, every panel hacked).
   - **The spine** (#211, the camera corridor rebuilt from the #207 draft).
     The ship's main way forward, with rooms off it: the **crew quarters**
     (a landing, two shut cabins, the captain's door), the **service
     passage** (pipes, a breaker panel left open, the drones' charger and
     flap), and up the main corridor the **lift lobby** (the freight lift,
     ridden up since #232, below) and the **washroom** off the nook. The cameras guard what
     matters to the crew: the west one the passage door, the east one the
     landing, each under a light so it sees what it watches. Sneaking past
     takes timing; each may glimpse you (a "?"), but not long enough if you
     keep moving. The passage door is slipped into while the west camera
     looks away.
   - **The armoury** (#212, from the #207 draft; the cage before it). A small
     room off the security post's north-east corner, behind a locked sliding
     door (`A` on the plan) that the desk's release button opens, as it opened
     the cage. Inside: the officers' spare uniforms, the one blaster on its
     charging pegs at the back (the pickup), the ship's other blasters in a
     sealed crate, uncharged. Its light is on only while the door's open.
     Its camera, on the post's west wall, is out of order (drooped, lens dark,
     hanging off true; a work order on the desk says it's fixed tomorrow, by
     the engineer who left the breaker panel open), so the officer watches
     the door itself: a look at it in its round, between the corridor door
     and the room. Taking the blaster sets the checkpoint inside, in the dark
     by the door. The cage's strip in the post went with the cage.
   - **The bridge checkpoint** (#213, from the #207 draft; the antechamber
     before it). 9 × 9 m: in by the bulkhead door, past the sign-in desk to
     the bridge door. The **desk guard** dozes at the desk (a dozing post,
     #209): blind until a noise wakes it, then it watches the way in, lit by a
     strip just inside the door. The **runner** makes the bridge's coffee, its
     back to the room, carries it through the ops room to the pilot's
     shoulder in the cockpit, and comes back. The terminal is the
     **damage-control panel** by the bulkhead door, in the dark (same
     switches). A weapon rack, the coffee station, a visitors' bench, the
     sign-in log, a comms panel; a door in the north-east corner onto the
     **pod corridor**, where the four pods' hatches and the muster station's
     alarm panel now are. Its walls also lay out the **ops room** (the
     navigator's console on its north wall) and the **cockpit** forward of it
     (the pilot seat and the helm at the window, behind its own door). With
     the desk guard awake, a dark seam between the doorway's light and the
     desk's still leads to the panel.
   - **The bridge** (#214, from the #207 draft; the control room before it).
     The **ops room**'s north wall is **glass** onto the pod corridor, the
     navigator's console against it; comms on the south wall with a message
     waiting for the captain (a lamp blinking); the captain's chair, empty,
     its back to the cockpit bulkhead and its eyes on the door in. The
     **pod corridor** is lit only by **emergency floor lights**: small lamps
     in the floor along the glass, each with a small pool, and one under the
     muster station's panel. Up against the glass in one, the navigator
     makes you out; along the pods' wall it can't, and you watch the bridge
     through the glass and time it. Emergency suits hang by the pods.
     Checkpoint, ops room, cockpit and corridor make a loop.
   - **The freight lift and the research floor** (#232, from the #208 draft,
     `drafts/upperDeck.ts`). A secret: the lobby's call panel wants a crew
     tag, so Danilo rides up with the **second drone**, which wakes only once
     the first is out. It parks on the lobby's pad, the lift opens for its
     tag, and anyone in the car (clear of the doorway) rides with it. The lab's
     plan is now the whole floor's (`LAB_ROOM`): the **landing** (drone pad,
     call panel, a delivery cart, the rota and ward list, one line flagged),
     the **corridor** along the lab's south wall with the **viewing window**
     (interior glass) onto the pod, the **gowning room**, and the lab's door,
     staff and drones only (it opens for the drone). The drone sweeps the pod's glass for
     ~25 s, rides back down and docks, wakeable again, so the ride is always
     there. The landing's panel calls the lift down any time; arriving in the
     lobby sets the **lobby checkpoint** (ranked below the armoury, so it
     never replaces a later one). The vent's duct still runs inside the
     service chase; its far end passes inside the landing's west wall, drawn
     from the duct as open. The car (#256, `liftCar.ts`) is one steel box on
     both floors: bumper rails, checker plate, a caged light, a tag panel and
     a floor indicator by each doorway. It has both floors' doorways (the
     deck's in its west end, the landing's in its south side), so riding never
     swaps a wall for doors. Its doors show shutting before it leaves; on the
     way the landings' light slides past the doors' seam and the indicator
     changes floor halfway (under reduced motion, a cut with the hum).
   - **The rooms off the research floor's corridor** (#233, built to draft 3,
     which now reads them from `LAB_ROOM`). Each a workplace first, with
     sliding doors (`P`). The **analysis room**: the monitor wall (a screen
     per subject; the third, his, the broken drawn street), three
     workstations facing it, the lead's desk against the west wall facing the
     door, the files; lit only by its monitor wall. The **logger** by its
     door prints this escape: aim at it and Danilo steps up to its screen like
     a terminal (`LOGGER_SCREEN`, a read-only screen in `deckScreens`). The
     log is `escapeLog` (`core/realWorld/escapeLog.ts`), built from the
     escape's state plus its `record`: shots fired, who was hit and who was
     stunned (once stunned, always on record, even revived), and how many
     times the ship went up to alarm, went to a search (down from alarm, or on a body found), and stood down. A Try again keeps the record. Lines:
     the wake, the vent, the deck; the blaster taken; discharges; each alien
     stunned, or struck and standing; each camera destroyed; alarms
     raised, searches, stand-downs; each alien "not engaged"; "no crew incapacitated" when nobody
     was stunned; "logging continues". Clinical, never judging; wording in the
     i18n messages, for Danilo's sign-off. The **reference store** (dark): the
     scanning bench by the door (a hammer and a sketchbook, tagged subject
     3: what Danilo had on him when taken, scanned long ago, #261; the bench
     reads as long finished: dust on everything, the ring parked under a dust
     cover with its lamp off, a yellowed intake tag with a "scanned" tick, and
     the scan printout by the hammer showing it as a wireframe, the sim's
     hammer built from it; no readable date, so #141 stays open), shelves with an aisle (a teddy beside a rifle, a wedding photo
     beside a war headline). The **lead's office**: the desk in the far
     corner facing the door, its family's photo, a desk lamp left on (the
     room's one light), a visitor's chair, a bookshelf, a plant. Past the
     draft: the desks have chairs, and the conclusion is on a whiteboard
     (where the draft's note put it) so it reads from across the room.
     **The lead's story** (#260): it is coming round to subject 3 being a
     person, not a specimen, and every wall piece is a trace of that. The
     **corkboard** opposite the desk holds subject 3's own drawings from the
     sim, pinned in order as evidence (the street, the hobbies room, Cicka
     from the Ridge's own sheet, Cicka asleep), a red string from a photo of
     pod 3 through every pin, the lead's notes under them ("stimulus
     response?" / "its own rooms, from memory. why?" / "nothing in the sim
     prompted this." / "it draws for itself."). The **whiteboard** strikes
     through "Subject 3 is a specimen.", "…is a pattern.", "…is a
     tool-user." and leaves standing a question: "Subject 3 is aware?". The
     **reading corner** fills the side that was empty: an armchair (back to
     the south wall, the door in view, not in line with it), a side table
     (its lamp off, a cold mug, the printed sketches, the lead's notebook
     open), the lead's lab coat on a stand by the door. Walking gaps stay
     1.1 m or more (`walker.test.ts`). The **notebook** is #266's note on
     human night sight ("in the dark, it sees us before we see it"). All of
     it hints, never states (#141 stays open: nothing rules out a friendly
     researcher). Wording in `officeProps`, `archiveProps` and the i18n
     `pages`, for Danilo's sign-off.
   - **Pages to read** (#262): one-off lore, no collection. A page left open
     upstairs (`UpstairsPlan.readables`: an id, its face, which way its top
     points) is aimed at like the logger, and a click or E leans Danilo in
     over it: the view moves onto the paper (the logger's step-up, a
     `Readout` drawn as paper by `readables.ts`), back by E, BACK or walking
     off. The **night watch's shift journal** lies open on the analysis
     room's far workstation, out of the corridor cameras' sight (tested with
     every door open): a long shift, the drinks machine downstairs jammed,
     "Subject 2 stopped responding on day 40. Subject 3 keeps building
     things.", sim 3's anomaly left to the logger till the lead comes in
     (why there's no alarm, and that the logger is automatic), and a last
     entry that breaks off. The lead's notebook in the office is the second
     page. A new page is a plan entry and its words.
   - **The research floor's corridor cameras** (#234, built to draft 3's
     marks, which now read them from `DECK_ESCAPE.upstairs`). Two basic
     cameras on the corridor's north wall, the existing camera rules
     unchanged: `gowning` looks west down the corridor at the gowning room's
     door, `office` east at the office's. Draft 3 had one night light
     mid-corridor; a camera sees only its `darkSight` (3 m) into the dark, so
     Danilo moved it to the doors: a night light over each door they keep,
     the middle of the corridor dark between them. Their sweeps (12 s, out of
     step) leave a clear way from the landing to the gowning room about half
     the time. Full, one raises the alarm for the whole ship (logged), and it's still on when you ride the lift down; shot
     (the blaster now fires upstairs, at cameras only: the aliens a floor
     down don't hear it), one is dead for good and the log lists it. No
     terminal up here. In the core: `Escape.upstairsCameras`, stepped with
     the deck's while Danilo is upstairs (`stepCameras`, `cameraPlansOn`,
     `camerasOn`); drawn by `createDeckCameras(lab, …, 'upper')`.
   - **The goods-in bay and the corridor's breaker** (#257, #263). The
     landing shrinks to a **goods-in bay** (two cells wide): deliveries wait
     on wall shelving (pod fluid, folded coats), a signed-for clipboard hangs
     by the lift's doors, and the lift drone's **upstairs charger** sits under
     the ward list: done sweeping, the drone parks on it about 12 s
     (`ErrandPlan.charger`) before the pad and the ride down. A
     **maintenance notice** pinned by the ward list says the corridor cameras
     are on night mode and their breaker is in the service chase. No
     collectable. The **service chase** gets a walk-in end (two cells, clear
     of the duct) behind a sliding door off the corridor by the bay, lit by its
     own work light; the labelled **breaker** on its north wall is in view
     from the door. Hold the action on its handle to pull it: the corridor's
     two cameras go off (the camera rule's own `hacked` state, for
     `upstairs.breaker.seconds`, 40 s) and its night lights with them
     (strips on the `corridor` circuit, cut while either camera is hacked:
     `corridorPowerOut`, `circuitOff`), so darker is safer through the
     light model itself. Then both come back on. It can't be pulled again
     while the power's out, or once both cameras are shot. The logger notes
     "power fault, corridor". Throwables and the other options are cut.
   - **The end of OB4.** Sit in the pilot seat: stars. "To be continued."

   **As built (#189): the antechamber and the control room** (since #213
   the bridge checkpoint and the bridge, above). OB4 is built
   end to end; the player manual has the details. The spaces past the deck
   are being redesigned (#207); the layout rules and the reference reading of
   the lab and deck are in [`ship-layout-reference.md`](ship-layout-reference.md).
   - Past the camera corridor, a sliding door into the **antechamber**
     (checkpoint on entering, in the dark corner): one officer at a desk
     watching the way in, one pacing between the control room's door and the
     **terminal** in the dark corner by the way in. Its screen ("BRIDGE
     SECURITY") has the **hull breach alarm** and the alarm system.
   - The **control room** past it: the **pilot** in the pilot seat before a
     long window of stars, a **navigator** at the consoles, four **escape
     pods** along the north wall, and a third alarm panel.
   - **The hull breach**: the PA wails, and the four of them scurry for the
     pods in a goofy panic (claws up, a yellow "!"), minding nobody; each pod
     launches with a thunk as its alien gets in and drifts off past the
     window. A stunned one stays where it fell. It works on alarm.
     Across a Try again, the ones gone stay gone and the rest keep running.
   - **The stun way**: stunned in the seat, the pilot slumps; hold on the
     seat to tip it out onto the floor. Nobody sits on an awake pilot.
   - **Sitting** (a click on the empty seat): the view settles into it, turned
     to the window, and the "To be continued." card comes up.
   - The antechamber and the control room are drawn as a room of their own,
     shown only while Danilo's in them or someone's at the door between.
   - **Quietly counted.** The session keeps a silent count of stuns; OB4
     never shows it as a number (a later act or #141 decides where it
     surfaces). The one place the game shows Danilo his own choices is the
     logger upstairs (#233), and only as the aliens' record.
   - **Later, not OB4.** A hacking minigame of our own (Deus Ex as a feeling
     only); pickpocketing (maybe the Coop, #173); dragging bodies, with
     medics or backup coming for found ones; a lethal option (a story call
     for #141/#173, not a gun mode).

**No way out from here.** The game takes the full viewport: no portfolio
header, no static switch, no Back. Real fullscreen where the browser allows
it; on iPhone (Safari only allows fullscreen for video) it fills the visible
viewport with the shell hidden. The browser always lets `Esc` drop
fullscreen and pointer lock, so `Esc` **pauses** behind a "click to keep
going" card. Reloading the page is the only reset (nothing is saved across
reloads yet), and it isn't advertised.

**Controls.** Desktop: WASD + mouse look (pointer lock), click to fire.
Touch: left thumb stick to move, drag on the right to look, a fire button.
Comfort: no head bob, a steady crosshair, no camera shake or kick under
reduced motion. Enemies are slow and readable.

**Cliffhangers.** OB3 ends with the blaster spotted out of reach; OB4 ends
sitting in the pilot seat.

### Act 5 — Flight Home

From the pilot seat the game becomes an **invaders-style arcade shooter**
home to Earth: your ship along the bottom, waves of enemy ships coming down,
power-ups, a mid-boss and the mothership. It reuses the 3D setup from Act 4,
drawn in its own look (below). About **8–10 minutes in four stages** that
build up, each ending on a set-piece (#280, decided 2026-12-12; it was three
waves and the mothership, about 3–4 minutes, Danilo's calls 2026-12-10,
which played as ending far too soon).

**The look: white pen on black card** (#274; Danilo chose ink on black,
2026-12-12, and the take below was picked from three mood frames). Out in
space the sketchbook's ink comes back inverted, which ties the flight into
the fourth-wall arc: everything is drawn in a warm cream pen on a black page
and shaded the sketchbook's way, by hatching. A piece's grey decides it: light
is solid pen, mid tones cross-hatched, dark ones single strokes or bare card.
Danilo's hull is the one solid-white thing on the field, with a black keyline
round it, so he's always findable, even inside a searchlight's cone. The
lines and hatching boil, redrawn six times a second like hand-drawn
animation, on the game clock, so they hold still when paused and through a
hit-stop; under reduced motion they never boil. **Colour is a spot ink kept
for danger**: the enemies' shots, their eyes and lenses, a tractor beam, a
searchlight once its "?" runs orange (a calm cone is sparse pen strokes), the
heat bar running hot. Power-ups are in the pen too, apart by shape and name.
Stars are pen specks with a few hand-drawn asterisks. The HUD is the same
pen: handwriting, cream boxes on black with the sketchbook's hard offset
shadow, and a heat bar whose hatching gets denser as it heats.
Its numbers live in `flight/flightLook.ts` (`FLIGHT_INK`, `INK_TONES`,
`HUD_INK`) and the ink pass's `hatch` tone; anything new in space, such as
#275's landmarks, is drawn in the same pen by giving it greys from
`INK_TONES`. The style sheet is
[`real-world.md`](../../../.agents/skills/visual-direction-artist/references/real-world.md).
Not taken: neon line ink (dark fills, lines glowing in each ship's hue; it
read cleanly but looked like any vector shooter) and a woodcut (engraved
horizontal lines, one red; striking big, noise at the flight's scale).

**Who's out there.** The same insect aliens, in chunky saucers and drones. No
chickens or birds: that keeps us clearly away from _Chicken Invaders_, and
the evil chick and pigeons belong to the simulation. Wave patterns,
power-ups and the boss are our own.

- **Drones are machines; saucers are crewed.** Unmanned drones pop into toon
  scrap. A crewed saucer that's hit enough is _knocked out_: it sputters, and
  its pilot pops out in an **escape bubble** and drifts off. The mothership
  scoops the bubbles up. No gore, nobody dies, the same goofy tone as the
  hull breach. The aliens want Danilo back, not dead.
- **Shots come in two kinds** (NieR-inspired, see Inspiration Boundaries):
  soft, round ones the blaster can stun out of the air, and hard, spiky ones
  you can only dodge. They differ in **shape**, not just colour.
  As built (#240): the drones fire spiky ones (machines fire hard, and the
  sweep plays as it was tuned); the formation fires soft ones, and the ship
  diving at you, spiky. The searchlights fire soft ones too (#279, see
  Bullet patterns below). Since #274 soft ones are hot-pink blots in a cream
  pen ring (a ring says you can shoot it down), spiky ones bare orange stars,
  and Danilo's own shots long thin strokes of the white pen: three shapes, so
  they read apart in greyscale. Since #279 the formation also **throws
  things**, a crate or a spanner, tumbling and falling as they come; like
  spiky shots they're dodge-only, hatched pen with an orange strap or tip.

**The waves** (any order the build finds fun; "whatever's fun", Danilo):

1. **Drone sweep.** Drones (the cleaning drones' bigger siblings) cross in a
   zig-zag line, like the drone round on the deck.
2. **Formation saucers.** A tidy crewed grid that breaks off one ship at a
   time to dive at you, slow and readable.
3. **Searchlight saucers.** They sweep the field with OB4's pink camera cone
   and "?" meter. Stay in the cone until it fills and the saucer fires a
   **tractor beam** that pulls you up (a hit).
   As built (#241): three crewed saucers hover across the far end, each
   sweeping a cone in the deck cameras' pink. Like a camera, a cone that
   finds Danilo stops and stares while its "?" fills (about 1.5 s); out of
   it, the meter drains and the cone sweeps on. Full, the beam pulls him a
   couple of metres up the field and counts as a hit. Only one beam at a
   time, so two cones never land two hits at once. Knocked out, their pilots
   bubble off like the formation's. The deck's camera rules weren't reused:
   they see through rooms, light and doors, which the flight doesn't have.
4. **The fled crew drift by.** If Danilo faked the hull breach in OB4, the
   crew's escape pods drift through the field. Shots do nothing to them,
   and the mothership collects them. A callback, not a threat.

**The run: four stages** (#280). The waves above, and two big ships, are
laid out in four stages, each with its own set-piece at the end, harder fire
than the last, and a new weapon on offer:

| Stage | Name              | Waves (the last is the set-piece)                                                                            | Weapon on offer   | Fire pace (often × fast) |
| ----- | ----------------- | ------------------------------------------------------------------------------------------------------------ | ----------------- | ------------------------ |
| 1     | Leaving the ship  | the drone sweep; **the formation** (the fled crew's pods drift by here)                                      | mop sweep         | 1 × 1                    |
| 2     | The wreck field   | a longer, faster sweep (14 drones); the searchlights; **the carrier** (mid-boss)                             | searchlight lance | 1.15 × 1.05              |
| 3     | The relay station | its gun line (a 6 × 2 grid docked and still, throwing spiky walls with a gap, no dives); **the core**        | coffee drip       | 1.25 × 1.1               |
| 4     | The mothership    | its escorts: a sweep of 16, a wider and tougher formation, four searchlights; then **the mothership** (#243) | none: level-ups   | 1.4 × 1.2                |

- **The carrier** (stage 2's mid-boss): a long hatched hull across the far
  end, drifting side to side, with a dark hangar mouth facing Danilo. It
  fires a spiky broadside, a fan of soft shots out of the hangar and rivet
  bursts, and every couple of seconds **launches a drone** that dives in a
  straight line at where Danilo was (four out at most). A shot pops one; one
  that reaches him is a hit. It takes 80 hits; its armour plates come off
  and its rim lights go dark as it's worn down, so there's no health bar.
  Knocked out, its drones go with it and its pilot bubbles off.
- **The core** (stage 3's set-piece): a turning hatched sphere in a ring,
  a red eye facing Danilo, 100 hits. Uncrewed (no bubble). It fires spiky
  walls with a gap, the pink ring, the spiral and the seeker.
- **The mothership** (stage 4's set-piece, the run's last fight; #243, built
  2026-12-14 in #274's pen; details under "The mothership" below).
- **A results card between stages**: knock-outs, hits taken and weapons found
  (picked up, a level up included). Stats only: **no score** on it (the score
  stays at the top right, from #277's pop numbers). "Fly on: _next stage_"
  starts the next one.
- **A checkpoint at each stage's start**: downed, Try again starts the stage
  over, with the score and weapons Danilo had as it began. The mothership's
  fight is a checkpoint of its own (a wave marked `fight` in the plan):
  downed in it, Try again starts the fight over, not the escorts.
- **A weapon on offer each stage** (#278): every weapon drop in a stage is its
  weapon until Danilo has it (missed, it comes again), then level-ups of what
  he has, in turn.
- **Stages are data** (`plan.stages` in `flightPlan.ts`): each its waves (a
  wave can tune the plan's enemies for itself, `tune`), its pace and its
  weapon on offer. `stages.ts` reads the run from it; the big ships are
  `bosses` with their own rules in `boss.ts`. A new stage, or the
  mothership's wave, is new data there. The scripted pilot in the tests flies
  the whole run in about 3 minutes; it flew the old three waves in about 1,
  so at the old run's 3–4 minutes for a person, the new one comes to about
  9–10.
- **Dev:** `?oob=flight&stage=3` starts at stage 3's checkpoint, with the
  weapons the earlier stages offer.
- **Space as a place** (#275, decided 2026-12-12, built 2026-12-14): each
  stage is flown somewhere. Earth comes into view at the relay station and
  grows steadily from there (**Earth on the way**, #317, below). Each stage's look and hazard are plan data
  (`StagePlan.space`: its landmarks, its hazard), drawn far
  below the field the way the stars are, so the camera looks down past the
  fight into space:

  | Stage | Landmarks                                               | Hazard          |
  | ----- | ------------------------------------------------------- | --------------- |
  | 1     | the mothership's silhouette, shrinking away behind      | none (learning) |
  | 2     | scrap drifting past at three depths                     | wreck chunks    |
  | 3     | the alien relay station passing below, the Moon passing | none (gun line) |
  | 4     | the mothership's escorts, specks against a bigger Earth | a light nebula  |
  - **Wreck chunks** (stage 2): four chunks drift slowly down the field
    (1.2 m/s, about half a minute round), wandering a little side to side,
    each coming on at its own time. They can't be destroyed, they **stop
    shots both ways** (Danilo's and the enemies', so a chunk is also cover),
    and touching one is a hit (one per hit's grace, like any other). Drawn
    cross-hatched with a ring of orange hazard paint: colour is kept for what
    can hurt, and the backdrop's scrap is darker so it never reads as one. A
    test checks there's always a lane at least 4 m wide in Danilo's band, and
    none reaches the band in a stage's first seconds.
  - **A light nebula** (stage 4): Danilo sees clearly 12 m up the field; past
    that a pen haze of loose strokes dims the far end (by at most 45%, never
    hiding anything), and the searchlights' cones see only 0.65 times as far,
    so low in the band their cones can't reach him: the nebula is cover too.
  - Gravity wells and minefields were cut. No hazard fights a set-piece: the
    mothership parts the nebula as it comes (a `fight` wave has no hazard).
  - **Motion**: landmarks pass on the stage's own clock (`Flight.stageT`),
    slower the deeper they are; under reduced motion everything in the
    backdrop passes at 0.3 times the speed, and nothing flashes. The chunks'
    rules don't change.
  - Code: the rules in `core/realWorld/flight/space.ts` (`stepHazard`, one
    call in `stepFlight`; the nebula's shorter cones in `waveIn`), the view
    in `flight/flightSpace.ts` and `flight/spaceMeshes.ts` (every number in
    `SPACE_STYLE`). Storybook: **Real World/Flight/Space** draws each stage's
    backdrop in the flight's own camera and pen (and the end's reveal);
    Real World/Flight's flat plan has the chunks stopping shots and the
    nebula's short cones.

**Power-ups** drop from knocked-out ships:

- **Coffee**: rapid fire for a few seconds (the break room's machine).
- **Drone buddy**: the second drone from the freight lift tags along for a
  while, sweeping up enemy shots beside you.
- **Wide stun**: the beam spreads into three for a while.
- **Hull patch**: repairs one hit.

As built (#242): a popped drone, a knocked-out saucer or searchlight
sometimes drops one where it went (a seeded random, so a run goes the same
every time), at most one every few seconds; which kind is dealt from a
shuffled bag of all four, so a run sees each. It drifts straight down and is
picked up by touching it, inside a halo as wide as it really is. Each reads
apart by shape: a mug, the freight lift's second drone, three shots abreast on a bar,
a riveted hull plate with a plus. Coffee makes the blaster fire about two-thirds faster for
six seconds; the wide stun fires three shots abreast for seven; the buddy
circles Danilo for ten, sweeping up soft and spiky shots alike; the hull
patch mends one hit over about a second through OB4's meter, so the blue
fuzz fades. What's on shows as chips down the top-left, each with a bar of
the time it has left. Nothing flashes; under reduced motion the drops stop
turning and bobbing. Drops carry over from wave to wave; a new stage and Try
again start without any.

**The mothership.** It comes to take Danilo back, not to kill him. It opens a
pod-shaped hangar and sweeps **tractor beams** across the field. You shoot
out its beam emitters, never the hull, while it launches small waves and
scoops up the bubbles. When every emitter is dark it gives up and turns
away. Earth, there ahead since the relay station, comes on to fill the view,
and Danilo **dives home** through the clouds to warm white (#317), where the
homecoming (Act 6) begins.

As built (#243, 2026-12-14; rules in `core/realWorld/flight/mothership.ts`,
numbers in `plan.mothership`, drawn by `flight/flightMothership.ts` and
`flight/mothershipMeshes.ts`):

- **It comes on after the escorts** as stage 4's last wave, a fight of its
  own: the camera swings round to side-on as it flies in (4 s), and the
  nebula parts. Downed, Try again starts the fight over.
- **The look** (#274's pen): a wide hatched saucer, a dome with spines and a
  glass gallery where three of the insect crew look out, a wing either side;
  the pod-shaped hangar's dark mouth under the dome with a cream rim. Four
  **beam emitters** hang under the hull, glowing the tractor pink (the
  searchlights' and the deck cameras'), with a soft halo: the brightest
  thing on it, so what to shoot reads at a glance. Colour only where it can
  hurt: the emitters and their beams.
- **Emitters, not hull.** Each emitter takes 30 hits; a ring of eight beads
  round it goes dark a few at a time as it's worn (no health bar), and it
  flashes white as it's struck. Shot out, it goes dark (1500 points, a
  hit-stop, a crash) and its beam with it. A shot on the hull (the dome, the
  wings, the hangar) is spent there and does nothing: a little cream tick
  and a dull click say so.
- **Its beams** go round a cycle, **every other emitter's at a time** (the
  outer-left and inner-right pair, then the other pair, taking turns time
  round by time round; with only one pair's emitters lit, those beam every
  time): for 1.4 s they **show where they'll come** (a thin pink line
  straight down from each, a rising hum, no harm), then they're **on** for
  6 s, sweeping together either side and back (0.3 rad, the other way first
  every other time round), wide lanes between them with a resting emitter
  over each, so Danilo can ride a lane and shoot the emitter above it; then
  **off** for 6 s. A beam that touches Danilo is a hit, and pulls him 2.5 m
  up the field over a second. A beam is drawn exactly as wide as what hits.
  A test checks there's always a lane at least `fire.lane` wide at every row
  of his band at every moment, and that the beams cross his band slower than
  he flies, so a lane can be kept.
- **Between beams**, a **small wave**: three small crewed saucers out of the
  hangar, half a second apart, each diving at where Danilo was (spread
  2.5 m across). A shot pops one and its pilot bubbles off; one that reaches
  him is a hit.
- **The hangar scoops** in (over about a second) the bubbles that drift
  within 10 m of it, and the fled crew's pods, which drift across during the
  fight if they fled in OB4: it wants them all back. A callback, never a threat.
- **Every emitter dark**, it gives up: its small wave pops, it comes about
  and climbs off up the field over 3 s, the crew slumped in the gallery; then
  the run's ending, the dive home (below).
- **Fair and readable**: no bullet patterns of its own (the beams and the
  small waves are the fight), nothing flashes, the halos don't breathe under
  reduced motion.
- **Dev**: `?mode=interactive&oob=flight&stage=4` starts at stage 4;
  `__flightDebug.skipTo('mothership')` skips the escorts, and `state().mothership`
  reads the fight (emitters, beams' cycle, the small wave, pods scooped).
  Storybook: Real World/Flight's flat plan, side-on, with the beams drawn
  (showing, on, and between beams with a small wave out and pods scooped).
  The scripted pilot in the tests fights it out in about a minute.

**Earth on the way** (#317, built 2026-12-14; rules in
`core/realWorld/flight/home.ts`, numbers in `plan.earth`, drawn by
`flight/flightEarth.ts`). Earth is the destination of the whole flight, not
something that turns up at the end:

- **It comes into view at the relay station** (stage 3), a speck beside the
  Moon, and from then on it's always there. Before it, it isn't drawn.
- **It grows slowly and steadily with how far home Danilo is**
  (`Flight.homeward`, in waves): that runs at about a wave every 30 s while
  he flies, never past the end of the wave he's on, three times as fast
  while it's behind it (after a quick wave). It **never goes back**: results
  cards hold it, and Try again and a checkpoint keep it where it got. Its
  size is a function of that alone, from nothing as stage 3 starts to full
  size (about 6° across) as the last wave ends, so there are no jumps
  between stages, cards or restarts. A test flies the whole run, Try agains
  and all, and checks it only ever grows, a little a frame.
- **It's the farthest layer**: drawn 180 m off along a fixed direction from
  the camera, past every landmark, so the stars stream past fast, the nebula
  drifts slowly, and Earth barely slides (a few percent of the screen over
  the whole way). It draws over the nebula's haze (stage 4), so the haze never
  dims the destination; nearer ships still pass in front of it.
- **Always ahead**, in each camera's direction of travel: tilted top-down
  (stages 1–4), up-screen and a little right, behind the far end of the
  field; side-on for the mothership (#243), right of the field (up the field
  runs left to right) and above it, behind the mothership. One world
  direction can't be ahead for both cameras (they're 90° apart), so as the
  camera swings round Earth eases across with it, from one place to the other.
- **Comfort**: it grows slowly enough to keep under reduced motion.

**The dive home** (#317, built 2026-12-14; rules in
`core/realWorld/flight/ending.ts`, numbers in `plan.ending`, drawn by
`flight/flightEarth.ts` and `flight/flightDive.ts`). OB5's end is now OB6's
opening; the "To be continued." card is gone:

- **Once the mothership has climbed away** the flight is `cleared` and the
  ending plays itself on its own clock (`Flight.homeT`), about 11.5 s: the
  controls let go (nothing fires, the ship holds still), the weapon chips and
  the heat bar fade out (the score stays), and the camera stays side-on. The
  stage's landmarks and the nebula are gone: nothing between Danilo and home.
- **Earth comes on** (from 0.5 s to 6.5 s, eased): it swings to the middle
  of the view and grows to fill it, the only time it grows fast.
- **The dive** (5.5 s to 10 s): the atmosphere's pale glow comes in from the
  edges and banks of soft cloud rush out from the middle past Danilo. Earth's
  pen hatching fades out as it starts: its fills lighten to solid cream and
  then the outline goes, so the dive reads soft and dreamy.
- **Warm white** (8.5 s to 11 s): it fades to warm white (`#fbf3e4`). The
  ship is never shown landing.
- **Then the story stop, `earthInView`**, at 11.5 s, holding on warm white
  with no card, and the homecoming (Act 6, #318) takes over from the white.
- **Comfort**: under reduced motion nothing rushes. Earth comes on only to
  about a third of the view, the clouds crossfade in, still, then the white.
  Nothing flashes. `Esc` pauses the ending like any other moment of the
  flight, and the clock holds while paused.
- **Dev**: `__flightDebug.skipToEnd()` stages the mothership turned away
  with the whole way home flown, so the next frame begins the ending;
  `state().ending` reads it (seconds in, how far Earth has come on, the
  dive, the white, the story stop) and `state().earth` Earth on the way
  (how far home, its size). Storybook: Real World/Flight/Space draws Earth
  in each stage, and **The end** with Earth filling the view.

**Getting hit.** OB4's rules: about 3 hits, shown as the blue fuzz at the
screen edges, refilling while unhit. Downed means the tractor beam takes
you, then "Try again" from the start of the current stage, its checkpoint (#280),
or in the mothership's fight, from the fight's start (#243).
As built (#279): after a hit, a second of grace (nothing else lands), and
never more than one hit a frame, so a burst can't take all three at once.

**Bullet patterns** (#279). Every enemy fires named patterns, written as data
(`fire.patterns` in `flightPlan.ts`: each a wind-up time and a list of
emitters, each an arc, a ring or a line of shots, aimed or straight down,
with rounds, spin, a gap, homing). Who fires what:

| Shooter           | Patterns                                                                                                                      |
| ----------------- | ----------------------------------------------------------------------------------------------------------------------------- |
| Drone sweep       | rivet burst (3 spiky, aimed, in quick succession), sprinkler (a fan of 4 spiky)                                               |
| Formation grid    | pink fan (3 soft, aimed), junk toss (a crate or a spanner), soft wall (a row of 9 soft with a gap)                            |
| The saucer diving | dive spray (3 spiky, aimed, once per dive)                                                                                    |
| Searchlights      | spiral (soft, sweeping an arc), pink ring (12 soft all round), seeker (one soft shot that homes in for a few seconds, gently) |
| Relay gun line    | spike wall (a row of 9 spiky with a gap), rivet burst, pink fan                                                               |
| The carrier       | broadside (a fan of 7 spiky, straight down), hangar fan (3 rounds of 5 soft, aimed), rivet burst                              |
| The core          | spike wall, pink ring, spiral, seeker                                                                                         |

- **Every volley is wound up first.** Round the shooter a pen ring closes in
  while eight marks fill clockwise: pink dots for soft fire, orange points for
  hard. A wall also shows its row where it'll come from, the gap left open.
  A quiet rising breath plays with it. Under reduced motion the ring doesn't
  close; the marks filling still count it down, and nothing flashes. What's
  shown comes from the same timetable as the shots, so it can't lie.
- **There's always a way through.** A gap-checker in the tests fires every
  pattern, from where its shooters fire it, at every difficulty, at a ship
  parked across the field, and checks that a lane at least `fire.lane` wide is
  left open along Danilo's row.
- **Seeded.** Who fires when, which pattern, a wall's gap and a toss's throw
  are a seeded random (`fire.seed`), so a run plays the same every time.
- **Difficulty** rises stage by stage (each stage's `pace`: more often,
  faster; #280). **The gentler fire** is an accessibility option: once
  downed, the card offers "Try again, gentler fire" beside Try again; it fires
  less often and slower (`fire.gentle`) from then on.
- **One projectile system** (`core/realWorld/flight/projectiles.ts`) flies
  everything: Danilo's shots and the enemies', each kind with its own rule
  (`projectiles`: radius, whether the blaster stuns it, gravity, a cap).
  #278's weapons add kinds to it. Storybook: Real World/Flight/Bullet
  patterns draws every pattern's paths and open lanes.

**Camera.** Fixed during play, and it moves only between phases
(NieR-inspired): **tilted top-down** (about 60° down, a little behind the
ship) for the waves, **side-on** for the mothership, staying side-on for the
dive home (#317, above; #244's pull back went with the card). Under reduced motion it cuts instead of swinging. It works in
portrait and landscape. As built (#243): as the mothership flies in, the
camera swings round over 2.5 s to the field's side, about 35° down, so up the
field runs left to right (Danilo on the left, the mothership on the right);
the keys and a drag follow the view (up and down the screen steer across
the field), and a hit's jolt rolls about the view either way.

**Controls and comfort.** Desktop: WASD or the arrow keys to move. Touch: drag
anywhere to steer (relative, so the thumb never covers the ship). Reduced
motion: no shake, no flashes, camera cuts, a slower starfield. `Esc` pauses,
as in Act 4. Comfort pass (#244): `Esc` pauses and **Click to keep going**
resumes cleanly in every phase that moves (flying, the camera's swing and the
mothership's fight, the ending); behind a card (downed, a results card, the
story stop) nothing moves, so there's nothing to pause. `pnpm rw:flight`
checks it flying, side-on in the fight and in the ending, normally and under
reduced motion (the game clock holds while paused, runs again after).

**Hold to fire on desktop; touch auto-fires** (decided 2026-12-12, #276,
settling #244; Danilo confirms it at the playtest of the whole flight). The auto-fire tracer felt too easy on desktop, so there the
blaster fires only while **Space** or the **left mouse button** is held. The
cost is **heat, not ammo**: each shot fills a heat bar, which cools while you
don't fire; full, the blaster locks out for a moment. Coffee's rapid fire runs
hotter. Touch keeps auto-fire and never heats, since a thumb is busy
steering. As built: about 13 shots (5 s held) overheat it from cold, coffee's
in about 10; it cools from full in under 2 s, and the lockout is 1.2 s. The
bar sits along the bottom, yellow to orange to red, and reads "Overheated"
while locked out, so it works without colour or motion; a hiss and a click
say the same. The input follows the last thing used (a touch turns auto-fire
on, the fire button off), and Space never presses a focused header button
while flying (#251). Rebinding and a gamepad are out of scope.

**Knock-outs feel great** (#277). In layers, each a named constant so a new
visual direction (#274) restyles them in one place (`flightImpacts.ts`,
`flightHud.ts`, `flightBubbles.ts`, `flightMeshes.ts`): each hit flashes the
enemy white and chips its armour (a few pieces fly off; a saucer's dark top
plates and rim lights go hit by hit); a knock-out holds the action still for a
few frames (a hit-stop: 35 ms a drone, 60 a saucer, 90 a searchlight, 250–300 a big ship), bursts
into chunky inked debris with a shock ring and a white spark, shakes the view
a little, plays a layered sound (a thump, a crunch, the sputter, the bubble's
bloop) and pops its points where it went, toward a score at the top right
(100, 250, 500; 3000 the carrier, 4000 the core; 1500 each of the mothership's emitters). The core says what happened, as events (`debris`, `hitStop`,
`scored`); the renderer only draws them. Under reduced motion: no flash, spark
or shake, and the hit-stop is at most 30 ms. Try again goes back to the score
at the checkpoint (the stage's start, #280). **Bubbles read as pilots, not ships:** half a saucer's
size, thin glass with a bright rim and a glint, the pilot big inside,
flailing and tumbling slowly, a "!" as it pops out; each floats up and away on
its own lazy, wandering path, never in step with another. Still unshootable.

**The stun count doesn't change OB5.** Everyone flies the same shooter. The
only trace of OB4 is the fled crew's pods drifting by. **Later, its own
secret milestone:** players who stunned nobody in OB4 get a different way
home, a dodge-the-ships run with no shooting (inspired by the genre, never a
copy).

**The afterlife (#141) is OB6's.** OB5 is a straight flight home with no
afterlife hints; the dive home's warm white is where OB6's dream begins
(settled 2026-12-14 in #141).

**How it runs** (Architect, 2026-12-10; ADR-0007). Act 5 is a second stage of
`RealWorldTakeover`, not a new app mode or a Phaser scene. Sitting in the
pilot seat disposes the ship and boots the flight (`bootFlightHome`, in
a new `flight/` folder in `src/game/realWorld/`, its own lazy import, prefetched as Danilo sits).
It reuses the toon materials, ink pass, audio and alien meshes. Its rules are
pure TypeScript in a new `flight/` folder in `src/game/core/realWorld/`, headless-testable like
`streetFightLogic.ts`. What carries over from the ship (stuns, the crew fled
by pod, the log's record) is passed in at the swap and kept in the takeover,
not the store.

### Act 6 — Homecoming (True Ending)

Decided with Danilo in #141 (2026-12-14), built in #318. **The homecoming is
the afterlife, shown as a dream**, and never stated: nothing on screen says
"dream", "afterlife" or whose it is. It reads through soft edges, warm light
and time not quite moving. A personal scene: Cicka, the cat, is gone; the
wife is not. It stays warm and tender, never morbid.

- **Entry.** The flight's `earthInView` story stop fades the view to warm
  white, and the porch shows through it. The ship is never seen landing.
  (ADR-0007's homecoming amendment: not a takeover stage, its own lazy chunk.)
- **The porch at dusk**, in a new cozy **watercolour**: a deliberate break
  back to warmth from the flight's pen on black, still in the sketchbook
  family (sepia ink lines that wobble a little, paper grain, soft washes with
  a darker rim where the paint pooled). The house and its lit window and
  porch lamp on the left, the dusk past the railing (a low sun, two washes of
  hills, a few fireflies), a mug steaming on the boards. Danilo on the bench
  with the guitar, his wife beside him (long black hair), and **Cicka**, the
  pale cat from Ridge. **No names appear**, except Cicka's in the dedication.
  The view sways very slightly (none under reduced motion). The two sit in
  the middle of the picture so a phone's portrait crop keeps them.
- **The line.** As the white lifts (3 s), _"Welcome back... we missed you."_
  appears in handwriting, with no voice, and holds about 7 s. She turns from
  the dusk to him, and Cicka pads over the boards in stepped strides and
  settles at their feet.
- **The song** (`core/homecoming/song.ts`): an original fingerpicked tune in
  G major, 80 bpm, about 70 s, on the hobby room's guitar voice. Two bars of
  intro (G, Cmaj7), an eight-bar verse (G Em C D G Em C–D G), an eight-bar
  lift (C D Bm Em C D G G), a four-bar ending (G C G–D), and one slow strum of
  G left to ring. The bass alternates on one and three, the G and B strings
  pick between, the melody sits on the high E string. It's scheduled on the
  audio clock a little ahead at a time. His strumming hand keeps the beat.
- **Strumming along** is optional and never wrong: Space, F, J or the arrow
  keys, or a tap anywhere on a phone, rings the chord playing at that moment
  (G outside the song), down and up in turn, and a few pencil ticks lift off
  the strings so it's seen as well as heard. Nothing is scored. A hint shows
  for the song's first 8 s.
- **The end.** The song ends and the light dims (4 s). _"Thank you for
  playing."_ alone (5 s), then the **handwritten credits** roll up (22 s;
  nameless lines, in the i18n messages for Danilo to rewrite), and the
  dedication fades in and holds (7 s):
  - _For Cicka, who will always be on the porch._
  - _And for you, the reason I always come home._
- **Afterwards** the true-ending flag is saved on the device
  (`localStorage`, `homecoming/trueEnding.ts`) exactly when the credits
  finish or are skipped, and the player is back at the static portfolio.
  The console's `> hello?` hook reads it (below).
- **The `hello?` hook** (#319), the cliffhanger into "hello world" (#316).
  With the flag set, the next time the player opens the basement console
  (DaniloOS), someone else types `> hello?` at the prompt first, slowly,
  letter by letter, and the player's input waits until they're done. One
  hidden reply answers it, never listed in `help`: `hello`, `hi`, `hey`,
  `who are you`, `who's there`, `is anyone there` and the like. The answer
  types back a few short lines that make clear someone has been watching,
  kind and curious, never menacing, then the console goes quiet and works as
  normal. Anything else typed meanwhile runs as usual, and `hello?` waits.
  Once answered, a marker beside the flag (`out-of-bounds:hello-greeted`)
  keeps it from asking again; until then each open asks again. Nothing about
  aliens, the language or who they are: that belongs to #316. The decision
  lives in Game Console Core (`core/console/helloHook.ts`), the words in the
  i18n messages (`miniGames.coding.hello`), the storage in
  `homecoming/trueEnding.ts`. Reduced motion shows the lines at once.
- **Skip and `Esc`** work throughout: the first jumps to "Thank you for
  playing." (the song stops, the light is down), the second past the credits
  and home. So nobody leaves without the thanks, and the flag is set only
  then. **Reduced motion**: no sway, and the credits fade in one line at a
  time instead of rolling.
- **All its words** are in the i18n messages (`homecoming`, in `src/shared/i18n/messages/en/homecoming.ts`).
- **Dev**: `?oob=home` wakes straight onto the porch;
  `window.__homecomingDebug` reads and jumps its clock; `pnpm rw:home`
  (with `--reduced`) is its smoke check, from `earthInView` to the portfolio.

## Inspiration Boundaries

These are moods and mechanics. Don't recreate their content.

| Reference                                                             | What we take                                                                                      | What we don't                                             |
| --------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------- | --------------------------------------------------------- |
| Out-of-bounds / "edge of the map" secrets in games like _Prey_        | The unease of walking where you shouldn't be                                                      | Anything specific to that game                            |
| Desktop-destruction toys                                              | The joy of hitting the screen and seeing damage pile up                                           | Their tools, UI or art                                    |
| _Sable_, _Rollerdrome_                                                | Ink linework over flat colour for the real world                                                  | Their characters, palettes, compositions or UI            |
| _The Matrix_-style "wake up unplugged"                                | The reveal that the portfolio was a simulation                                                    | Iconography, pods-as-shot, green code rain, characters    |
| First-person shooters (_Half-Life_-style immersion)                   | Being inside the world, the gun in your hands                                                     | Their enemies, weapons, levels, look or story             |
| _Thief_-style stealth                                                 | Hiding in shadow, crawling through vents (Act 4 escape)                                           | Its world, characters, levels, look or story              |
| _Deus Ex_, _Vampire: The Masquerade – Bloodlines_                     | Rooms laid out like real places that tell a story; a vent as the other way through (Act 4 escape) | Their worlds, characters, factions, levels, look or story |
| _Doom_-style action                                                   | Fast, loud fighting once armed (Act 4 fight)                                                      | Its demons, gore, weapons, levels or look                 |
| Invaders-style arcade shooters (_Space Invaders_, _Chicken Invaders_) | Waves coming down, power-ups, a boss                                                              | Their enemies (no chickens), waves, theme or art          |
| _NieR: Automata_ flight and hacking minigames                         | The camera changing angle between phases; shots you can shoot down vs. shots you can only dodge   | Its look, ships, music, UI, characters or story           |

## Technical Questions to Settle Early

- **3D in a Phaser 2D app.** Working default (#140): a **lazy-loaded
  Three.js chunk** for Acts 4–5, fetched only once the page falls into black
  so the portfolio's first load is unaffected. A Phaser/canvas raycaster fits
  wireframe corridors but not free-look first person with low-poly enemies,
  outlines and a cockpit. It's a new dependency: confirmed or rejected by the
  Architect review plus the #144/#145 prototype.
- **Progress saving.** Save each act as it's reached so a return visit picks up
  where you left off. Use the existing session/item store, not ad-hoc
  `localStorage`.
- **Mobile.** Each act needs a touch control scheme (tap-to-smack in Act 3;
  twin-stick first person in Act 4 and drag-to-steer in Act 5, see above).
- **Bundle size.** Load each act lazily. The portfolio's first load must stay
  light.
- **Accessibility.** No strobe flashes, screen shake toned down under reduced
  motion, a skip option for the cinematic.

## Decisions

- **Ridge is the old life; the true ending is the afterlife.** Ridge, seen
  through the street CRT, is a _memory of an old life_. The true ending is an
  afterlife or heaven where everyone shares one great moment together. That
  makes it a reunion that answers the Cicka Threshold Farewell, not a
  contradiction of it. Ridge canon stays as it is.
- **Nobody in the ending is named.** It's a cinematic moment with no name
  cards. The wife is an unnamed girl with long black hair, and Cicka is shown,
  not introduced.
- **Anyone can reach the true ending for now.** Walking left out of the Hobbies
  room is the only requirement. No street secrets or Ridge clear needed.
- **Later: unlock through the computer.** The walk-out can be gated behind a
  cheat typed on the basement computer (working idea: `getmeout`) that
  "writes an intentional bug" into the room. It belongs to a later group of
  **subconscious lore secrets** reached through the computer. Not part of the
  first build.
- **The artifact is the Debugging Tools kit.** It holds one tool, the hammer
  (#139), and sits in a hidden Backpack slot outside the `n/6` tally. It lies
  on the floor at the end of the void.
- **Picking it up is the point of no return.** A warning asks first. After
  confirming, the simulation is broken and the escape is the game's state;
  the static-mode switch is gone from then on (2026-11-28, pillar 4).
- **Acts 2–3 are one sequence** (2026-11-25): alert, basement, ladder, evil
  chick, pigeons, screen destroyer, then the 3D ship. This replaced the
  earlier "ink bugs crawl over the page" idea.
- **Six acts, four milestones left** (#140, 2026-11-26). Unplugged, Sneak and
  Armed merged into **The Ship**; the arcade shooter stays (invaders-style,
  in 3D); Homecoming is its own small milestone.
- **Real life is 3D.** The hammer was virtual and stays in the simulation;
  the real world is first-person low-poly toon 3D, insect-like aliens
  (scary, not too scary), a stun blaster, no gore.
- **No way out after the black.** From the **Wake up** prompt on, the game
  takes the full viewport with no exit UI; `Esc` pauses, reload resets.
- **Flight Home is a shooter for everyone** (2026-12-10). Drones pop, crewed
  saucers knock out into escape bubbles, the mothership wants Danilo back.
  The stun count doesn't change OB5; the no-stun dodge run is a later secret.
  The afterlife framing (#141) waits for OB6.
- **Build it in chunks.** Planning and work items live in GitHub. Open
  decisions go on a wayfinder map, build slices become issues, one milestone
  at a time.

## Open Questions

1. ~~**The Debugging Tools kit.**~~ Settled (#139): just the hammer.
2. ~~**Scope ceiling.**~~ Settled (#140): six acts, see the Milestone Plan.
3. **Street left side.** A hint only, a second entrance, or a shortcut back?
4. **The afterlife and the alien ship.** How do the ship and the "back to
   Earth" landing read once the ending is heaven? Is the ship the passage
   between life and afterlife?

## Milestone Plan

Each milestone ships on its own and ends on a cliffhanger. Turn each one into
GitHub issues (vertical slices) when it's ready to build.

| #       | Milestone         | Ships                                                                                                                                                                                                            | Cliffhanger                 |
| ------- | ----------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | --------------------------- |
| **OB0** | Paper pass        | Answer the open questions above. Throwaway prototype: low-poly toon first-person look + Three.js fit (#144, #145; the screen-destroyer feel was settled by the #164 build, #143).                                | —                           |
| **OB1** | Walk Off the Page | Hobbies left void (Act 1), right-edge bug fixed, Debugging Tools pickup + hidden Backpack slot, point of no return                                                                                               | Alert; the way back is shut |
| **OB2** | Breakout          | Through the ransacked Basement up its ladder to the street, evil chick + pigeons with the hammer, screen cracks, layered screen destroyer (Act 3)                                                                | Falling into black          |
| **OB3** | Unplugged         | "Wake up" + fullscreen, pod wake-up, the 3D foundation (lazy Three.js chunk, renderer, controls, pause), no-weapon lab escape through vents and shadows (Act 4, steps 1–2)                                       | The blaster, out of reach   |
| **OB4** | Armed             | Stun blaster, first-person fight through the ship to the control room (Act 4, steps 3–4). **Built** (#184–#189).                                                                                                 | Sitting in the pilot seat   |
| **OB5** | Flight Home       | Invaders-style shooter in low-poly 3D, waves, power-ups, mothership boss (Act 5). Decided 2026-12-10; a second stage of the real-world takeover. **Built** (#239–#244, #317): four stages, mothership, the dive. | Warm white, then OB6        |
| **OB6** | Homecoming        | Ending scene, credits, true-ending flag (Act 6)                                                                                                                                                                  | — the end                   |
| —       | Street hint       | Negative-x space left of the `START` sign, first hint                                                                                                                                                            | "The edges aren't finished" |

The street hint is independent and can ship any time after OB1. Everything else is in order.

**Later, not scheduled:** the no-stun dodge run home (Act 5); the computer cheat (`getmeout`) that gates the walk
out, plus the wider subconscious lore secrets on the basement computer.

**Later, with real sound:** footsteps the aliens can hear, by how you move.
Crouched is quiet (and slower), walking makes a little noise, running a lot.
Each step would be a small `Noise`, the same thing a thrown can makes, so
the hearing rules are already there. It needs a crouch and a run (a touch
button for each), and the footsteps themselves: until you can hear your own
steps, being heard by them would feel unfair.
