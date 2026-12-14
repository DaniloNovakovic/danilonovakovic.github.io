import { useEffect, useRef, useState } from 'react';
import type { RealWorldHandle, RealWorldOptions } from '@/game/realWorld';
import type { FlightCallbacks, FlightHandle, ShipOutcome, StageResults } from '@/game/realWorld/flight';
import { getMessages } from '@/shared/i18n';
import {
  devFlightOptions,
  devOptions,
  devStage,
  exitFullscreenQuietly,
  hasWebGL,
  requestFullscreenQuietly
} from './realWorldBrowser';

/** Which stage of the real world is running (ADR-0007, Act 5): the ship, then the flight home. */
type Stage = 'ship' | 'flight';
type Status = 'loading' | 'running' | 'paused' | 'caught' | 'results' | 'earthInView' | 'noWebGL' | 'loadFailed';

const HINT_MS = 6000;

const devStart = (): RealWorldOptions =>
  import.meta.env.DEV ? devOptions(window.location.search, !!navigator.webdriver) : {};

/** Dev only: how a flight started without the ship flies (`&fled=1`: the crew fled). */
const devFlight = () => (import.meta.env.DEV ? devFlightOptions(window.location.search) : {});

/** Downed in the flight, the gentler fire is offered (#279), unless it's already on. */
const gentlerLabel = (stage: Stage, gentle: boolean, label: string) =>
  stage === 'flight' && !gentle && !devFlight().gentle ? label : undefined;

const firstStage = (): Stage => (import.meta.env.DEV ? devStage(window.location.search) : 'ship');

/** The flight home's own chunk: prefetched as Danilo sits in the pilot seat, booted once the ship is gone. */
const loadFlight = () => import('@/game/realWorld/flight');

const isTouchScreen = () => typeof matchMedia === 'function' && matchMedia('(pointer: coarse)').matches;

type RealWorldText = ReturnType<typeof getMessages>['gameShell']['realWorld'];

/** How to move, for the stage and the screen: walk and look on the ship, steer in the flight. */
function hintFor(stage: Stage, text: RealWorldText) {
  const touch = isTouchScreen();
  if (stage === 'flight') return touch ? text.flight.hintTouch : text.flight.hintKeys;
  return touch ? text.hintTouch : text.hintMouse;
}

/** Crosshair on the ship (hidden at a screen, #202), plus a few seconds of how-to-move. */
function RunningHud({ hint, crosshair }: { hint: string; crosshair: boolean }) {
  const [showHint, setShowHint] = useState(true);
  useEffect(() => {
    const timer = setTimeout(() => setShowHint(false), HINT_MS);
    return () => clearTimeout(timer);
  }, []);
  return (
    <>
      {crosshair && (
        <div
          aria-hidden="true"
          className="pointer-events-none absolute left-1/2 top-1/2 h-3.5 w-3.5 group-has-[[data-at-screen]]/rw:hidden -translate-x-1/2 -translate-y-1/2 before:absolute before:left-[6px] before:top-0 before:h-3.5 before:w-0.5 before:bg-white before:shadow-[0_0_0_1px_#000] after:absolute after:left-0 after:top-[6px] after:h-0.5 after:w-3.5 after:bg-white after:shadow-[0_0_0_1px_#000]"
        />
      )}
      {showHint && (
        <p className="pointer-events-none absolute left-1/2 top-[max(1rem,env(safe-area-inset-top))] -translate-x-1/2 whitespace-nowrap text-xs text-white [text-shadow:0_1px_2px_#000]">
          {hint}
        </p>
      )}
    </>
  );
}

interface CardProps {
  message: string;
  /** Lines under the message (a stage's stats, #280). */
  lines?: readonly string[];
  action?: string;
  onAction?: () => void;
  /** A quieter second choice under the button (the flight's gentler fire, #279). */
  secondary?: string;
  onSecondary?: () => void;
  dim?: boolean;
  alert?: boolean;
}

