import {
  isAlarmSwitch,
  isPryable,
  isReadSwitch,
  isTerminalSwitch,
  PRYABLES,
  stepPry,
  type AlarmSwitch,
  type DeckSwitch,
  type Fixture,
  type Floor,
  type Opened,
  type Pry,
  type Pryable,
  type ReadSwitch,
  type TerminalSwitch
} from '@/game/core/realWorld';
import type { LabVent } from './buildVent';

/** Words the prompts and the touch button show, from the i18n messages. */
export interface PromptText {
  /** Under the crosshair, aiming at something loose / holding something (desktop, then touch). */
  promptPickUp: string;
  promptThrow: string;
  promptThrowTouch: string;
  /** On the deck, holding something: throwing it is a distraction (desktop, then touch). */
  promptThrowNoise: string;
  promptThrowNoiseTouch: string;
  /** Under the crosshair, on a grate (desktop, then touch). */
  promptPry: string;
  promptPryTouch: string;
  /** Under the crosshair, on a sleeping drone (desktop, then touch). */
  promptWake: string;
  promptWakeTouch: string;
  /** Under the crosshair, on the armoury's release button / the PA panel / the blaster (desktop, then touch). */
  promptRelease: string;
  promptReleaseTouch: string;
  promptHack: string;
  promptHackTouch: string;
  /** Under the crosshair, on an alarm panel (desktop, then touch). */
  promptHackAlarm: string;
  promptHackAlarmTouch: string;
  /** Under the crosshair, on a terminal (desktop, then touch). */
  promptTerminal: string;
  promptTerminalTouch: string;
  promptTake: string;
  /** Under the crosshair, on the pilot seat (#189): a stunned one in it to tip out (desktop, then touch), or free to sit in. */
  promptTip: string;
  promptTipTouch: string;
  promptSit: string;
  /** Upstairs, under the crosshair, on the landing's call panel (#232; desktop, then touch). */
  promptCallLift: string;
  promptCallLiftTouch: string;
  /** Upstairs, under the crosshair, on the corridor's breaker in the service chase (#263; desktop, then touch). */
  promptPullBreaker: string;
  promptPullBreakerTouch: string;
  /** Upstairs, under the crosshair, on the logger (#233). */
  promptReadLog: string;
  /** Upstairs, under the crosshair, on a page left open (#262): a journal, a notebook. */
  promptReadPage: string;
  /** Under the crosshair, on the lab door / the bolted grate / the service door / the armoury's door. */
  promptLocked: string;
  promptBolted: string;
  promptDronesOnly: string;
  promptStaffOnly: string;
  promptArmoury: string;
  /** Under the crosshair, on the lift lobby's call panel (#232): it wants a crew tag. */
  promptCrewOnly: string;
  /** Touch button labels. */
  grab: string;
  throw: string;
  pry: string;
  wake: string;
  press: string;
  hack: string;
  use: string;
  take: string;
  tip: string;
  sit: string;
  call: string;
  pull: string;
  read: string;
  /** With the blaster in hand, whenever there's nothing else to do. */
  fire: string;
}

/** What the crosshair offers. */
export type Prompt =
  | 'pickUp'
  | 'throw'
  | 'throwNoise'
  | 'pry'
  | 'wake'
  | 'release'
  | 'hack'
  | 'hackAlarm'
  | 'terminal'
  | 'take'
  | 'tip'
  | 'sit'
  | 'callLift'
  | 'pullBreaker'
  | 'readLog'
  | 'readPage'
  | 'locked'
  | 'bolted'
  | 'dronesOnly'
  | 'staffOnly'
  | 'armoury'
  | 'crewOnly'
  | null;

/**
 * Things worked by holding the action: the grates, waking a drone, the armoury's
 * release button, the PA panel, an alarm panel, a terminal, tipping a stunned
 * pilot out of its seat, calling the lift upstairs, pulling the corridor's breaker (#263).
 */
