import { describe, expect, it } from 'vitest';
import type { View } from './aim';
import {
  aimedSwitch,
  canPick,
  choiceStatus,
  hack,
  operate,
  shoot,
  startEscape,
  stepEscape,
  type Escape
} from './escape';
import { REAL_WORLD_EYE_HEIGHT, type CellCenter } from './labRoom';
import { CALM, SHIP_ALERT, type AlertLevel } from './shipAlert';
import { yawTowards } from './patrol';
import type { Guard } from './guardBehaviour';
import type { Noise } from './throwables';
import { DECK_ESCAPE as PLAN } from './shipDeck';

const DT = 1 / 30;
const NORTH = 0;

/** Inside the security post's corridor door, in the officer's eye as it watches that door from its desk. */
const IN_ITS_EYE = { x: 13.5, z: 36.5 };

const armed = (): Escape => ({ ...startEscape(PLAN), armed: true });
const level = (escape: Escape) => escape.shipAlert.level;
/** `escape` with the ship at `at`, its quiet spell just started. */
const onLevel = (escape: Escape, at: AlertLevel): Escape => ({ ...escape, shipAlert: { ...CALM, level: at } });
const officer = (escape: Escape) => escape.guards[1];
const panelAt = (id: string) => PLAN.alarm.panels.find((panel) => panel.id === id)!;

/** Danilo at `at`, looking `yaw` (level): a shot along it. */
const looking = (at: CellCenter, yaw: number): View => ({ x: at.x, y: REAL_WORLD_EYE_HEIGHT, z: at.z, yaw, pitch: 0 });

/** Step the deck `seconds` on with Danilo at `at` (null: off the deck), or until `until`. */
function run(escape: Escape, at: CellCenter | null, seconds: number, until?: (escape: Escape) => boolean) {
  let now = escape;
  for (let t = 0; t < seconds - 1e-9 && !now.caught && !until?.(now); t += DT) now = stepEscape(PLAN, now, at, DT);
  return now;
}

/** Fire one shot at nothing (up the corridor) from inside the post's door, in the officer's eye. */
const shotInFrontOfOfficer = (escape = armed()) => shoot(PLAN, escape, looking(IN_ITS_EYE, NORTH)).escape;

describe('a shot', () => {
  it('makes a big noise where Danilo stands, as loud as a can, and an alien that hears it comes to look', () => {
    // Up the corridor in the dark, out of everyone's sight; the officer hears it from its desk,
    // further off than a can would carry.
    const upTheCorridor = { x: 13, z: 30 };
    const { noise, escape } = shoot(PLAN, armed(), looking(upTheCorridor, NORTH));
    expect(noise).toMatchObject({ x: upTheCorridor.x, z: upTheCorridor.z });
    expect(noise!.reach).toBeGreaterThanOrEqual(10);
    expect(escape.guards.slice(0, 2).map(({ state }) => state)).toEqual(['patrol', 'patrol']);
    const heard = stepEscape(PLAN, escape, null, DT, [noise!]);
    // It turns to the bang first (#267), then walks over.
    expect(officer(heard).state).toBe('suspicious');
    expect(officer(heard).lead).toBe('noise');
    expect(officer(run(heard, null, 4, (now) => officer(now).state !== 'suspicious')).state).toBe('investigating');
  });
});

describe('an alien that saw Danilo shoot', () => {
  it('runs to the nearest alarm panel and sends the ship to alarm there, the panel and the shot remembered', () => {
    const witnessed = shotInFrontOfOfficer();
    expect(officer(witnessed).state).toBe('raising');
    expect(level(witnessed)).toBe('calm');
    const raised = run(witnessed, null, 20, (now) => level(now) !== 'calm');
    expect(level(raised)).toBe('alarm');
    const { stand } = panelAt('post');
    expect(Math.hypot(officer(raised).patrol.x - stand.x, officer(raised).patrol.z - stand.z)).toBeLessThan(0.6);
    expect(raised.shipAlert.source).toEqual({ cause: 'panel', id: 'post', spot: { floor: 'deck', at: stand } });
    expect(raised.shipAlert.lastSeen).toEqual({ floor: 'deck', at: IN_ITS_EYE });
    expect(raised.record.alarms).toBe(1);
    // Everyone free on the deck answers it (#267, #269): the researcher runs for the break room, the free officers
    // hunt towards where Danilo was seen.
    expect(raised.guards[0].state).toBe('sheltering');
    expect(raised.guards.find((guard) => guard.state === 'hunting')?.lookAt).toEqual(IN_ITS_EYE);
  });

  it('is stopped by stunning it on the way: no alarm', () => {
    let escape = run(shotInFrontOfOfficer(), IN_ITS_EYE, 1);
    expect(officer(escape).state).toBe('raising');
    // Two hits put an officer down.
    for (let shot = 0; shot < 2; shot++) {
      const { x, z } = officer(escape).patrol;
      const at = looking(IN_ITS_EYE, yawTowards(IN_ITS_EYE.x, IN_ITS_EYE.z, x, z));
      escape = shoot(PLAN, escape, { ...at, pitch: -0.15 }).escape;
    }
    expect(officer(escape).state).toBe('stunned');
    expect(level(run(escape, null, 20))).toBe('calm');
  });

  it('is stopped by hacking its panel first: it presses, nothing happens, and it goes searching', () => {
    const { stand } = panelAt('post');
    const atPanel = { ...looking(stand, NORTH), pitch: -0.1 };
    const calm = armed();
    expect(aimedSwitch(PLAN, calm, atPanel)).toBe('alarm:post');
    const hacked = operate(PLAN, calm, 'alarm:post');
    // Hacked: nothing left to do there.
    expect(aimedSwitch(PLAN, hacked, atPanel)).toBeNull();
    const after = run(shotInFrontOfOfficer(hacked), null, 20, (now) => officer(now).state !== 'raising');
    expect(officer(after).state).toBe('searching');
    expect(level(run(after, null, 10))).toBe('calm');
  });
});