/** A line of text over the black, with at most one button (focused), and maybe a quieter second one. */
function Card({ message, lines, action, onAction, secondary, onSecondary, dim = false, alert = false }: CardProps) {
  const button = useRef<HTMLButtonElement>(null);
  useEffect(() => button.current?.focus(), []);
  return (
    <div
      role={alert ? 'alert' : undefined}
      className={`absolute inset-0 flex flex-col items-center justify-center gap-4 px-4 text-center ${dim ? 'bg-[#050505]/70' : ''}`}
    >
      <p className="max-w-md">{message}</p>
      {lines && (
        <ul className="flex flex-col gap-1 text-sm">
          {lines.map((line) => (
            <li key={line}>{line}</li>
          ))}
        </ul>
      )}
      {action && (
        <button
          ref={button}
          type="button"
          onClick={onAction}
          className="rounded border-2 border-[#d8d4ca] px-4 py-2 text-sm font-bold uppercase tracking-wider hover:bg-[#d8d4ca] hover:text-[#050505] focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-[#d8d4ca]"
        >
          {action}
        </button>
      )}
      {secondary && (
        <button
          type="button"
          onClick={onSecondary}
          className="text-xs underline underline-offset-4 hover:text-white focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-[#d8d4ca]"
        >
          {secondary}
        </button>
      )}
    </div>
  );
}

/** The cards whose only way on is back to the portfolio: no WebGL, a failed load. */
function WayBackCard({ status, onGiveUp }: { status: Status; onGiveUp: () => void }) {
  const text = getMessages().gameShell.realWorld;
  const messages: Partial<Record<Status, string>> = {
    noWebGL: text.noWebGL,
    loadFailed: text.loadFailed
  };
  const message = messages[status];
  if (!message) return null;
  return <Card alert message={message} action={text.back} onAction={onGiveUp} />;
}

/** The flight's story stop (#317): the dive home ends on warm white, and it holds there. Only the way back, quietly. */
function EarthInView({ onGiveUp }: { onGiveUp: () => void }) {
  const text = getMessages().gameShell.realWorld;
  return (
    <div data-testid="earth-in-view" className="absolute inset-0 flex items-end justify-center bg-[#fbf3e4] pb-8">
      <button
        type="button"
        onClick={onGiveUp}
        className="text-xs text-[#1a1a1a]/60 underline underline-offset-4 hover:text-[#1a1a1a] focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-[#1a1a1a]"
      >
        {text.back}
      </button>
    </div>
  );
}

/** Back to fullscreen, and the flight on to its next stage (#280). */
function flyOnIn(flight: FlightHandle | null) {
  requestFullscreenQuietly();
  flight?.nextStage();
}

/** What the flight tells the takeover: paused, downed, a stage's results (#280), the story stop. */
function flightCallbacks(
  onPausedChange: (paused: boolean) => void,
  setStatus: (status: Status) => void,
  setResults: (results: StageResults | null) => void
): FlightCallbacks {
  return {
    onPausedChange,
    onDowned: () => setStatus('caught'),
    onStoryStop: () => setStatus('earthInView'),
    onStageCleared(done) {
      setResults(done);
      setStatus('results');
    }
  };
}

/** A stage's results card in the flight (#280): its stats, no score, and the way on to the next stage. None without results. */
function ResultsCard({ results, onFlyOn }: { results: StageResults | null; onFlyOn: () => void }) {
  const text = getMessages().gameShell.realWorld.flight;
  if (!results) return null;
  const { stats } = results;
  return (
    <Card
      message={text.stageCleared(text.stages[results.stage])}
      lines={[text.knockOuts(stats.knockOuts), text.hitsTaken(stats.hits), text.weaponsFound(stats.weaponsFound)]}
      action={text.flyOn(text.stages[results.next])}
      onAction={onFlyOn}
      dim
    />
  );
}

/**
 * Out of Bounds Act 4 (ADR-0007): the real world takes the whole viewport. The
 * Three.js chunk loads here and only here. No exit UI while playing: `Esc`
 * pauses, a reload starts over. The way back is for when the real world can't
 * run at all, or once you've reached a story stop, the end for now.
 *
 * Two stages (Act 5): sitting in the pilot seat disposes the ship and boots
 * the flight home, handing it the ship's outcome. One boot owns the GPU at a time.
 */
