# Player Manual

Current shipped behavior for interactive mode. Concept and future-design notes live in the other files in this directory.

## Starting Modes

- **Interactive mode:** the Phaser street with React overlays and Phaser interior scenes.
- **Static mode:** the non-game portfolio view.
- The mode switch in the top-right corner swaps between the two.

## Core Controls

### Desktop

- **Move:** `A` / `D` or left / right arrows. Danilo keeps facing the way he last walked when you let go.
- **Sprint:** hold `Shift`.
- **Jump:** up arrow.
- **Interact:** `E` when a prompt appears.
- **Exit interior scene:** `H` or `Esc` in Hobbies and Basement.
- **Close React overlay:** click the close button or use the overlay close affordance.

### Mobile / Touch

- **Move:** drag left or right anywhere on the game area. A small drag indicator appears under your finger while moving.
- **Interact:** tap the game area.
- **Jump:** desktop only (up arrow). Not mapped on mobile touch.

## Overworld

- Walk along the hand-drawn street and interact with buildings to open React portfolio overlays.
- The building you can enter lifts and wobbles slightly, and its label grows.
- A `START` signpost sits beside the spawn. Reading it gives a hint for the next step of the secret chain (glasses → hobby spare parts or litter pile → Circuit → CRT) plus a `Secrets found: n/6` tally (glasses, litter pile, Circuit, and three spare parts). A bobbing `!` marks the sign when it has a hint you haven't read yet.
- The street "grows up" as secrets are found. With glasses it is the plain kid-drawing street; after three secrets an ink pass adds cast-shadow hatching, daisies, and picket fences; with the Circuit, street lamps with light pools and twinkling stars appear. A short toast announces each upgrade.
- Once you have found anything, a `Backpack` button appears in the header next to `Dev` while you are on the street (`I` on a keyboard). It opens the Backpack: the six street secrets as paper cutouts, found or `?`, with a found tally. Glasses have a wear switch there, and hobby parts show `Soldered in` once the Circuit exists. It is hidden in other scenes and while a scene panel is open.
- A billboard near the end of the street reads "This space for rent" until you sign and pin a drawing in the Hobbies art station; the pinned doodle then hangs on the billboard.
- Doodle birds on the telephone wire scatter when you get close (sooner while sprinting) and return once you've walked away. Landing and sprinting kick up small ink puffs.
- Decorative motion (bird flight, puffs, wobble, CRT animation) is reduced or frozen under `prefers-reduced-motion`.
- Opening a React overlay pauses Phaser movement and input.
- Closing an overlay returns to the street, unless the overlay was opened from an interior parent scene.
- The basement entrance is an open hatch with a ladder. The lid rattles and `?` glyphs float up when you walk near it; after collecting the glasses, code glyphs rise instead. Entering plays a short drop-in animation.
- A chick paces on the sidewalk just past Experiences. With glasses off, interact to start Chick Magnet. Clearing the 2:30 run grants and equips the glasses. The field is a meadow bigger than the screen, with a picnic blanket in the middle and a hedge around it, and the camera follows you. Only two chicks show up at first; more walk in from off-screen as the run goes on. Each kind of bird looks different, and its drawn body is exactly what can peck you; the ring at your feet is your own hitbox. A bird that pecks you bounces off and backs away for a moment. A mirror appears at 0:22, 1:02, and 1:44: stand by it for a pep talk and a free twist. Your ex shows up at 1:26 as a tough boss that charges along a red lane and always drops a gift. Gifts pull in every scrap, make the flock scatter, heal you, or refill your dad joke. The last 20 seconds are a last-call rush. A Joke meter in the status strip fills over time and faster as you clear birds; when it reads Dad joke!, press Space or tap it to tell one, which damages and dazes the nearest birds around you. Let too many chicks swoon over you and Brad, someone's jealous boyfriend, turns up near the end (always by last call). He calls chicks over to shield him, dashes along three bent red lanes, throws protein shakers that leave a slowing pink puddle, and flexes harder once he is below half health. A dad joke only confuses him at first, but below half health it cracks him up and he fights the flock as your wingman for a while before leaving. Arrows on the screen edge point at off-screen mirrors, gifts, hearts, the bartender, the ex, and Brad. Scraps close to you fly in. The run starts by picking one weapon from two or three random offers. The first twist costs 8 scraps, and the next twists stay cheaper than a new weapon. A new weapon waits until after those early twists. A draft can also heal one peck, add room for another, or spin a little shell that catches the next one. At 1 HP a heart sometimes drops on the floor. Drafts are still at least 14 seconds apart, and nothing is a plain damage boost. Bad selfie photographs random nearby chicks and dazes whoever survives it. Bad breath is a lane of green bubbles in the direction you are facing. Bad smell is a grumpy green stink cloud that pops out of you and orbits close. Fake glasses folds the nearest chicks within reach. Each weapon shows on you: a phone, the bubbles, the stink cloud, or lenses. Twists change how that looks and feels: a wider or lingering or snaking breath, a farther or faster or twin or fatter cloud, a group photo or a longer pose or a rear camera, a prescription or a stare or a side eye. A chick hit by breath or stink flashes green. Nerds ignore glasses until the prescription twist, perfume chicks ignore the stink, and a situationship will not pose for a selfie. The special chicks occasionally say one line at a time. A fixer mends wounded birds. Hens take two hits, a rooster stops, shows a red lane, charges along it, and takes three, and a bartender raises a mug before throwing beer that soaks you and shuts your weapons off for a few seconds. During a run, `E`, `H`, and `Esc` do nothing so a stray press cannot end it; use the header Back button to leave. After a run, `E` or `H` returns to the street. With glasses on, the street chick runs away and will not talk. Take the glasses off (Backpack) and it comes back; a repeat clear does not grant a second pair. After a clear, Keep going (endless) resumes the same run with no time limit and the clock counting up: the flock keeps growing, newcomers get faster and tougher, a mirror returns every 40 seconds, your ex comes back stronger every 75 seconds, Brad comes back stronger every 90 seconds, and a 15-second rush hits once a minute. The run ends on the last peck, and the longest endless run on this device is shown as your best.
- A litter pile secret (crumpled paper, a tipped can, raccoon paw prints) sits on the sidewalk just past Abilities, and only while glasses are on. After discovery, interacting with it ("Tidy up?") slips Danilo into the dumpster and Scrub Rumble.
- A blank street CRT sits between the Projects and Abilities buildings. It is always drawn, with or without glasses. Without a Circuit it only shows a locked prompt and the occasional flicker of static; once you own the Circuit, a little stick figure waves from the screen. While owning the Circuit, interact with the CRT to insert it and enter Ridge (secret side story).