type Hold = Pryable | 'wake' | 'release' | 'pa' | 'alarm' | 'terminal' | 'tip' | 'call' | 'breaker';
const HOLDS: readonly Hold[] = [...PRYABLES, 'wake', 'release', 'pa', 'alarm', 'terminal', 'tip', 'call', 'breaker'];
/** The switches worked by a hold of their own name. */
const NAMED_HOLDS = ['release', 'pa', 'tip', 'call', 'breaker'] as const;
const namedHold = (what: DeckSwitch | Hold | null) => NAMED_HOLDS.find((each) => each === what) ?? null;

/** Whether the prompt is worked by holding the action (pry a grate, wake a drone, press, hack, use a terminal). */
export const isHoldPrompt = (prompt: Prompt) =>
  prompt === 'pry' ||
  prompt === 'wake' ||
  prompt === 'release' ||
  prompt === 'hack' ||
  prompt === 'hackAlarm' ||
  prompt === 'terminal' ||
  prompt === 'tip' ||
  prompt === 'callLift' ||
  prompt === 'pullBreaker';

const FIXTURE_PROMPT: Readonly<Record<Fixture, Prompt>> = {
  grate: 'pry',
  dropGrate: 'pry',
  peekGrate: 'bolted',
  door: 'locked',
  serviceDoor: 'dronesOnly',
  labDoor: 'staffOnly',
  armoury: 'armoury',
  callPanel: 'crewOnly'
};

/**
 * How long holding takes, past the grates' own: waking a drone, pressing the
 * release, hijacking the PA, hacking an alarm panel, logging in at a terminal,
 * heaving a stunned pilot out of its seat.
 */
const HOLD_SECONDS: Partial<Record<Hold, number>> = {
  wake: 0.6,
  release: 1,
  pa: 1,
  alarm: 2,
  terminal: 1,
  tip: 1,
  call: 0.6,
  breaker: 0.8
};
/** What each deck switch's prompt is. */
const SWITCH_PROMPT: Readonly<Record<Exclude<DeckSwitch, AlarmSwitch | TerminalSwitch | ReadSwitch>, Prompt>> = {
  release: 'release',
  pa: 'hack',
  blaster: 'take',
  tip: 'tip',
  seat: 'sit',
  call: 'callLift',
  logger: 'readLog',
  breaker: 'pullBreaker'
};
const switchPrompt = (what: DeckSwitch): Prompt => {
  if (isAlarmSwitch(what)) return 'hackAlarm';
  if (isTerminalSwitch(what)) return 'terminal';
  return isReadSwitch(what) ? 'readPage' : SWITCH_PROMPT[what];
};
/** The hold that works `what`, if it's worked by holding (not the blaster, or the seat: those are a click). */
const switchHold = (what: DeckSwitch | null): Hold | null => {
  if (isAlarmSwitch(what)) return 'alarm';
  if (isTerminalSwitch(what)) return 'terminal';
  return namedHold(what);
};

/** The switches worked with a click (the touch button's tap), by their prompt. */
const CLICKS: Partial<Record<Exclude<Prompt, null>, DeckSwitch>> = { take: 'blaster', sit: 'seat', readLog: 'logger' };

/** What a click works under prompt `shown`, if a click works it: a page (#262) is whichever is `aimed` at. */
const clickFor = (shown: Prompt, aimed: DeckSwitch | null): DeckSwitch | null => {
  if (shown === 'readPage') return isReadSwitch(aimed) ? aimed : null;
  return (shown && CLICKS[shown]) ?? null;
};

/** What's under the crosshair this frame. */
export interface Aim {
  /** Loose things' prompt (hands free), if any; and whether one is held. */
  loose: Prompt;
  holdingLoose: boolean;
  fixture: Fixture | null;
  /** A sleeping drone's dock. */
  dock: number | null;
  /** A switch on the deck that still does something. */
  deckSwitch: DeckSwitch | null;
  /** The blaster's in hand: with nothing else to do, the touch button fires it. */
  armed: boolean;
}

