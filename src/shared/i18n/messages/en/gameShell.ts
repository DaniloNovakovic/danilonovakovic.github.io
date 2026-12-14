export const gameShellMessages = {
  controlsLabel: 'Interactive controls',
  openDevSwitcher: 'Open dev scene switcher',
  dev: 'Dev',
  switchToStatic: 'Switch to static portfolio',
  staticMode: 'Static mode',
  static: 'Static',
  backToRidge: 'Back to Ridge',
  backToCity: 'Back to City',
  backToStreet: 'Back to the street',
  backToOverworld: 'Back to the overworld',
  back: 'Back',
  devSwitcher: 'Dev scene switcher',
  ridgeConsoleHint: 'Ridge AI playtest: pnpm ridge:console',
  devSwitcherScenes: 'Scenes',
  devSwitcherOverlays: 'Overlays',
  devSwitcherOutOfBounds: 'Out of Bounds',
  devSwitcherOutOfBoundsHint: 'Reloads the page with fresh progress at that point.',
  outOfBoundsCheckpoints: {
    pickup: 'Pickup (toolbox)',
    street: 'Street fight',
    destroyer: 'Endless horde (hit the buildings)',
    screen: 'Screen (street gone)',
    unplugged: 'Unplugged (black)',
    flight: 'Flight home (Wake up flies)',
    home: 'Homecoming (Wake up goes home)'
  },
  devToolsSection: 'Dev tools',
  city: 'City',
  loadingScene: 'Loading scene',
  realWorld: {
    label: 'The real world',
    loading: 'Opening your eyes…',
    paused: 'Paused.',
    keepGoing: 'Click to keep going',
    hintMouse: 'WASD to walk · C to crouch · mouse to look · Esc pauses',
    hintTouch: 'Left thumb walks · right thumb looks',
    noWebGL: 'This browser can’t draw the real world (WebGL is off or missing).',
    loadFailed: 'The real world didn’t load. Reloading the page starts over.',
    back: 'Back to the portfolio',
    promptPickUp: 'Click or E to pick up',
    promptThrow: 'Click to throw · E to put down',
    promptThrowNoise: 'Click to throw: the clatter draws them over · E to put down',
    promptThrowTouch: 'Tap to throw · hold to put down',
    promptThrowNoiseTouch: 'Tap to throw: the clatter draws them over · hold to put down',
    promptPry: 'Hold click or E to pry the grate off',
    promptPryTouch: 'Hold to pry',
    promptLocked: 'Locked',
    promptBolted: 'Bolted from below',
    promptWake: 'Hold click or E to wake the drone',
    promptWakeTouch: 'Hold to wake',
    promptDronesOnly: 'Locked · opens for cleaning drones',
    promptStaffOnly: 'Locked · staff and drones only',
    promptArmoury: 'Armoury · locked · the release is on the desk',
    promptRelease: 'Hold click or E to open the armoury',
    promptReleaseTouch: 'Hold to press',
    promptHack: 'Hold click or E to hijack the PA',
    promptHackTouch: 'Hold to hijack',
    promptHackAlarm: 'Hold click or E to hack the alarm panel',
    promptHackAlarmTouch: 'Hold to hack',
    promptTerminal: 'Hold click or E to use the terminal',
    promptTerminalTouch: 'Hold to use',
    promptTake: 'Click or E to take the blaster',
    promptTip: 'Hold click or E to tip the pilot out',
    promptTipTouch: 'Hold to tip out',
    promptSit: 'Click or E to sit in the pilot seat',
    promptCallLift: 'Hold click or E to call the lift down',
    promptCallLiftTouch: 'Hold to call the lift',
    promptPullBreaker: 'Hold click or E to pull the corridor breaker',
    promptPullBreakerTouch: 'Hold to pull the breaker',
    promptCrewOnly: 'Call panel · wants a crew tag',
    promptReadLog: 'Click or E to read the log',
    promptReadPage: 'Click or E to read',
    grab: 'Grab',
    throw: 'Throw',
    pry: 'Pry',
    wake: 'Wake',
    press: 'Press',
    hack: 'Hack',
    use: 'Use',
    take: 'Take',
    tip: 'Tip',
    sit: 'Sit',
    call: 'Call',
    pull: 'Pull',
    read: 'Read',
    fire: 'Fire',
    /** The touch crouch button (#304): as Danilo stands, and crouched. */
    crouch: 'Crouch',
    stand: 'Stand',
    /** The PA panel's little screen by the galley sink. */
    paScreen: { idle: 'PA', hijacking: 'HIJACKING…', break: 'BREAK TIME' },
    /** What the PA says, as a caption: calling break time, and the chime that ends it. */
    announceBreak: '“All crew to the break room. Break time.”',
    announceBack: '*ding* “Break’s over. Back to your rounds.”',
    /** An alarm panel's little screen (#187): armed, being hacked, hacked off, the ship on alarm. */
    alarmScreen: { idle: 'ALARM', hacking: 'HACKING…', hacked: 'OFFLINE', alert: 'INTRUDER' },
    /** A terminal's little screen (#188): waiting, being logged into, Danilo at it. */
    terminalScreen: { idle: 'TERMINAL', login: 'LOGIN…', open: 'SELECT' },
    /**
     * A terminal's or the PA panel's screen, stepped up to (#202): its title (by
     * screen id), each switch, how each reads on and off, break time while the ship is on alert, each camera
     * feed's state, the hint along the bottom, and the back button in its title bar.
     */
    screen: {
      titles: {
        corridor: 'CORRIDOR SECURITY',
        antechamber: 'BRIDGE SECURITY',
        bridge: 'ABANDON SHIP',
        pa: 'PA · BREAK ROOM',
        logger: 'LOGGER · SENSOR RECORD'
      },
      cameras: 'Cameras',
      door: 'Side door',
      alarm: 'Alarm system',
      breach: 'Hull breach alarm',
      break: 'Break time',
      states: {
        cameras: { on: 'ON', off: 'OFF' },
        door: { on: 'LOCKED', off: 'OPEN' },
        alarm: { on: 'ON', off: 'OFF' },
        breach: { on: 'SOUNDING', off: 'OFF' },
        break: { on: 'ON', off: 'OFF' }
      },
      locked: 'ON ALERT',
      feeds: { sweeping: 'LIVE', noticing: 'TRACKING', hacked: 'OFF', dead: 'NO SIGNAL' },
      hintKeys: '↑↓ Enter or click to switch · E or walk away to step back',
      hintTouch: 'Tap to switch · tap BACK or walk away to step back',
      /** On a screen with nothing to pick, only to read (the logger, #233). */
      hintRead: 'E or walk away to step back',
      hintReadTouch: 'Tap BACK or walk away to step back',
      back: '‹ BACK'
    },
    /**
     * The logger upstairs (#233): this escape, as the aliens record it.
     * Clinical, never judging. Its wording is Danilo's to sign off.
     */
    log: {
      lines: {
        header: 'SUBJECT 3 — UNSCHEDULED WAKE',
        woke: 'pod 3 open. subject ambulatory.',
        vent: 'vent grate removed. subject in ventilation.',
        deck: 'subject on deck 2.',
        armed: 'sidearm taken from armoury.',
        shots: 'discharges: {count}.',
        stunned: '{who}: stunned.',
        struck: '{who}: struck. not stunned.',
        cameraDead: 'camera {camera}: destroyed.',
        powerFaults: 'power fault, corridor: {count}.',
        alarms: 'intruder alarm raised: {count}.',
        searches: 'alarm downgraded to search: {count}.',
        standDowns: 'stand-down issued: {count}.',
        letBe: '{who}: not engaged.',
        noStuns: 'no crew incapacitated.',
        continues: 'logging continues.'
      },
      kinds: { researcher: 'researcher', officer: 'officer' }
    },
    /**
     * Pages left open upstairs (#262, #260), read by leaning in over them: by
     * the readable's plan id, its heading and its entries, each under a date in
     * the ship's script (no date anyone could read). Hint, don't state: nothing
     * here rules out a friendly researcher (#141). Wording is Danilo's to sign off.
     */
    pages: {
      /** The night watch's shift journal, open on the analysis room's far workstation (#262). The last entry breaks off. */
      shiftJournal: {
        heading: 'Night watch',
        entries: [
          'Long shift. Nothing moves up here but the drone. The drinks machine downstairs is jammed again.',
          'Subject 2 stopped responding on day 40. Subject 3 keeps building things.',
          'Sim 3 flagged an anomaly again. The logger’s on it. I’ll tell the lead in the morning.',
          'Sim 3 again, bigger. The street is cracking. A drink first, then I’ll'
        ]
      },
      /** The lead's notebook, open on the side table by its reading chair (#260, #266): human night sight. */
      leadNotebook: {
        heading: 'Subject 3',
        entries: [
          'Its eyes. In light we would call dark, it still makes out shapes, faces, its own drawings. Ours give up long before.',
          'Tell the night watch: in the dark, it sees us before we see it.',
          'It draws when nothing asks it to. Specimens don’t.'
        ]
      }
    },
    /** What the PA says as the ship's alert changes (#265): an alarm going off, coming down to a search, and back to calm. */
    announceAlarm: '*klaxon* “Intruder on board. All crew, alarm stations.”',
    announceSearch: '“Intruder unaccounted for. All crew, search your sections.”',
    announceStandDown: '“Stand down. Back to normal rounds.”',
    announceBreach: '*whoop whoop* “Hull breach. Bridge crew, to the escape pods. Calmly. CALMLY.”',
    caught: 'It saw you. A sting in the neck, then nothing… You come to back where you were hiding.',
    tryAgain: 'Try again',
    /** Flight Home (OB5): the second stage, from the pilot seat. */
    flight: {
      hintKeys:
        'WASD or arrows to steer · hold Space or click to fire · 1–4, Q/E or the wheel switch weapons · Esc pauses',
      hintTouch: 'Drag anywhere to steer · it fires by itself · tap a weapon to switch',
      /** Try again starts the stage over, or the mothership's fight (#243): back where this stretch began. */
      downed:
        'Too many hits. The ship shudders, the stars swim… You pull it back together, back where this stretch began.',
      /** The accessibility option (#279), offered once downed: fewer enemy shots, slower, from now on. */
      tryGentler: 'Try again, gentler fire',
      /** The run's stages (#280), by the plan's names. */
      stages: {
        leavingTheShip: 'Leaving the ship',
        wreckField: 'The wreck field',
        relayStation: 'The relay station',
        mothership: 'The mothership'
      },
      /** A stage's results card (#280): stats only, no score. */
      stageCleared: (stage: string) => `${stage}: clear.`,
      knockOuts: (count: number) => `Knock-outs: ${count}`,
      hitsTaken: (count: number) => `Hits taken: ${count}`,
      weaponsFound: (count: number) => `Weapons found: ${count}`,
      flyOn: (next: string) => `Fly on: ${next}`
    }
  },
  /**
   * The homecoming (OB6, #318), the true ending: the porch at dusk. All of it
   * is Danilo's to adjust at the playtest. No names on screen, but Cicka's in
   * the dedication; never "dream", "afterlife" or "death".
   */
  homecoming: {
    label: 'The porch at dusk',
    /** Handwritten, no voice, as the scene settles. */
    line: 'Welcome back... we missed you.',
    hintKeys: 'Space to strum along · Esc to skip',
    hintTouch: 'Tap to strum along',
    skip: 'Skip',
    thanks: 'Thank you for playing.',
    /** The handwritten credits, before the dedication. Nameless on purpose. */
    credits: [
      'Drawn, written and built by hand, a little every evening.',
      'The song: one guitar, on the porch, at dusk.',
      'Ridge: drawn from places and people loved.',
      'The ship: from a very long night.',
      'Every bug: found, stepped on, and let go.'
    ],
    dedication: ['For Cicka, who will always be on the porch.', 'And for you, the reason I always come home.']
  }
} as const;