## Hobbies Room

- Enter the Hobbies Phaser scene from the Hobbies building.
- Walk to a hobby station and press `E` to open its React overlay.
- Current hobby stations: Art, Music, Fitness, and Dancing. A prize tag beside each station label stays dashed until its reward is claimed, then shows a tick.
- Music (guitar chords in any major key, including the sharp keys). The campfire sketch, G D Em C G, awards a copper string. The other sketches are for playing. Fitness (Muay Thai timing combo) and Dancing (rhythm rounds) award a battery cell and a clock crystal. Replays stay playable for fun.
- Art lets you sign and pin a drawing; it appears on the street billboard.
- Close a hobby overlay to return to the Hobbies room.
- Press `H` or `Esc`, or interact with the exit, to return to the street.
- Not every wall in the Hobbies room is as solid as it looks. If you end up somewhere undrawn, walk back right to return; `H` and `Esc` work from anywhere.
- Something waits at the far end of the undrawn page. Press `E` (or tap interact) and a **Point of no return** warning asks first: **Leave it** (`N`) changes nothing; **Pick it up** (`Y`) is a choice you can't take back. Keyboard: `←`/`→` move between the two, `Enter`, `Space` or `E` presses the highlighted one. `Esc` still leaves the room.
- Picking it up plays a short close-up, then an alarm: `OUT_OF_BOUNDS` is stamped across the view in alert red and the page edge shakes in pencil (reduced motion: cuts instead of zooms, no shake; nothing flashes, and it all reads with sound off). Behind you the page scribbles itself shut, so the way back right is blocked, and the page now runs on further left to a torn opening.
- From then on, for the rest of the visit to the site, you are escaping: leaving with `H`, `Esc` or the header puts you on the street in alarm (see below), and the Hobbies room stays taped shut. The header `Static mode` button is gone too: there's no switching back to the portfolio. Reloading the page resets it.
- What you picked up goes in the Backpack, under its own "Off the page" heading. It doesn't count toward the street secrets.
- Walk into the torn opening and the blank page gives way: you come through the right wall of the Developer Basement (reduced motion: a cut instead of the fade into ink).

## The street in alarm (Out of Bounds escape)

