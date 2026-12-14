# The Ship: Layout Reference

Status: **active design reference** for #207 (redesign of the ship past the
deck). Owner: Danilo. It sits beside [`out-of-bounds.md`](out-of-bounds.md),
which stays the source of truth for the arc and the encounter rules. This doc
covers the _spaces_: why the rooms that work, work, and the bar the rest of
the ship has to meet.

Three steps (Level Designer + Visual Direction Artist pass):

1. **This reference** (done): the lab and the deck, read for why they work.
2. **The ship plan** (done): who lives and works aboard, their routines, and
   the order of the rooms that follows from them.
3. **Room by room** (done, 2026-12-01): three drafts in the Storybook
   blockout, each approved by Danilo, split into build issues #209–#214
   (and #208 for the upper deck).

## The rule

> Start from the people and the machines, not from the encounter.

For every room, before placing anything:

- **Who uses it?** Crew and non-crew (the cleaning drones count).
- **What do they do there?** Their job, their shift, their round, their needs
  (sit, eat, store, wash, charge, sleep).
- **What does that need?** The furniture and equipment that follow from it.
- **Where does the room sit, and why?** Next to whatever it serves, on the
  route of whoever uses it.

The layout follows from those answers, and the encounter positions follow from
the routines. Small constraints can decide everything: a wheeled drone can't
climb stairs, so a floor reached only by stairs needs its own drone and dock,
or the ship needs a lift.

## What the lab and the deck get right

Each principle below is already in the built rooms. The examples are the
evidence; the redesigned rooms should be able to point at their own.

### 1. Zones in the order they're used

A room reads as a workplace when its furniture follows the work.

- **The laundry**, north to south: wash (washers, dryer stack), fold (the
  folding table under the one light), dry (sheets across the middle), put
  away (racks of clean coats, a linen shelf, a full hamper).
- **The lab**: the ward (pods), the watch desk (monitors, chair, drink), the
  procedure bay (table, cart, jar shelves), the way out (door, deliveries).
  Each zone is one task, and you can name it.

### 2. Every piece of furniture has a user

Nothing is there only to fill space or to be cover.

- The drinks machine is the researcher's first stop; the mess table is where
  it sips, looking down the room.
- The security desk's screens are what the officer watches, which is the
  window to slip past.
- The drones' docks are where the drones sleep, and the service door is
  theirs.

### 3. Adjacency has a reason

Each room sits next to what it serves.

- The laundry's sliding door off the break room "keeps the damp off the food".
- The storeroom opens straight onto the corridor because the drones and
  cleaners work it.
- The security post is where both routes meet, and the armoury is in the
  security post.

### 4. Heavy things against walls, the middle clear

Racks, washers, lockers, shelves and pods stand against walls. The working
floor is open, and the path from each working spot to the door stays clear
(the lab's pod-to-door and pod-to-vent lines). The room looks used, not
crowded.

### 5. Traces of someone's day

Lived-in detail is unfinished business, not decoration:

- the cleaners' cart left out mid-round, "someone's round isn't finished";
- a delivery not yet put away (storeroom, security post, lab);
- plates drying in the galley, a drink on the watch desk, a bin of crumpled
  sketches;
- an officer's jacket among the clean coats;
- the crew's mascot on the break-room notice board.

### 6. Light where work happens, dark where nobody works

The strips hang over the working spots: the galley sink, the mess table, the
folding table, the security post's door and cage. The drying lines, the racks
and the storeroom's door side are dark because nobody works there. **The
stealth falls out of the function**: you hide where nobody needs light. The
later rooms reverse this (light placed for the cameras, the terminal put in a
dark corner because the player needs one).

Since #291 a light falls off gradually and walls stop it: a strip lights its
own room, not the one behind the wall, and the floor between two strips
3 m apart is dim, not dark (somewhat visible). Truly dark spots, where
visibility is 0, are 3.5 m or more from any lit strip's edge, or behind a
wall from it. Check a draft's light in the blockout's light overlay
(`RoomPlan`), which draws `lightAt`.

### 7. Each room is its own place

Each room has its own finish: warm panelling in the break room, tiles in the
laundry, a service finish in the storeroom, a red band and chevrons at
security. Its own smells and sounds are implied by its furniture (damp,
coffee, solvent). You can tell where you are without a sign.

### 8. The story is in the props

The lab's monitor shows the drawn street with its cracks; the sketchbook page
is under study on the desk; the security screen shows Danilo's pod empty. The
props tell you what the aliens are doing without a line of text.

### 9. The first look

You walk or wake into a room facing what matters. You wake in the lab facing
the procedure bay and the watch desk, with the pods behind you. You land in
the storeroom next to the sleeping drones and the door. In the deck, the first
look down through the grate finds the researcher (the round is cued for it).

## The deck as built

Cells are 3 m, north at the top. `S` service door, `P` sliding door, `A`
armoury cage, `L` locked side-room door, `E` escape pods, `W` window. (The
deck before #207's builds: since #211 and #212 the spine, its rooms and the
walk-in armoury are as draft 1 has them; since #213 and #214 the bridge checkpoint,
the ops room, the cockpit and the pod corridor are as draft 2 has them.)

```
########
#......#        break room (panelling): mess table, galley, drinks machine,
#......#        lockers, notice board
#P##.###
#..#.#
#..#.####
#..#.#..#       storeroom: racks, mop, drums, two drone docks, cart
#..#.S..#   <-- drones' service door onto the corridor
#..#.#..#
#..#.####
#..#..#         laundry (west, tiles) | corridor (middle) under the vent grates
#P##.##
#.....#         ##EEEE##
#.....#    ######......#    security post | control room (pods along the north)
#P#A###    #....#......W
#.##########....#......W
#..........P....P......W    camera corridor -> antechamber -> control room
##L######P##....#......W
 #........##....#......W    side room (empty, dark)
 ################......#
                ########
```

The lab is **upstairs and to the west**: its locked door (south wall) is over
open space west of the laundry, which isn't built on this deck. The vent runs
east and down into the storeroom.

## Where the ship falls short of the rule

### The three later rooms (#207)

- **The camera corridor** is a 30 m tube, 3 m wide, with a featureless side
  room running alongside it. There's nothing in either one: no reason for
  them to be there except to hold the cameras and give the terminal a door to
  open. The terminal sits in the dark "out of the cameras' sight", which is a
  player need, not a crew one. Nobody works there, so nothing tells a story.
- **The antechamber** is a 12 m × 15 m room with one desk and one bank of
  lockers. Two officers guard a door, but what do they do on shift: log who
  passes, eat, check kit, take the bridge's calls? None of that is there. The
  terminal's dark corner is placed for the player again.
- **The control room** is an 18 m × 21 m hall: the pilot seat and helm at the
  window, two navigation consoles at the back, and four pod hatches along an
  otherwise bare north wall. There's no comms, no captain's place, no charts,
  nowhere to put a cup down, and the pods have no reason to be in the bridge
  rather than off a corridor. It's big because it's an arena, not because a
  crew of two needs it.

### Gaps in the ship as a whole

These are for step 2 (the ship plan); none of them is a bug in the deck.

- **How does anyone reach the lab?** The researchers work upstairs, but the
  only way between the floors is the vent. The storeroom stocks pod fluid and
  spare lab coats, and the lab has deliveries by its door, so supplies already
  go up. That implies a **freight lift or service route** between the floors,
  the strongest case for the lab link Danilo would like.
- **Who cleans upstairs?** The drones' docks are on the deck. A lift that the
  drones ride answers both questions. Stairs alone mean a second dock up in
  the lab's floor.
- **Where does the crew sleep and wash?** The break room has lockers, but no
  bunks or washroom are on the deck. They needn't be built, but the plan
  should know where they are (a door that's never opened is enough).
- **Why are the pods in the bridge?** Escape pods usually line a corridor
  everyone can reach. If they stay in the control room, the plan needs a
  reason (the bridge crew's own pods, say). Otherwise move them, and the
  hull-breach encounter plays the same with the crew running past you to
  them.
- **The drones' routes.** Built (#255): each drone has its own way. The
  deck drone goes left: down the corridor, through the security post and
  the laundry (its sliding doors open for it), a rest in the break room, and
  home to its dock, round after round. The lift drone goes right, up the
  corridor to the lift. Where the two share the deck (the storeroom's aisle,
  the service door, the corridor past the lobby), one drone is in that
  stretch at a time and the other waits at its edge. A new room for the
  drones: give each its own way in, and if two ways must share a stretch, add
  it to the plan's shared stretches (`drones.shared` in `shipDeck.ts`).

## Step 2: the ship plan

Decided with Danilo, 2026-12-01.

### Who is aboard, and what their day needs

| Who                                  | Where                    | Their day                                                                                             | What the space must give them                                                                         |
| ------------------------------------ | ------------------------ | ----------------------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------- |
| The researcher (as built)            | The deck                 | A drink at the machine, down the corridor, a sniff under the grate, a look towards security           | As built                                                                                              |
| Researchers upstairs (implied)       | The lab floor            | Work the lab; their coats and supplies come up the lift                                               | Nothing on this deck but the traces: lab coats in the laundry and stores, crates by the lift          |
| The security-post officer (as built) | The security post        | The desk, the camera screens, the armoury                                                             | As built                                                                                              |
| The desk guard                       | The bridge checkpoint    | Signs people in to the bridge, watches the way in, takes the bridge's calls                           | A sign-in desk facing the way in, a comms panel to the bridge, the security console in easy reach     |
| The runner guard                     | Checkpoint ↔ bridge door | Walks messages and coffee to the bridge, checks the console                                           | Something to carry and somewhere to take it: the checkpoint's coffee, a clear walk to the bridge door |
| The pilot                            | The bridge               | Flies: eyes on the window, hands on the helm, a long shift in one seat                                | The seat and helm at the window, a cup holder, a snack within reach                                   |
| The navigator                        | The bridge               | Plots the course and walks it over to the pilot's shoulder                                            | A chart table or consoles behind the pilot, a clear line to the seat                                  |
| The captain (absent)                 | Off shift or away        | Not met. Their place on the bridge and their quarters tell a small story                              | An empty captain's chair (a mug, a photo, a commendation); quarters near the bridge end               |
| Off-shift crew (implied)             | Quarters off the spine   | Asleep                                                                                                | Shut cabin doors along the spine, a snore through one                                                 |
| Two cleaning drones                  | Storeroom docks          | One on the deck round (as built). The other cleans the lab floor, riding the freight lift (see below) | Doors and a lift that read their tag; a route from the dock to everything they clean                  |

### The order of the rooms

Aft (the lab and the deck) to fore (the bridge):

1. **Upstairs: the lab floor.** The lab, and the research rooms around it
   (implied for now).
2. **The freight lift**, in a small lobby off the main corridor between the
   storeroom and the break room (on the right as you leave the storeroom;
   Danilo, step 3). The upstairs crew come down it to eat, and the stores
   going up (pod fluid, lab coats, crates) are next door. The drone heads
   that way, towards the break room's food mess, away from where the
   researcher's round ends at the south nook.
3. **The deck, as built**: break room, laundry, storeroom, the main corridor,
   the security post where both ways meet.
4. **The spine** (today's camera corridor): the ship's main way forward to the
   bridge. Everything passes through it, so it's watched by cameras. Doors off
   it: crew quarters (shut, the off-shift crew asleep), the captain's quarters
   near the bridge end.
5. **The service passage** (today's empty side room): the maintenance run
   alongside the spine, used by the drones and engineers: pipes, cable trays,
   a drone charger. It's out of the cameras' sight because nobody watches the
   service ways, and locked because it reaches the bridge's systems without
   passing the checkpoint, which is why security controls its door. The
   encounter is unchanged; now it has a reason.
6. **The bridge checkpoint** (today's antechamber): security for the bridge
   door, laid out for the desk guard's and the runner's shift. The terminal
   becomes the bridge security console, by the desk where the guard uses it,
   not in a dark corner.
7. **The bridge** (today's control room): the pilot seat and helm at the
   window, the navigator's place behind, the captain's empty chair. **The
   escape pods stay here as the bridge crew's own**: a pod alcove with hatches,
   suits and emergency lockers. The room shrinks to fit the crew that works
   in it.

### The freight lift and the drones

The drones can't press buttons. The lift reads a drone's tag, the same way
the storeroom's service door already "opens for cleaning drones". Crew use a
button panel at hand height.

**Why the second drone goes up:** Danilo's smashed pod left glass and a
puddle on the lab floor, so a drone is due upstairs to clean it.

**Danilo's idea (its own issue, not #207):** once the storeroom door is open,
wake the second drone and send it upstairs. Follow it: its tag opens the lift,
and Danilo rides up with it, back to the lab floor. A secret area, and the
link to the lab Danilo wanted. For #207, the plan only needs to leave room for
the lift's lobby. The lab and its vent may move if the upstairs landing needs
it (Danilo, 2026-12-01); that's #208's call, since the vent's grates over the
corridor and its drop into the storeroom are what fix the lab's place today.

### Ship-plan checks

- **The drones** reach every room they clean: the deck by its doors, the lab
  floor by the lift, the bridge's systems by the service passage.
- **The researchers and the supplies** reach the lab by the lift.
- **The crew** sleep off the spine and work at the checkpoint and on the
  bridge; the captain's place shows they exist even off shift.
- **The four encounters** stay as built: the cameras and the terminal hack
  (the spine and the service passage), the hull breach and the pods (the
  bridge crew's alcove), stunning and tipping out the pilot, and sitting in
  the pilot seat.

## Step 3: room by room

For each room (the spine with the service passage, the bridge checkpoint, the
bridge): its occupants' routines → their furniture → the layout → where the
encounter sits. Also: the light (over where people work), the first look in,
the finish, and the traces of someone's day.

Drafts are Storybook stories (**Real World → Blockout**, `pnpm storybook`),
drawn from the game's own room data in `src/game/realWorld/blockout/`: a
game-style map with a floor picker, so the lift and the lab line up across
floors.

**Before showing Danilo a draft**, run it past this checklist (each line is a
correction he made on #207, secret areas included):

- **Who works here, and when?** Name the room's daily user and their job.
  If it's empty or staffed now, say why in-world (night shift, a break, a
  drink downstairs).
- **Seats keep the door.** Whoever sits works with their back to a wall and
  the door in view, never in line with it. A cockpit is the exception: the
  pilot faces the window, behind a door of its own.
- **Every gap has a cause.** Each dark spot, blind spot or distracted guard
  comes from the room: a blown strip, a dozing guard, a loud machine, a dead
  camera with a work order. A shadow placed for the player is the smell.
- **Cameras guard something** the crew cares about: a door, the sleepers,
  the armoury.
- **Panels sit where ships keep them**: damage control by a bulkhead door,
  abandon ship on the bridge, the general alarm at the muster station by the
  pods.
- **Nothing used hides behind a pillar** (#271): every terminal, panel and
  switch is in view from a way into its room, and no wall rib goes up in
  front of one. `usablesInView.test.ts` checks every floor; an exception goes
  in its list there, with its reason.
- **Machines use the space too**: the drones reach every floor they clean.

To look at a draft, run `pnpm blockout:shot <story> [floor]` with Storybook
running. `drafts.test.ts` beside the drafts checks every room plan for walls
with gaps and for anything placed inside a wall; add each new draft to it.

- **Draft 1: the spine, the service passage and the lift lobby.** Approved; built in #211 and #212 (the armoury).
  The security post's desk turned in #272 (playtest): the officer stands behind it, back to the south wall,
  facing the way in from the corridor, just clear of the doorway's line; on the wall behind it the doors
  board and the watch log it turns round to each round (the window to slip past); a strip in front of the
  armoury's door, which it now watches from further off than it sees in the dark.
  Also turns the south nook into the way into a **washroom** (Danilo, step 3):
  the deck had nowhere to wash, the security officer can't leave the desk for
  long, and the researcher's round already ends there. The nook stays dark
  and stays the checkpoint.
  The cameras guard what matters to the crew (Danilo): the west one the
  service passage's door, the east one the sleeping crew on the landing.
  The cage becomes a walk-in **armoury** (Danilo): a small room off the
  post's north-east corner behind a locked sliding door, which the desk's
  release button opens. Inside: spare uniforms, the one blaster on its
  charging pegs, the rest in a sealed crate, uncharged. Its camera is out of
  order with a work order to fix it tomorrow, so the officer watches the door
  itself tonight. One cabin gives way to it.
- **Draft 2: the bridge checkpoint and the bridge.** Approved; built in #213 (the checkpoint and all the walls but the glass; plus a strip just inside the bulkhead door, which Danilo approved while building, so a woken desk guard sees whoever comes in) and #214 (the glass, the ops room's and the corridor's furnishings; with Danilo's two calls while building: the corridor's emergency floor lights are small pools along the glass, so the ops room makes out only whoever's up against it, and through glass a full look sends the alien round instead of catching), on two new rules: #209 (a dozing post) and #210 (interior glass). Both shrink to
  the crew who work in them; the terminal becomes the damage-control panel by
  the bulkhead door.
  How you get past the checkpoint (Danilo): the desk guard dozes late in a
  long shift (snoring, so you hear it's safe) and wakes at a noise; the runner
  makes the bridge's coffee, back to the room and the machine loud, then
  carries it through to the pilot. Needs one new rule: a dozing post.
  The bridge splits (Danilo: the pilot's back was to everyone): an ops room
  (navigator, comms, the captain's empty chair with its back to the wall) and
  a cockpit forward of it behind its own bulkhead and door. A pod corridor
  runs along the north from the checkpoint to the cockpit, lit only by
  emergency floor lights: the crew's way to the pods, the muster station's
  general alarm, and the side way round for stealth (dark because nobody
  works there, not a convenient shadow by a door). Checkpoint, ops room,
  cockpit and corridor make a loop, for stealth and for a fight.
  The ops room's north wall is glass onto the pod corridor (Danilo): the
  bridge watches its pods, and on a breach the crew run past it. Lit side
  sees its reflection, dark side sees in, so the corridor stays the side way
  round. Needs one new rule: a glass wall stops feet, not sight.
- **Draft 3: the upper deck, the research floor (#208).** Approved; built: the landing, corridor and gowning room with the lift ride (#232), the three rooms off the corridor and the logger (#233), the corridor's two cameras (#234; its one night light moved to the two doors they keep, so each camera sees its door); the landing shrunk to a goods-in bay with the lift drone's charger and a maintenance notice, and the corridor's breaker in the service chase (#257, #263); the lead's office tells its story (the corkboard of subject 3's drawings, the whiteboard's "Subject 3 is aware?", a reading corner where the left side was empty) and two pages to read by leaning in, the night watch's shift journal and the lead's notebook (#260, #262). Secret,
  but every room a workplace first (Danilo): who works in it by day, what
  they need, where they sit (back to a wall, the door in view, never in line
  with it). The lab and vent as built, the rest wrapped round the vent's
  duct: the lift landing (rota, ward list, a delivery for the gowning room);
  a gowning room between the corridor and the lab (clean coats, a sink); the
  corridor with a viewing window into the lab; the analysis room (workstations
  facing a monitor per subject, the lead's desk keeping the door, the logger
  printing this escape); the reference store (what came with each subject,
  scanned on a bench to build their simulations); and the lead researcher's
  office (the one room about the aliens themselves). Empty by night: the night
  watch is the researcher downstairs getting a drink. Two basic cameras in the
  corridor, each on one door (Danilo).
