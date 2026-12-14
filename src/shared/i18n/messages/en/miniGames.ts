export const miniGameMessages = {
  arcade: {
    title: 'Arcade',
    instruction: 'Click the targets as fast as you can!',
    startLabel: 'START ARCADE'
  },
  coding: {
    title: 'Coding',
    welcome: 'Welcome to DaniloOS v1.0',
    helpText: "Type 'help' to see available commands.",
    helpResponse:
      "Available commands: whoami, skills, ls, cat <file>, enter <scene-name>, clear\nTry 'enter -h' to list scenes.",
    whoamiResponse: 'Danilo Novakovic. Coding since 2016. Lover of logic and design.',
    skillsResponse:
      '> Frontend & UI: React.js, TypeScript, Tailwind, Storybook, UI Components, Accessibility (WCAG), Redux\n> Backend & Data: Node.js, .NET, Express-style APIs, SQL, MongoDB\n> Additional Languages: C#, C, C++, Python, Matlab\n> Product Design & DX: Design Systems, Figma token mapping, theming, designer-dev handoff, Git, npm',
    enterUsage: "Usage: enter <scene-name> or 'enter -h'",
    enterAvailableScenesLabel: 'Available scene names:',
    enterUnknownScene: (sceneName: string) => `Unknown scene: ${sceneName}`,
    enteringScene: (sceneName: string) => `Entering ${sceneName}...`,
    commandNotFound: (command: string) => `Command not found: ${command}`,
    lsResponse: 'notes.txt  projects.md  workbench.log  duck.txt',
    files: {
      'notes.txt':
        '- Coding since 2016. Still not done.\n- Import job: 92% faster. Levenshtein fixed the team names.\n- Design tokens in Figma = tokens in code.',
      'projects.md':
        "# Projects\n- Dynamic Bookmarks: Chrome extension, bookmarks that follow a regex.\n- Arduino Simulator: for students learning the uc32 Basic U/I Shield.\n- Chesspernado: chess + tetris + plants vs zombies.\nTry 'enter ridge' for the one still being built.",
      'workbench.log':
        "Circuit blueprint needs: copper string, clock crystal, battery cell.\nRumour: the hobby house hands out spares. Run 'parts' for status.",
      'duck.txt': "The duck on the desk has heard every bug in this basement. Try 'duck'."
    },
    catUsage: "Usage: cat <file>. Try 'ls' first.",
    catMissing: (fileName: string) => `cat: ${fileName}: No such file (yet)`,
    partsStatus: (owned: number, total: number, hasCircuit: boolean) =>
      hasCircuit
        ? 'Circuit: ONLINE. The workbench iron is cold.'
        : `Spare parts: ${owned}/${total}. ${owned === total ? 'Go solder them at the workbench!' : 'Check the hobby house.'}`,
    duckResponse: "  __\n<(o )___\n ( ._> /\n  `---'   quack. (Explaining it out loud usually fixes it.)",
    sudoResponse: 'Nice try. This basement runs on curiosity, not root.',
    instruction: 'Hack the mainframe!',
    /**
     * After the true ending (#319): someone else types at the prompt. Kind and
     * curious, never menacing; nothing about who they are (that's #316).
     * Draft wording, for Danilo to sign off.
     */
    hello: {
      /** Typed at the prompt, letter by letter, before the player types anything. */
      knock: 'hello?',
      /** The answer to the hidden reply (`hello`, `hi`, `who are you`...), one line at a time. */
      answer: [
        'oh. you answered.',
        "i've been watching for a while. the street, the ship, the porch.",
        'you keep finding the edges of things. i wonder why.',
        "i'll be here."
      ]
    }
  },
  sparePart: {
    foundTitle: 'Spare part found!',
    foundHint: 'Something in the basement could use this.',
    replayTitle: 'Already have it',
    replayHint: 'Play for fun — this part is already in your pocket.',
    dismiss: 'Dismiss sticker',
    names: {
      'copper-string': 'Copper string',
      'battery-cell': 'Battery cell',
      'clock-crystal': 'Clock crystal'
    }
  },
  muayThai: {
    title: 'Muay Thai & Fitness',
    instruction: 'Strike when the marker crosses the hatched zone. Space, or tap the page or the bar.',
    heavyBag: 'Heavy bag. Tap the page around it, or the timing bar, when the marker is in the zone.',
    bagPrint: 'มวยไทย',
    timingBar: 'Timing bar',
    strikes: {
      jab: 'JAB',
      cross: 'CROSS',
      teep: 'TEEP',
      elbow: 'ELBOW',
      knee: 'KNEE',
      roundhouse: 'ROUNDHOUSE'
    },
    grades: {
      perfect: 'PERFECT!',
      clean: 'CLEAN',
      miss: 'WHIFF!'
    },
    comboLabel: (count: number, total: number) => `Combo ${count}/${total}`,
    best: (count: number) => `Best ${count}`,
    fullCombo: 'FULL COMBO!',
    marginNote: 'Breathe out on every strike. The bag never hits back.'
  },
  guitar: {
    title: 'Guitar',
    instruction: 'The letter plays that chord. I 9 0 pick G, B, high E. N M J pick low E, A, D.',
    stringsLabel: 'Guitar strings',
    stringLabel: (note: string, key: string) => `String ${key} (${note})`,
    mutedStringLabel: (key: string) => `String ${key}, muted`,
    gripsLabel: 'Chord shapes',
    gripLabel: (name: string, key: string) => `${name} chord, key ${key}`,
    grips: {
      g: 'G',
      a: 'Am',
      b: 'Bm',
      c: 'C',
      d: 'D',
      e: 'Em',
      f: 'F#°',
      open: 'Open'
    },
    boardLabel: (chord: string, palm: boolean, short: boolean) => {
      const touch = [palm ? 'palm muted' : '', short ? 'short strum' : ''].filter(Boolean).join(', ');
      return touch ? `${chord} shape, ${touch}` : `${chord} shape`;
    },
    strumDown: 'Strum',
    strumDownLabel: 'Strum down',
    strumUp: 'Up',
    strumUpLabel: 'Upstroke',
    palm: 'Palm',
    palmLabel: (on: boolean) => (on ? 'Palm mute on' : 'Palm mute off'),
    shortStrum: 'Short',
    shortLabel: (on: boolean) => (on ? 'Short strum on' : 'Short strum off'),
    position: 'Pos',
    positionLabel: (form: string) => (form ? `Position ${form}` : 'Position'),
    sketches: {
      campfire: 'Campfire',
      porch: 'Porch swing',
      soda: 'Soda shop',
      window: 'Night window',
      booth: 'Corner booth',
      truck: 'Truck bed'
    },
    riffHint: (chords: string) => `Strum ${chords}. Strumming the same chord twice is fine.`,
    sketchHint: (chords: string) => `Try ${chords}. A pencil sketch pays no spare part.`,
    sketchDone: 'Sketched!',
    nextSketch: 'Next sketch',
    extensionGroup: 'Color tones',
    extensionHint: '2 adds the 9th, 4 the 11th, 6 the 6th, and 7 the 7th.',
    extensionLabel: (tone: string, on: boolean) => (on ? `Color ${tone} on` : `Color ${tone}`),
    settingsLabel: 'Guitar settings',
    bassNote: 'Bass note',
    bassNoteHint: 'Play the lowest note when the chord changes.',
    homeKey: 'Key',
    homeKeyLabel: (key: string) => `Key ${key}`,
    riffProgress: (count: number, total: number) => `${count}/${total}`,
    riffDone: 'Nailed it!',
    marginNote:
      'Shift is the other fingering. Option flips major and minor. - and = move the whole key. P walks the neck. 2 4 6 7 color the chord. [ and ] change the sketch. Space strums. X palm-mutes. S shortens the strum. Picked notes ring until you strum.'
  },
  drawing: {
    title: 'Drawing',
    instruction: 'Doodle something, then sign it and pin it to the street.',
    keyboardHint: '[Arrows move • Space pen up/down • Shift faster • 1/2/3 tools]',
    canvasLabel: 'Drawing canvas',
    clear: 'Clear',
    toolGroupLabel: 'Drawing tool',
    tools: {
      thin: 'Fine pen',
      thick: 'Marker',
      eraser: 'Eraser'
    },
    pin: 'Sign & pin to street',
    unpin: 'Unpin',
    emptyCanvas: 'Draw something first!',
    pinnedTitle: 'Pinned!',
    pinnedBody: 'Look for it on the street.',
    pinnedPreview: 'On the street billboard:',
    signature: '— signed, a visitor',
    marginNote: 'Every sketchbook starts with a wobbly line.'
  },
  dancing: {
    title: 'Dancing',
    instruction: 'Watch the dancer, then repeat the moves. Arrows, WASD or the buttons.',
    startMessage: 'Press Start to dance!',
    countIn: 'Five, six, seven, eight…',
    watchMessage: 'Watch the moves…',
    turnMessage: 'Your turn!',
    successMessage: 'Nice moves! Next round…',
    gameOver: (cleared: number) =>
      cleared === 1 ? 'Missed a step! 1 round cleared.' : `Missed a step! ${cleared} rounds cleared.`,
    round: (round: number) => `Round ${round}`,
    best: (round: number) => `Best ${round}`,
    goal: (round: number) => `Clear round ${round}…`,
    dancerLabel: 'Stick-figure dancer',
    moves: {
      up: 'Up',
      right: 'Right',
      down: 'Down',
      left: 'Left'
    },
    moveButton: (move: string) => `Dance move ${move}`,
    marginNote: 'Nobody is watching. Dance anyway.'
  }
} as const;