- Once you are escaping, the street is a manhunt at night: the same drawn street under a dark wash, a moon, searchlights sweeping the buildings and a helicopter circling with its spotlight (reduced motion: they hold still). Every door is crossed with red, ink-hatched tape.
- Nothing can be entered: no buildings, no hatch, no CRT, no litter pile, and `H`/`Esc` no longer go back to the Hobbies room. Trying gets "Taped shut."
- Coming up through the hatch, the chick that always ran away from you is waiting, evil now (red eyes, hackles up). It says its piece, then comes for you: a red `!` over its head, then it lunges and pecks (`PECK!`). Step back during the `!`, or **parry** it and it stands there dizzy.
- You have the hammer from the Debugging Tools, and two moves: **Swing** (`F`) hits everything right in front of you, the way you last walked; **Parry** (`R`) raises a short guard. On touch, tap the round **Swing** and **Parry** buttons in the corner of the game. The first swing flattens the chick (`BONK!`).
- Then the street comes for you, and never stops: raccoons pouring in from both sides, a few at a time, with pigeons overhead. Pigeons cross the sky left and right, in a low lane you can reach by jumping (up arrow) and swinging, and a high one out of the hammer's reach. As they pass they lob eggs and worse at the spot where you're standing: keep still and you get hit, step aside and it splats on the street. **Parry** an egg as it reaches you and it flies back and knocks out the pigeon that dropped it (`RETURN!` … `BOINK!`); that's the only way to bring down the high ones. Raccoons raise a claw with a red `!` over their heads and swipe: step back before it lands, or **parry** it (`PARRY!`) and the raccoon stands there dizzy, stars over its head, for you to hit.
- A hit pigeon tumbles with `THWACK!` and feathers; a raccoon spins off with `WHACK!`, and another is already coming. Getting hit knocks you back with `PECK!`, `SWIPE!` or `SPLAT!` and stuns you for half a second (no walking, no swinging), then there's a moment where nothing else can hit you. There is no game over. Smashing the horde never ends the fight.
- **Breaking out.** Swing at nothing in front of a building and you hit the building, and whatever one building takes, they all take: first every label on the street tilts on its bolts, then they all tumble off; then every building shudders, then they all crash down together and bits of the sky come loose. What's left standing is the poles and signs (the telegraph poles, the START sign, the billboard, the CRT): hit any one and they all wobble, hit again and they topple, and the rest of the street goes with them, until only blank paper is left.
- A moment later Danilo wonders: "Wait a second... what if..." From then on the hammer hits the screen: click or tap anywhere on the page (the cursor turns into a hammer), or **Swing** at nothing. Buttons (Swing, Parry) keep their own click and are never a smash. First the card around the game cracks from its corners (the Dev and Backpack buttons tilt), and after four hits it falls away, leaving the game on the page's paper, edge to edge. Then every hit cracks the whole browser window, from where it landed, until it shatters and falls away into black: **Unplugged**. "...signal lost." Its only button, **Wake up**, opens the real world.
- Cracks never block a click or `Esc`, and the window's cracks stay until the page is reloaded or you go back to the portfolio from the real world. Reduced motion: no camera shake, nothing slides, falls or shatters (the card is simply gone, the black a cut), and each crack appears whole instead of running out. Nothing flashes in any mode.

## The real world (Out of Bounds, Act 4)