export interface Fixtures {
  /** Which grates are off and whether the service door is open. */
  readonly opened: Opened;
  /** The prompt showing now. */
  readonly prompt: Prompt;
  /** The touch action button (its press and release are wired by the caller). */
  readonly action: HTMLButtonElement;
  /** Show what the crosshair offers. */
  aim(aim: Aim): void;
  /** Pressing the action: true if it was taken (a hold started, or the blaster taken); false, armed, fires. */
  press(): boolean;
  letGo(): void;
  /** Work a held grate or drone along; show it give. */
  step(dt: number): void;
  /** The service door opened (a drone went through it). */
  openDoor(): void;
  /** The locked door unlocked from a terminal (`open`), or locked again (#202). */
  setDoorUnlocked(open: boolean): void;
  /** The armoury's door opened by its release button (`open`), or locked again on a Try again (#212). */
  setArmouryOpen(open: boolean): void;
  /** Upstairs (#232): the lab's door opened by the drone, and the floor where the lift's doors stand open. */
  setLift(labDoor: boolean, open: Floor | null): void;
  /** How far the PA panel's hijacking has got, 0..1. */
  readonly hacking: number;
  /** The alarm panel being hacked and how far it's got (0..1), if any. */
  readonly alarmHacking: { what: AlarmSwitch; progress: number } | null;
  /** The terminal being logged into and how far it's got (0..1), if any. */
  readonly terminalLogin: { what: TerminalSwitch; progress: number } | null;
  dispose(): void;
}

export interface FixtureHooks {
  /** A drone woke on `dock`. */
  onWake(dock: number): void;
  /** A switch on the deck worked: held to the end, or the blaster taken. */
  onSwitch(what: DeckSwitch): void;
}

/**
 * The crosshair's prompt, the touch action button, and holding to work
 * things (#145): prying the vent's grates off, waking a cleaning drone.
 */