export function RealWorldTakeover({ onGiveUp }: { onGiveUp: () => void }) {
  const text = getMessages().gameShell.realWorld;
  const host = useRef<HTMLDivElement>(null);
  const handle = useRef<RealWorldHandle | FlightHandle | null>(null);
  const [status, setStatus] = useState<Status>(() => (hasWebGL() ? 'loading' : 'noWebGL'));
  const [stage, setStage] = useState<Stage>(firstStage);
  /** What the ship handed the flight at the pilot seat: takeover state, not the store. */
  const outcome = useRef<ShipOutcome | undefined>(undefined);
  /** The flight's stage just done (#280), for its results card. */
  const [results, setResults] = useState<StageResults | null>(null);
  const canRun = status !== 'noWebGL';

  useEffect(() => {
    const element = host.current;
    if (!element || !canRun) return;
    let cancelled = false;
    const onPausedChange = (paused: boolean) => setStatus(paused ? 'paused' : 'running');
    const boot = async () => {
      switch (stage) {
        case 'ship': {
          const { bootRealWorld } = await import('@/game/realWorld');
          if (cancelled) return;
          handle.current = bootRealWorld(
            element,
            {
              onPausedChange,
              onCaught: () => setStatus('caught'),
              onReachingStoryStop: () => void loadFlight().catch(() => {}),
              onStoryStop: (_pilotSeat, handedOver) => {
                outcome.current = handedOver;
                setStatus('loading');
                setStage('flight');
              }
            },
            getMessages().gameShell.realWorld,
            devStart()
          );
          break;
        }
        case 'flight': {
          const { bootFlightHome } = await loadFlight();
          if (cancelled) return;
          handle.current = bootFlightHome(element, flightCallbacks(onPausedChange, setStatus, setResults), {
            outcome: outcome.current,
            ...devFlight()
          });
          break;
        }
      }
      setStatus((current) => (current === 'loading' ? 'running' : current));
    };
    boot().catch(() => {
      if (!cancelled) setStatus('loadFailed');
    });
    // A stage change disposes the one running before the next boots.
    return () => {
      cancelled = true;
      handle.current?.dispose();
      handle.current = null;
    };
  }, [canRun, stage]);

  const resume = () => {
    requestFullscreenQuietly();
    handle.current?.resume();
  };
  /** The flight's gentler fire (#279): once asked for on a Try again, it stays on. */
  const [gentle, setGentle] = useState(false);
  /** Try again; `gentler` turns the flight's gentler fire on from now on. */
  const tryAgain = (gentler = false) => {
    requestFullscreenQuietly();
    if (gentler) setGentle(true);
    (handle.current as FlightHandle | null)?.retry(gentler || undefined);
    setStatus('running');
  };
  /** A results card read (#280): the next stage. */
  const flyOn = () => {
    flyOnIn(handle.current as FlightHandle | null);
    setResults(null);
    setStatus('running');
  };
  const giveUp = () => {
    exitFullscreenQuietly();
    onGiveUp();
  };

  return (
    <div
      role="application"
      aria-label={text.label}
      data-testid="real-world"
      className="group/rw fixed inset-0 z-[90] select-none overflow-hidden bg-[#050505] font-mono text-[#d8d4ca]"
    >
      <div ref={host} className="absolute inset-0" />

      {status === 'running' && <RunningHud key={stage} crosshair={stage === 'ship'} hint={hintFor(stage, text)} />}
      {status === 'loading' && <Card message={text.loading} />}
      {status === 'paused' && <Card message={text.paused} action={text.keepGoing} onAction={resume} dim />}
      {status === 'caught' && (
        <Card
          alert
          message={stage === 'ship' ? text.caught : text.flight.downed}
          action={text.tryAgain}
          onAction={() => tryAgain()}
          secondary={gentlerLabel(stage, gentle, text.flight.tryGentler)}
          onSecondary={() => tryAgain(true)}
          dim
        />
      )}
      {/* A stage's results (#280): up from onStageCleared until it's read. */}
      <ResultsCard results={results} onFlyOn={flyOn} />
      {status === 'earthInView' && <EarthInView onGiveUp={giveUp} />}
      <WayBackCard status={status} onGiveUp={giveUp} />
    </div>
  );
}