- **Wake up** goes fullscreen and loads the real world: first person, in 3D. It takes over the whole page, with no exit while you play. `Esc` (or losing the mouse, or leaving the tab) pauses behind a "Click to keep going" card, and reloading the page starts over. Without WebGL, a card says so and offers **Back to the portfolio**.
- **Controls.** Desktop: `WASD` / arrows walk, the mouse looks (pointer lock), click or `E` acts. Touch: the left thumb is a walking stick, the right thumb looks, and a button in the corner (**Grab**, **Throw**, **Pry**, **Wake**, **Press**, **Hack**, **Use**, **Take**) acts. Whatever is under the crosshair and within reach shows a prompt.
- **The lab.** You wake slumped in a smashed pod and the view rises to eye level (no rise under reduced motion). The door is locked. A rubber ball, a crumpled page and a squishy brain can be picked up and thrown (click), or put down quietly (`E`; a long press on touch).
- **The vent.** Hold to pry the grate behind the crates. Walk into the vent to crawl (slower; both hands busy, so whatever you hold is put down at its mouth). The first grate in the duct floor is bolted and only shows a researcher passing below. The second pries off: crawl over it and you drop into the ship's storeroom, with no way back up.
- **The ship deck.** Hold on a sleeping cleaning drone to wake it: it rolls out and the service door opens for it, and stays open. Then sneak to the security post at the south end, down the lit corridor or the long way round through the break room and the laundry. In a pool of light the aliens see you far off; in the dark only a few steps ahead. It works both ways: an alien in a pool of light you see clearly, but one standing in the dark is drawn dark too, and you make it out only up close, first by its glinting eyes and a cold rim of light along its edge. You see a step further in the dark than they do. The pink cone on the floor shows how far each one would spot you. The eye at the bottom of the screen shows how visible you are: shut means you're in the dark, where they'd spot you only up close. Over an alien's head, a filling "?" turns yellow (staring), then orange (it comes to look), then a red "!". A thrown can or spanner clatters, and any alien in the ring comes over to look.
- **The freight lift (a secret).** In the lift lobby, off the main corridor on the right as you leave the storeroom, the freight lift's doors and a call panel that wants a crew tag (it won't take you up alone). Once the first drone is out, the second will wake too: hold on it, and it rolls to the drone pad in the lobby, the lift opens for its tag, and it rides up. Step in with it (stand clear of the doorway; the doors never shut on you) and you ride up together: a thunk, a hum, a jolt (a plain cut under reduced motion, no jolt). Upstairs is the **research floor**: a landing (a delivery cart, the rota and a ward list on the wall, one line flagged red), a corridor along the lab's south wall with a **viewing window** onto your smashed pod, and a **gowning room** (coats, a sink) before the lab's door: staff and drones only, so it opens for the drone, never for you. The drone goes in to sweep up your pod's glass, then rides back down and docks, and can be woken again. Three rooms open off the corridor (their sliding doors open as you walk up):
  - **The analysis room**, the biggest: a monitor wall with a screen per subject (the third is your broken drawn street, still glitching), three workstations facing it, the lead's desk against the west wall, filing cabinets. Lit only by its monitors. By the door, **the logger** and its printer, a printout spilling to the floor: aim at its screen (**Click or E to read the log**; on touch, the **Read** button) and you step up to it like a terminal. It prints this escape as the aliens record it: the blaster taken, how many shots you fired, each alien you stunned (or hit and left standing), each camera you shot dead, how many times the ship went to alarm, came down to a search, and stood down, and each alien you left alone ("not engaged"); if you stunned nobody, it says so. A Try again doesn't wipe it. Step back with `E`, the **BACK** button, or by walking off.
  - **The reference store**, dark: what came with each subject, tagged with their number. On the scanning bench by the door, a hammer and a sketchbook tagged 3. Deeper in, shelves with an aisle between them: a teddy bear beside a rifle, a wedding photo beside a war headline.
  - **The lead researcher's office**, its desk lamp left on: the desk in the far corner facing the door (a family photo, pages balled up round it), a chair for whoever's called in, a bookshelf, a plant, the hammer sketches pinned on the wall opposite, and a whiteboard by the books with a conclusion crossed out three times.

  Two **cameras** keep the corridor, high on its north wall, each watching one door under its night light: the west one the gowning room's door, the east one the office's. They work like the cameras downstairs (the pink cone, the "?" meter; full, the whole ship goes to **alarm**, and it's still on when you ride the lift down). The middle of the corridor is dark, so wait in it for a sweep to turn away, then go. There's no terminal up here to switch them off, but with the blaster you can shoot one: dead for good, and the logger lists it. Nobody downstairs hears a shot up here.

  The **call panel** on the landing calls the lift down any time; riding it down sets a checkpoint in the lobby (unless you already have a later one, like the armoury's). The lift works before and after you take the blaster.

- **The armoury.** The stun blaster charges on its pegs in a small armoury off the security post's north-east corner, behind a locked sliding door (its lamp red). Its camera is out of order, so the officer watches the door itself from its desk. Hold on the red **release button** on the desk and the door slides open, the lamp goes green and the armoury's light comes on. Two ways to get the officer off its desk:
  - **A can:** throw something to clatter where it will hear, and it walks over to look.
  - **Break time:** hold on the **PA panel** on the wall by the galley sink in the break room ("hijacking…" on its screen) and you step up to its screen (see **Screens** below); pick **1 Break time** (it reads OFF; called, ON, and it can't be called off). Over the PA, both aliens are called to the break room for about 35 seconds, then a chime sends them back to their rounds. The galley is lit, and the researcher sips its drink at the end of the mess table looking that way: pick your moment, then slip out through the laundry's sliding door as they come in and take the long way round to the empty security post.
  - An alien that comes back and sees the armoury standing open starts searching, and comes to look in at its door.
- **The blaster.** With the armoury open, walk in round the sealed crate and click or `E` (**Take** on touch) on the blaster on its pegs at the back: it's in your hand and a checkpoint is set, in the dark just inside the armoury's door. Taking it is quiet: nobody notices.
- **Firing.** Click to fire (on touch, the **Fire** button, wherever the corner button has nothing else to do; the view slows a little while the crosshair is over an alien a shot would hit, touch only). A hit anywhere on an alien counts, head to feet. It only stuns: a researcher goes down in one hit, an officer in two. Hit, an alien seizes up with a crackle, spins and flops over on its back, and stays down. There's no ammo, but four quick shots overheat it: the four pips on top of the gun light red as it heats and blink when it's overheated, and it won't fire until they've all gone dark again. A shot a second never overheats it. Your hands are on the blaster now, so you can't pick things up. Each shot kicks the view up a touch (not under reduced motion).
- **They shoot back.** With the blaster in hand, a full red "!" doesn't catch you: the alien stops, faces you and draws, its "!" big and blinking red for about 0.7 s, then fires a stun bolt (a red streak) about once a second for as long as it can still see you. That tell is the moment to get out of its sight (round a corner, into the dark, out of reach) or shoot first; lose it and it goes searching where it last saw you. Shoot an officer once (it takes two) and it turns on you the same way: it draws, then fires. Each hit turns the screen edges a little more blue and fuzzy, and jolts the view (no jolt under reduced motion, the edges only fade). The third hit downs you. A few seconds without a hit and the edges clear again. There are no bars or numbers, and the eye stays.
- **Shots are loud.** Every shot makes a big noise ring, bigger than a thrown can's: any alien in earshot comes to look where you fired from.
- **Alarm panels.** There are three: one in the security post, on the wall by the corridor door, one in the break room, past the drinks machine, and one at the muster station, by the escape pods at the cockpit end of the pod corridor (yellow-and-black, a red lamp on top). An alien that **sees you shoot** stops caring about you and runs for the nearest one, its "!" red. If it gets there and slaps it, the ship goes to **alarm**. To stop it, stun it on the way, or **hack the panel first**: hold click or `E` on it (**Hack** on touch) until its screen says "OFFLINE". A hacked panel stays dead; the alien presses it, nothing happens, and it goes searching where it saw you shoot instead.
- **The ship's alert.** One level for the whole ship, upstairs and down: **calm**, **search** or **alarm**.
  - **Alarm.** The PA calls it ("Intruder on board…"), the panels' lamps flash and their screens say "INTRUDER", and a red frame glows round the screen, pulsing slowly (held steady under reduced motion). The aliens walk their rounds quicker and see further (the cameras too), anyone dozing wakes, and the PA panel's screen shows break time locked ("ON ALERT"). The alarm holds for as long as anyone (an alien or a camera) can see you. Once nobody has seen you for about 45 seconds (a shot starts that over), it comes down to a search.
  - **Search.** The PA says "Intruder unaccounted for…" and the frame turns a steady, fainter amber. The aliens are still a little quicker and sharper than usual, dozers stay awake and break time stays locked. About a minute more without anyone seeing you and the PA says "Stand down.": calm again. It never drops straight from alarm to calm.
  - Raised again (a panel slapped, a camera catching you) it goes straight back to alarm. Switching the **Alarm system** off from a terminal calls it all off at once. Every sneaking route still works on alarm: it's just tighter.
- **Found bodies.** A stunned alien stays down until another one sees it. The finder's "!" goes orange: it walks over, kneels and shakes it awake (about 5 seconds), then both search round where it lay. A body never raises the alarm, and you can't drag one; keep them out of the light and out of the way of the rounds. The one kneeling still keeps an eye out.
- **The camera corridor.** A sliding door in the security post's far corner, by the lockers, leads on: a checkpoint as you step through, then a long corridor east to the bridge checkpoint's bulkhead door, the way lit in two pools. Over each pool a **camera** sweeps slowly from side to side, with the same pink cone and "?" as the aliens: far in the light, a few steps in the dark. A camera that makes you out stops sweeping and stares; if its "?" fills, it raises the **alarm** itself. Three ways through, or mix them:
  - **Sneak:** wait in the dark for a camera to swing away, slip past under it, and wait again in the dark between the two.
  - **Hack:** a **terminal** in the dark at the corridor's west end. Hold click or `E` on it (**Use** on touch) and you step up to its screen (see **Screens** below). Along the top, a live feed from each camera, as it sees the corridor now ("TRACKING" with a red edge while it's making you out; "OFF" or "NO SIGNAL" once hacked or shot). Under them, three switches, each reading how it stands: **1 Cameras** ON (switch off: both go dark and droop for about 30 seconds, then come back on; the screen counts it down), **2 Side door** LOCKED (unlock it: a door into a dark side room that runs alongside the corridor and comes out by the bulkhead door, out of the cameras' sight), **3 Alarm system** ON (switch off: the ship called back to calm, and every alarm panel hacked). Each switches back too: the cameras on early, the side door locked again (not on anyone standing in it), the alarm panels live again (without raising the alarm).
  - **Loud:** shoot a camera (one hit): sparks fly (they hang still under reduced motion), and it's dead for good. Every shot is still a big noise.
- **Screens** (the corridor terminal, the checkpoint's damage-control panel, the PA panel). Holding on one steps you up to it: the view moves onto its screen (a cut under reduced motion) and the crosshair goes. On desktop the mouse moves a pointer on the screen and a click picks what's under it; or use the keys: `↑`/`↓` move the highlight (past anything that can't be switched right now) and `Enter` or `Space` switches it, or press its number. On touch, tap one. The screen stays up: switch as many as you like in one visit, as often as you like; each reads how it stands (with a countdown where there is one). Nothing pauses: aliens walk their rounds and cameras sweep while you're at it, so be quick. Walking away steps back, and so does `E` again, **‹ BACK** in the screen's corner, or a click off the screen (`Esc` works too, but in fullscreen it also leaves fullscreen); being caught or downed does too. Alarm panels aren't screens: they're still a quick hold, since you're usually under fire there.
- **The bridge checkpoint.** Through the bulkhead door at the corridor's end: a checkpoint as you step in, in the dark corner just inside. Visitors walk past the sign-in desk to the bridge door. Two guards: the **desk guard**, dozing at the desk beside the bridge door, facing the way in. Asleep it sees nothing at all, but any noise it hears (a can, a shot) wakes it for good (until **Try again**), and then it watches the way in, which is lit by a light just inside the door. The **runner** makes the bridge's coffee at the machine on the north wall, its back to the room, then carries it through to the pilot and comes back for the next one: coming back, it faces the way in. The **damage-control panel** (the terminal) is on the wall by the bulkhead door, in the dark. A weapon rack, a visitors' bench, a comms panel; a door in the north-east corner onto the **pod corridor**, dark but for the pods' lamps, which runs along the north to the cockpit.
- **Glass.** You can't walk, throw or shoot through it, and noise doesn't carry through it, but aliens see through it as if it weren't there. An alien whose "?" fills on you through glass can't catch you from its side: it comes round by a door to where it saw you, so move. Armed, it holds its fire through glass.
- **The bridge**, through the checkpoint's bridge door: the **ops room**, its north wall **glass** onto the pod corridor, a **navigator** at its console against the glass, comms with a red lamp blinking (a message for the captain), and the captain's chair, empty. Then the **cockpit** through its own door, the **pilot** in the **pilot seat** facing a window of stars, its back to the door. The **pod corridor** runs along the north of all three, from the checkpoint's corner to the cockpit: the four **escape pods'** round hatches, each with a green lamp, emergency suits, and the muster station's alarm panel. It's lit only by small emergency lamps in the floor along the glass. From the dark side you see straight into the ops room; the navigator sees you only if you're up against the glass in a lamp's pool, and along the pods' wall you're safe. Two ways to empty the seat, or mix them:
  - **The hull breach (hack):** the checkpoint's **damage-control panel** (hold click or `E` on it, **Use** on touch). Its screen, "BRIDGE SECURITY", has **1 Hull breach alarm** OFF and **2 Alarm system**. Switch the breach alarm on ("SOUNDING"; it can't be switched off): the PA wails "Hull breach. Bridge crew, to the escape pods. Calmly. CALMLY." and the four of them (both guards, the pilot, the navigator) drop everything and scurry for the pods in a panic, claws up and waving, a yellow "!" over each. They pay you no mind on the way. Each gets into its own pod: the hatch slams with a thunk and a jolt, its lamp goes red, and the pod drifts off past the window into the stars (under reduced motion the hatch still slams, and the pod is simply gone). It works on alarm too. The aliens elsewhere on the deck stay on their rounds.
  - **Stun them (armed):** both guards, the navigator and the pilot. Stunned in the seat, the pilot slumps forward in it; aim at the seat's back and hold click or `E` (**Tip** on touch) to tip it out onto the floor beside the seat. You can't tip out an awake pilot, or sit on anyone.
  - A stunned one stays where it fell, breach or not: it never makes it to a pod.
- **The pilot seat.** Empty, aim at its back: click or `E` (**Sit** on touch). The view settles into the seat, turned to the window, the blaster put by: stars, as far as you can see. "The pilot seat. It's still warm. Through the window, stars, as far as you can see." Then the ship is yours, and the flight home starts.
- **Flight Home** (Act 5). Seen tilted from above, your ship along the bottom of the field, the stars streaming below. Three waves in turn: the drone sweep, the crewed formation (one saucer at a time breaks off to dive at you), then the searchlight saucers; after the last, "To be continued." and **Back to the portfolio**.
  - **Steering.** WASD or the arrow keys; on touch, drag anywhere (relative, so your thumb never covers the ship). `Esc` pauses.
  - **Firing.** On desktop, hold **Space** or the **left mouse button** to fire; let go and it stops. The blaster heats as it fires: the **Heat** bar along the bottom fills (yellow, then orange, then red) and cools while you're not firing. Full, it locks out for about a second, the bar red and its label reading **Overheated**, with a hiss; a click says it's ready again. Coffee's rapid fire runs hotter. On touch it fires by itself, as it always has, and never heats (no bar). Space never presses a header button while you fly.
  - **Two kinds of enemy shot.** Soft pink balls your shots knock out of the air, and spiky orange stars you can only dodge. About three hits down you (the screen edges go blue and fuzzy, and clear while you're unhit); **Try again** starts the wave over, the score back to what it was when the wave began.
  - **Knock-outs.** Each hit flashes the enemy white and chips off a piece of its armour (saucers lose their dark top plates and rim lights as they take hits); a knock-out holds the action still for a few frames, bursts it into inked chunks with a shock ring, shakes the view a little, and pops its points (**+100** a drone, **+250** a saucer, **+500** a searchlight saucer) where it went; the **Score** is at the top right. Under reduced motion there's no flash or shake and the hold is shorter; the chunks, the ring and the points still show.
  - **Escape bubbles.** A knocked-out saucer's pilot pops out in a small glass bubble with a "!" over it, flailing and tumbling slowly, and floats up and away on its own lazy path. Nobody's hurt. Shots pass through bubbles.
  - **Power-ups** drift down from what you knock out now and then, picked up by touching them: **coffee** (rapid fire), the **drone buddy** (sweeps up enemy shots beside you), the **wide stun** (three shots abreast) and a **hull patch** (mends a hit). What's on shows as chips at the top left.
- **Caught** (or, with the blaster, **downed**). "It saw you…" and **Try again** puts you back at the latest checkpoint (the storeroom, then the laundry or the corridor nook, then inside the armoury once you have the blaster, then the camera corridor, then the bridge checkpoint), with the aliens back on their rounds (any one running to an alarm or shaking a body awake forgets it), any break time called off, the blaster cooled, your screen edges clear, and the armoury locked again (unless you've taken the blaster). A stunned alien stays down where it fell, the crew that got away in the pods stay gone (the rest of them keep running for theirs), and a shot camera stays dead; the others come back on, sweeping. The ship's alert stays where it was and carries on coming down, and hacked panels stay hacked. There's no game over.

## Developer Basement

- Enter through the overworld basement hole.
- After you have picked up what waits off the page, the basement has been ransacked: desk tipped over, corkboard torn down, papers on the floor, the shelf knocked over, claw marks and red `WANTED` scrawls around Danilo's things. Every station still works where it always was. The hole you came in through is scribbled shut behind you; the exit ladder on the far left is the way out, and any way of leaving (ladder, `Esc`, the header) brings you up through the hatch onto the street in alarm. The hatch is taped shut behind you.
- The glasses pickup is in the basement. Collecting it adds and equips the glasses.
- Without glasses the den is dim; collecting them switches the swinging bulb on.
- Before glasses are owned, interacting with the computer shows the character thought: `ughh... I can't see`.
- With the glasses owned but taken off (Backpack), the den shows the same near-sighted haze as the street. Interacting with the computer then puts them back on (`*squints* ...okay, glasses back on.`) and the haze clears; interact again to boot it.
- With the glasses on, interacting with the computer opens the Developer Console React overlay. Besides `whoami`, `skills`, and `enter <scene>`, it answers `ls`, `cat <file>`, `parts`, and a couple of hidden commands.
- The corkboard cycles through notes about Danilo's work; read cards are marked on the board.
- The shelf holds relics of old projects (a uc32 board, a chess piece glued to a Tetris block).
- The workbench shows a Circuit blueprint with three part slots. With all three hobby spare parts, interacting solders them into a Circuit — a second route to the Circuit besides winning Scrub Rumble.
- Close the console to return to the basement.
- Press `H` or `Esc`, or interact with the ladder, to return to the street.

## Scrub Rumble

- Scrub Rumble (formerly Potassium Slip; code id `potassium`) is a Phaser mini-game reached from the litter pile beside Abilities.
- Start a run with `E` on desktop or a tap on mobile.
- Inside the dumpster you throw a sponge. Launch it by dragging toward a target and releasing.
- Hold while the sponge is moving to yo-yo it back to the launch pad, then relaunch.
- Clear falling 5-column enemy waves, draft stackable cleaning-supply upgrades (Suds Trail, Germ-B-Gone, Bubble Pop, Mini Sponges, Spray Bottle, Shower Head), and defeat Sir Rummage the raccoon for the Circuit.
- The Circuit can be inserted into the overworld street CRT to enter Ridge.
- You start with 5 lives; losing all lives ends the run.
- After game over, choose `Retry` or `Return to City`. After winning, choose `Endless Mode` or `Return to City`.
- Scrub Rumble keeps a local top-5 records list for finished runs.
- Press `R` to retry after a terminal screen, `E` to return, or `Space` to continue into endless after winning. `Esc` does nothing, so a stray press cannot end a run; use the header Back button to leave at any time.

## Headless / AI Console

- Full interactive route is playable without a browser via `pnpm game:console`.
- Shared commands: `look`, `go left|right [n]`, `interact [name]`, `inventory`,
  `equip` / `unequip`, `close`.
- Scrub Rumble (`potassium`) in console mode is discrete (`start`, `fight`, `draft`) — not the
  live drag-sponge physics. Winning still grants the Circuit.
- Ridge conversation uses `advance` / `choose`. `pnpm ridge:console` is an alias
  that starts already inside Ridge.
- At the Bridge, Cicka won't just hand over her toy car: join her game (a corn
  leaf, then roll the car back and forth) and she shares it. Or keep the car
  and she tests you in **Cicka's Standoff**: you never attack; press Space, E
  or ↑ (or tap Dodge) as the closing ring meets the circle around you. Dashed
  rings are feints, so hold still: a dodge that misses leaves you slow to
  recover, while one that slips a real paw lets you go again. Outlast her with nerve left and she gives you
  the car out of respect; lose all three and she keeps it until a rematch.
  Console: `duel wait`, `duel dodge`, `duel done`. Bridge
  conversations are small topic menus; ask the Draftsperson whatever you like
  and hand the car over when you're ready.
- Handing the toy car to the Draftsperson opens the Blueprint
  Bridge drawing table: drag road and wood beams from the bank bolts (a dashed
  circle shows how far a beam can reach), press
  Test, and the toy car drives across. If it snaps, fix it and try again; the `?`
  button shows the Draftsperson's sketch as gray dashes to trace. When it holds, your bridge becomes
  the crossing. Console: `build road 0,0 2,0`, `build test`, `build done`.
- Concert Crossing: the crowd blocks the street because the show is late; its
  guitarist Steve hurt his wrist showing off on a kid's skateboard. Ask him if
  you can play: he teaches a seven-note riff, then you play the show on a
  three-lane note highway (`A S D`, arrows, `J K L`, or the big buttons on
  touch). It never fails; how well you play changes how the street reacts.
  Talk the skater kid round and he starts the crowd clapping. After the show
  Steve gives you his guitar at the corner, and the stage offers an encore.
  Console: `gig hit`, `gig wait`, `gig auto`, `gig done`.
- Dance Festival (Last-Stop Plaza): the service gate to the Relay hill is shut
  for tonight's bachata setup, and the last daylight shuttle waits on it. The
  driver has two left feet; bring the Profe to him behind the shuttle shelter
  and dance the bachata basic with him (`← ↓ →` or `A S D`, `Space` for the
  tap: step left, hip tap, step right; big buttons on touch). It never fails, and "Just count it
  for him" plays it out. Run the Operations Helper's checklist, get the Profe
  to keep watch tonight, then help the driver fold a song request into her jar.
  Two setup jobs on the lane (the lantern line's hook and the cable run, each
  marked with an ink tag) and the sign at the gate open the road at sunset. Optional: play
  Steve's guitar for the shy cat under the chair stacks. Console: `dance step`,
  `dance left|tap|right`, `dance auto`, `dance done`.
- Ridge first-playable secret route: Bridge → Concert → Dance Festival → Relay
  farewell (Sit and Play, dedication card), then return to the Overworld street.
  Progress resets so the next CRT entry starts Bridge again.
- One-shot scripts: `pnpm game:console --script "look; go right 3; interact" --json`.

## Runtime Notes For Playtesting

- React overlays should always pause Phaser input.
- Returning from Hobbies or Basement overlays should restore the parent room, not the overworld.
- Hobbies, Basement, and the overworld preserve resume position where policy allows it.
- Scrub Rumble starts fresh when entered.