export function createFixtures(
  host: HTMLElement,
  text: PromptText,
  isTouch: boolean,
  vent: LabVent | null,
  hooks: FixtureHooks
): Fixtures {
  const prompt = document.createElement('p');
  prompt.className =
    'pointer-events-none absolute left-1/2 top-[calc(50%+22px)] hidden -translate-x-1/2 whitespace-nowrap text-xs text-white [text-shadow:0_1px_2px_#000]';
  // How far a hold has got, under the prompt.
  const bar = document.createElement('div');
  bar.className =
    'pointer-events-none absolute left-1/2 top-[calc(50%+42px)] hidden h-1.5 w-24 -translate-x-1/2 overflow-hidden rounded-full border border-[#0b0e1c] bg-white/30';
  const fill = document.createElement('div');
  fill.className = 'h-full origin-left bg-[#ffd36e]';
  fill.style.transform = 'scaleX(0)';
  bar.append(fill);
  const action = document.createElement('button');
  action.type = 'button';
  action.className =
    'absolute bottom-[max(5rem,env(safe-area-inset-bottom))] right-6 hidden h-20 w-20 rounded-full border-[3px] border-[#0b0e1c] bg-[#ff9fbf] text-sm font-bold uppercase text-[#0b0e1c]';
  host.append(prompt, bar, action);

  /**
   * Each prompt's words, and its touch button if it's something to do. On
   * touch the button says it all, unless there's no button or a hold needs
   * telling.
   */
  const words: Record<Exclude<Prompt, null> | 'none', { text: string; button: string; textOnTouch: boolean }> = {
    none: { text: '', button: '', textOnTouch: false },
    pickUp: { text: text.promptPickUp, button: text.grab, textOnTouch: false },
    throw: { text: isTouch ? text.promptThrowTouch : text.promptThrow, button: text.throw, textOnTouch: true },
    throwNoise: {
      text: isTouch ? text.promptThrowNoiseTouch : text.promptThrowNoise,
      button: text.throw,
      textOnTouch: true
    },
    pry: { text: isTouch ? text.promptPryTouch : text.promptPry, button: text.pry, textOnTouch: true },
    wake: { text: isTouch ? text.promptWakeTouch : text.promptWake, button: text.wake, textOnTouch: true },
    release: {
      text: isTouch ? text.promptReleaseTouch : text.promptRelease,
      button: text.press,
      textOnTouch: true
    },
    hack: { text: isTouch ? text.promptHackTouch : text.promptHack, button: text.hack, textOnTouch: true },
    hackAlarm: {
      text: isTouch ? text.promptHackAlarmTouch : text.promptHackAlarm,
      button: text.hack,
      textOnTouch: true
    },
    terminal: {
      text: isTouch ? text.promptTerminalTouch : text.promptTerminal,
      button: text.use,
      textOnTouch: true
    },
    take: { text: text.promptTake, button: text.take, textOnTouch: false },
    tip: { text: isTouch ? text.promptTipTouch : text.promptTip, button: text.tip, textOnTouch: true },
    sit: { text: text.promptSit, button: text.sit, textOnTouch: false },
    callLift: {
      text: isTouch ? text.promptCallLiftTouch : text.promptCallLift,
      button: text.call,
      textOnTouch: true
    },
    pullBreaker: {
      text: isTouch ? text.promptPullBreakerTouch : text.promptPullBreaker,
      button: text.pull,
      textOnTouch: true
    },
    readLog: { text: text.promptReadLog, button: text.read, textOnTouch: false },
    readPage: { text: text.promptReadPage, button: text.read, textOnTouch: false },
    locked: { text: text.promptLocked, button: '', textOnTouch: true },
    bolted: { text: text.promptBolted, button: '', textOnTouch: true },
    dronesOnly: { text: text.promptDronesOnly, button: '', textOnTouch: true },
    staffOnly: { text: text.promptStaffOnly, button: '', textOnTouch: true },
    armoury: { text: text.promptArmoury, button: '', textOnTouch: true },
    crewOnly: { text: text.promptCrewOnly, button: '', textOnTouch: true }
  };

  const holds: Record<Hold, Pry> = {
    grate: { progress: 0, open: false },
    dropGrate: { progress: 0, open: false },
    wake: { progress: 0, open: false },
    release: { progress: 0, open: false },
    pa: { progress: 0, open: false },
    alarm: { progress: 0, open: false },
    terminal: { progress: 0, open: false },
    tip: { progress: 0, open: false },
    call: { progress: 0, open: false },
    breaker: { progress: 0, open: false }
  };
  const opened: { -readonly [K in keyof Opened]-?: Opened[K] } = {
    grate: false,
    dropGrate: false,
    serviceDoor: false,
    lockedDoor: false,
    armoury: false,
    labDoor: false,
    lift: null
  };
  let shown: Prompt = null;
  let shownArmed = false;
  let aimed: Hold | null = null;
  let aimedDock: number | null = null;
  let aimedSwitch: DeckSwitch | null = null;
  let holding: Hold | null = null;
  let holdingDock: number | null = null;
  /** The alarm panel being hacked: the one hold shared by every panel. */
  let holdingAlarm: AlarmSwitch | null = null;
  /** The terminal being logged into: the one hold shared by every terminal. */
  let holdingTerminal: TerminalSwitch | null = null;

  /** The touch button's label: armed, it fires whenever there's nothing else it does. */
  const buttonFor = (entry: (typeof words)['none'], armed: boolean) => entry.button || (armed ? text.fire : '');

  const show = (next: Prompt, armed: boolean) => {
    if (next === shown && armed === shownArmed) return;
    shown = next;
    shownArmed = armed;
    const entry = words[next ?? 'none'];
    const button = buttonFor(entry, armed);
    prompt.textContent = entry.text;
    action.textContent = button;
    prompt.classList.toggle('hidden', !entry.text || (isTouch && !entry.textOnTouch));
    action.classList.toggle('hidden', !isTouch || !button);
    if (!isHoldPrompt(next)) holding = null;
  };

  /** A switch worked: ready to work again whenever the deck has a use for it (the PA, after the break; the next panel). */
  const switched = (hold: Exclude<Hold, Pryable | 'wake'>) => {
    holds[hold] = { progress: 0, open: false };
    let what: DeckSwitch | null = namedHold(hold);
    if (hold === 'alarm') [what, holdingAlarm] = [holdingAlarm, null];
    if (hold === 'terminal') [what, holdingTerminal] = [holdingTerminal, null];
    if (what) hooks.onSwitch(what);
  };
  /** Something worked loose: a grate comes off, a drone wakes, a switch is worked. */
  const done = (hold: Hold) => {
    holding = null;
    if (hold === 'wake') {
      // Ready to wake the other drone (#232), once there's one to wake.
      holds.wake = { progress: 0, open: false };
      if (holdingDock !== null) hooks.onWake(holdingDock);
      return;
    }
    if (hold !== 'grate' && hold !== 'dropGrate') return switched(hold);
    opened[hold] = true;
    vent?.open(hold);
  };
  const stepHold = (hold: Hold, dt: number) => {
    const was = holds[hold].open;
    holds[hold] = stepPry(holds[hold], holding === hold, dt, HOLD_SECONDS[hold]);
    if (hold === 'grate' || hold === 'dropGrate') vent?.setPry(hold, holds[hold].progress);
    if (holds[hold].open && !was) done(hold);
  };
  /** What the crosshair offers: loose things first, then a grate, a drone or a switch, then whatever else is there. */
  const choose = ({ loose, holdingLoose, fixture }: Aim, pry: Pryable | null): Prompt => {
    // Holding something up to a grate or a switch: working it wins (crawling in puts it down anyway).
    if (loose && !(holdingLoose && (pry || aimedSwitch))) return loose;
    if (aimed === 'wake') return 'wake';
    if (aimedSwitch) return switchPrompt(aimedSwitch);
    return fixture ? FIXTURE_PROMPT[fixture] : null;
  };

  return {
    opened,
    get prompt() {
      return shown;
    },
    action,
    aim(next) {
      const pry = isPryable(next.fixture) ? next.fixture : null;
      aimedDock = next.dock;
      aimedSwitch = next.deckSwitch;
      aimed = pry ?? (next.dock !== null && !holds.wake.open ? 'wake' : switchHold(next.deckSwitch));
      show(choose(next, pry), next.armed);
    },
    press() {
      const click = clickFor(shown, aimedSwitch);
      if (click) {
        hooks.onSwitch(click);
        return true;
      }
      if (!isHoldPrompt(shown)) return false;
      holding = aimed;
      holdingDock = aimedDock;
      if (isAlarmSwitch(aimedSwitch)) {
        // Another panel than the one half-hacked: start it from scratch.
        if (aimedSwitch !== holdingAlarm) holds.alarm = { progress: 0, open: false };
        holdingAlarm = aimedSwitch;
      }
      if (isTerminalSwitch(aimedSwitch)) {
        if (aimedSwitch !== holdingTerminal) holds.terminal = { progress: 0, open: false };
        holdingTerminal = aimedSwitch;
      }
      return true;
    },
    letGo() {
      holding = null;
    },
    step(dt) {
      for (const hold of HOLDS) stepHold(hold, dt);
      const progress = aimed ? holds[aimed].progress : 0;
      bar.classList.toggle('hidden', progress <= 0 || progress >= 1);
      fill.style.transform = `scaleX(${progress})`;
    },
    openDoor() {
      opened.serviceDoor = true;
    },
    setDoorUnlocked(open) {
      opened.lockedDoor = open;
    },
    setArmouryOpen(open) {
      opened.armoury = open;
    },
    setLift(labDoor, open) {
      opened.labDoor = labDoor;
      opened.lift = open;
    },
    get hacking() {
      return holds.pa.progress;
    },
    get alarmHacking() {
      return holdingAlarm && holds.alarm.progress > 0 ? { what: holdingAlarm, progress: holds.alarm.progress } : null;
    },
    get terminalLogin() {
      return holdingTerminal && holds.terminal.progress > 0
        ? { what: holdingTerminal, progress: holds.terminal.progress }
        : null;
    },
    dispose() {
      prompt.remove();
      bar.remove();
      action.remove();
    }
  };
}