describe('the ship on alarm', () => {
  /** On alarm, the officer having just raised it. */
  const raised = () => run(shotInFrontOfOfficer(), null, 20, (now) => level(now) !== 'calm');
  const { alarmQuietSeconds, alertQuietSeconds } = SHIP_ALERT;

  it('comes down to a search after a quiet spell, then to calm after a longer one: never straight to calm', () => {
    const quiet = run(raised(), null, alarmQuietSeconds - 1);
    expect(level(quiet)).toBe('alarm');
    const searching = run(quiet, null, 2);
    expect(level(searching)).toBe('alert');
    expect(searching.record.searches).toBe(1);
    expect(level(run(searching, null, alertQuietSeconds - 2))).toBe('alert');
    const calm = run(searching, null, alertQuietSeconds);
    expect(calm.shipAlert).toEqual(CALM);
    expect(calm.record).toMatchObject({ alarms: 1, searches: 1, standDowns: 1 });
  });

  it('holds while anyone can see Danilo: the officer staring at him keeps it on alarm', () => {
    // In the officer's eye at its desk, the ship on alarm: the officer would catch him, so he's armed (it draws).
    const watched = run(raised(), IN_ITS_EYE, alarmQuietSeconds + 5);
    expect(level(watched)).toBe('alarm');
    expect(watched.shipAlert.lastSeen?.floor).toBe('deck');
  });

  it('keeps going while there’s shooting: a shot starts the quiet spell over', () => {
    const halfway = run(raised(), null, alarmQuietSeconds / 2);
    // A shot at nothing, from somewhere nobody sees.
    const shot = shoot(PLAN, halfway, looking({ x: 20.75, z: 22.5 }, NORTH)).escape;
    expect(level(run(shot, null, alarmQuietSeconds - 1))).toBe('alarm');
    expect(level(run(shot, null, alarmQuietSeconds + 1))).toBe('alert');
  });

  it('raised again while searching goes straight back to alarm', () => {
    const again = run(shotInFrontOfOfficer(onLevel(armed(), 'alert')), null, 20, (now) => level(now) === 'alarm');
    expect(level(again)).toBe('alarm');
    expect(again.record.alarms).toBe(1);
  });

  it.each(['alarm', 'alert'] as const)(
    'refuses the break-time hack on %s: the PA panel’s screen shows it locked, and picking it does nothing',
    (at) => {
      /** At the galley sink, looking at the PA panel on the wall by it. */
      const atSink = { x: 3.7, y: REAL_WORLD_EYE_HEIGHT, z: 4.3, yaw: NORTH, pitch: -0.16 };
      const onHighAlert = onLevel(armed(), at);
      // Its screen still comes up: it says why.
      expect(aimedSwitch(PLAN, onHighAlert, atSink)).toBe('pa');
      const atScreen = operate(PLAN, onHighAlert, 'pa');
      expect(choiceStatus(atScreen, 'break')).toBe('off');
      expect(canPick(PLAN, atScreen, 'break')).toBe(false);
      expect(hack(PLAN, atScreen, 'break')).toBe(atScreen);
    }
  );

  it('sees further: the officer makes Danilo out up the corridor from its desk', () => {
    const upTheCorridor = { x: 13.5, z: 31.2 };
    const calm = run(armed(), upTheCorridor, 0.2);
    expect(officer(calm).alert).toBe(0);
    const onHighAlert = run(onLevel(armed(), 'alarm'), upTheCorridor, 0.2);
    expect(officer(onHighAlert).alert).toBeGreaterThan(0);
  });

  it('walks the rounds quicker: the researcher gets down the corridor to the grate sooner', () => {
    const secondsToGrate = (escape: Escape) => {
      let now = escape;
      let t = 0;
      for (; t < 60 && now.guards[0].patrol.z < 19; t += DT) now = stepEscape(PLAN, now, null, DT);
      return t;
    };
    const calm = secondsToGrate(armed());
    expect(secondsToGrate(onLevel(armed(), 'alarm'))).toBeLessThan(calm - 3);
  });
});

describe('a stunned alien, found', () => {
  /** The researcher stunned in the light inside the post's corridor door, where the officer at its desk sees it. */
  const bodyInThePost = (): Escape => {
    const escape = armed();
    const [researcher, ...rest] = escape.guards;
    const lying = {
      ...researcher,
      state: 'stunned' as const,
      hits: 1,
      patrol: { ...researcher.patrol, x: 13.5, z: 37, moving: false }
    };
    return { ...escape, guards: [lying, ...rest] };
  };
  const researcher = (escape: Escape) => escape.guards[0];

  it('is shaken awake by the one that finds it (about 5 s, kneeling), then both search; the ship goes to search, not alarm', () => {
    const found = run(bodyInThePost(), null, 5, (now) => officer(now).state === 'reviving');
    expect(officer(found).state).toBe('reviving');
    // Found, it's called in (#267): the ship goes to alert, the body the source.
    expect(level(found)).toBe('alert');
    expect(found.shipAlert.source).toMatchObject({ cause: 'body', id: 'alien:0' });
    expect(found.record.searches).toBe(1);
    // Over to it, then kneeling and shaking it.
    const kneeling = run(found, null, 15, (now) => {
      const { task } = officer(now);
      return task?.kind === 'revive' && task.shaken > 0;
    });
    const { patrol } = officer(kneeling);
    expect(Math.hypot(patrol.x - 13.5, patrol.z - 37)).toBeLessThan(1.3);
    expect(researcher(run(kneeling, null, 4.7)).state).toBe('stunned');
    const woken = run(kneeling, null, 5.3);
    expect(researcher(woken).state).toBe('searching');
    expect(researcher(woken).hits).toBe(0);
    expect(officer(woken).state).toBe('searching');
    expect(level(woken)).toBe('alert');
  });
});

/**
 * Whatever a new rule has an alien notice, one on a task finishes it: only a
 * stun (or catching Danilo) takes it off. Each new thing to notice joins
 * `DISTRACTIONS`; each new task joins `TASKS`.
 */
describe('an alien on a task', () => {
  /** The officer a step from the armoury's door (#212), facing it, the researcher lying stunned in front of it. */
  const busy = (state: 'raising' | 'reviving', task: Guard['task']): Escape => {
    const escape = armed();
    const [researcher, officer] = escape.guards;
    const lying = {
      ...researcher,
      state: 'stunned' as const,
      hits: 1,
      patrol: { ...researcher.patrol, x: 16.4, z: 38.2, moving: false }
    };
    const patrol = { ...officer.patrol, x: 15.4, z: 37.5, yaw: -Math.PI / 2, moving: false };
    return { ...escape, guards: [lying, { ...officer, state, alert: 1, patrol, task }] };
  };

  const TASKS = {
    'running for the panel': () =>
      busy('raising', { kind: 'raise', panel: 0, way: [panelAt('post').stand], pressed: 0, seen: IN_ITS_EYE }),
    'kneeling by a body': () => busy('reviving', { kind: 'revive', body: 0, way: [], shaken: 1 })
  };

  const DISTRACTIONS: Record<string, (escape: Escape) => { escape: Escape; noises?: Noise[] }> = {
    'a body in view': (escape) => ({ escape }),
    'the armoury standing open': (escape) => ({ escape: { ...escape, cageOpen: true, cageSeen: [false, false] } }),
    'a noise at its feet': (escape) => ({ escape, noises: [{ x: 15.4, z: 38.5, reach: 6 }] }),
    'the break called over the PA': (escape) => ({ escape: hack(PLAN, operate(PLAN, escape, 'pa'), 'break') })
  };

  for (const [task, start] of Object.entries(TASKS))
    for (const [distraction, add] of Object.entries(DISTRACTIONS))
      it(`keeps ${task}, past ${distraction}`, () => {
        const { escape, noises = [] } = add(start());
        const kind = officer(escape).task?.kind;
        let now = stepEscape(PLAN, escape, null, DT, noises);
        for (let t = DT; t < 0.3; t += DT) now = stepEscape(PLAN, now, null, DT);
        expect(officer(now).task?.kind).toBe(kind);
        expect(officer(now).state).toBe(officer(escape).state);
      });
});
