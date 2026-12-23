import { useState } from 'react';
import { sceneUiSurfaceCapturesPointer } from '@/game/sceneUi/registry';
import { ArrowLeft, BookOpen, Bug } from 'lucide-react';
import Game from './Game';
import { BackpackButton } from './BackpackButton';
import { useBackpackHotkey } from './useBackpack';
import { useHeaderJumpGuard } from './useHeaderJumpGuard';
import { bridgeActions, type ScreenCrack } from '@/game/bridge/store';
import { isSimulationBroken } from '@/game/core/console';
import { DEV_SWITCHER_OVERLAY_ID } from '@/game/overlays/overlayIds';
import { OverlayHost } from '@/game/overlays/OverlayHost';
import { SceneUiHost, SceneUiTouchControls } from '@/game/sceneUi/SceneUiHost';
import { Button, Card, Panel } from '@/shared/ui';
import type { InteractiveAppShellState } from './useInteractiveAppShell';
import { shellDamage } from './screenDestroyerShell';
import { ScreenDestroyerCard } from './ScreenDestroyerCard';
import { UnpluggedHandOff } from './UnpluggedHandOff';
import { HomecomingHandOff } from './HomecomingHandOff';
import { RealWorldTakeover } from './RealWorldTakeover';
import { devHome, requestFullscreenQuietly } from './realWorldBrowser';

interface InteractiveAppDefaultShellProps {
  shell: InteractiveAppShellState;
  onSwitchToStatic: () => void;
}

export function InteractiveAppDefaultShell({ shell, onSwitchToStatic }: InteractiveAppDefaultShellProps) {
  const {
    bridge,
    messages,
    contentRowRef,
    presentationMode,
    gameShellLayout,
    isGameInputBlocked,
    sceneHintText,
    shouldShowFooterHint,
    shouldShowSceneUiStatus,
    sceneHeaderChrome,
    enterScene,
    openOverlay,
    returnToOverworld,
    returnToScene
  } = shell;
  useBackpackHotkey(bridge);
  // Out of Bounds screen destroyer (#164): the card cracks and falls away (the header buttons with it),
  // then the screen shatters into black.
  const card = shellDamage(bridge.screenDamage);
  // Past the point of no return (the Debugging Tools are taken), there is no
  // switching back to the static portfolio; only a reload starts over.
  const noTurningBack = isSimulationBroken(bridge.inventory.ownedItemIds);
  // Woken into the real world (ADR-0007): shell-local, so a reload is the only reset.
  const [awake, setAwake] = useState(false);
  const headerRef = useHeaderJumpGuard(isGameInputBlocked, awake);
  // The footer hint is card chrome too: it goes with the card.
  const showFooter = shouldShowFooterHint && !card.cardGone;
  const wakeUp = () => {
    requestFullscreenQuietly();
    setAwake(true);
  };

  return (
    <div
      className="relative grid h-[100dvh] h-dvh w-full overflow-x-hidden bg-[#f4f1ea]"
      style={{
        gridTemplateRows: showFooter ? 'auto minmax(0, 1fr) auto' : 'auto minmax(0, 1fr)',
        gridTemplateColumns: `minmax(20px, 1fr) minmax(0, ${gameShellLayout.maxContentWidth}) minmax(20px, 1fr)`,
        rowGap: '0.75rem',
        columnGap: '0.75rem',
        paddingBlockStart: 'max(0.5rem, env(safe-area-inset-top, 0px))',
        paddingBlockEnd: 'max(0.75rem, env(safe-area-inset-bottom, 0px))'
      }}
    >
      <header ref={headerRef} className="col-start-2 row-start-1 min-w-0">
        <nav className="flex min-w-0 items-center justify-between gap-2" aria-label={messages.gameShell.controlsLabel}>
          <div
            className={`flex min-w-0 items-center gap-2 ${card.leftClassName}`}
            style={card.leftStyle}
            aria-hidden={card.cardGone || undefined}
            inert={card.cardGone || undefined}
          >
            {sceneHeaderChrome.left === 'back' ? (
              <Button
                variant="floating"
                size="sm"
                onClick={() => returnToScene(sceneHeaderChrome.targetSceneId)}
                className="sm:px-3 sm:py-1.5 sm:text-xs"
                aria-label={messages.gameShell[sceneHeaderChrome.ariaLabelKey]}
              >
                <ArrowLeft className="h-3.5 w-3.5" strokeWidth={2} aria-hidden />
                <span>{messages.gameShell.back}</span>
              </Button>
            ) : (
              import.meta.env.DEV && (
                <Button
                  variant="floating"
                  size="sm"
                  onClick={() => bridgeActions.openOverlay(DEV_SWITCHER_OVERLAY_ID)}
                  className="sm:px-3 sm:py-1.5 sm:text-xs"
                  aria-haspopup="dialog"
                  aria-expanded={bridge.activeOverlayId === DEV_SWITCHER_OVERLAY_ID}
                  aria-label={messages.gameShell.openDevSwitcher}
                >
                  <Bug className="h-3.5 w-3.5" strokeWidth={2} aria-hidden />
                  <span>{messages.gameShell.dev}</span>
                </Button>
              )
            )}
            <BackpackButton bridge={bridge} />
          </div>
          {!noTurningBack && <StaticModeButton onClick={onSwitchToStatic} labels={messages.gameShell} />}
        </nav>
      </header>

      <main ref={contentRowRef} className="col-start-2 row-start-2 flex min-h-0 min-w-0 items-center justify-center">
        <div
          data-testid="interactive-game-shell"
          className={`relative shrink-0 ${card.shellClassName} ${gameShellLayout.shellClassName}`}
          style={gameShellLayout.shellStyle}
        >
          {/* With the card gone the frame keeps its size (no resampled canvas), just not its ink. */}
          <div
            className={`relative w-full overflow-hidden rounded-lg border-4 ${card.frameClassName} ${gameShellLayout.frameClassName}`}
            style={gameShellLayout.frameStyle}
          >
            <div className="absolute inset-0">
              <div className="pointer-events-none absolute inset-0 z-[5] bg-[url('https://www.transparenttextures.com/patterns/felt.png')] opacity-[0.03]" />
              <Game
                onEnterScene={enterScene}
                onOpenOverlay={openOverlay}
                isPaused={isGameInputBlocked || awake}
                activeSceneId={bridge.activeSceneId}
                presentationMode={presentationMode}
                onReturnToOverworld={returnToOverworld}
                isScenePointerCaptured={sceneUiSurfaceCapturesPointer(bridge.sceneUi.panel?.id)}
                chrome={card.gameChrome}
              />
            </div>
          </div>
          {card.torn && <ScreenDestroyerCard cracks={bridge.screenDamage.cardCracks} gone={card.cardGone} />}
          <SceneUiHost placement="panel" />
        </div>
      </main>

      {showFooter && <ShellFooter showSceneUiStatus={shouldShowSceneUiStatus} hint={sceneHintText} />}

      <SceneUiTouchControls />

      <OverlayHost />

      <PastThePage
        blackout={card.blackout}
        awake={awake}
        onWakeUp={wakeUp}
        onGiveUp={() => {
          // Leaving the real world for the portfolio: don't carry the shattered glass over it.
          bridgeActions.mendScreen();
          onSwitchToStatic();
        }}
        cracks={bridge.screenDamage.cracks}
      />

      {bridge.loadingSceneId && (
        <div className="fixed inset-0 z-[60] flex items-center justify-center bg-black/40 p-4 backdrop-blur-sm">
          <Card tone="paper" className="px-5 py-4 text-center">
            <p className="text-xs font-bold uppercase tracking-[0.24em] text-[#1a1a1a]">
              {messages.gameShell.loadingScene}
            </p>
          </Card>
        </div>
      )}
    </div>
  );
}

function StaticModeButton({
  onClick,
  labels
}: {
  onClick: () => void;
  labels: { switchToStatic: string; staticMode: string; static: string };
}) {
  return (
    <Button
      variant="floating"
      size="sm"
      onClick={onClick}
      className="sm:px-3 sm:py-1.5 sm:text-xs"
      aria-label={labels.switchToStatic}
    >
      <BookOpen className="h-3.5 w-3.5" strokeWidth={2} aria-hidden />
      <span className="hidden sm:inline">{labels.staticMode}</span>
      <span className="sm:hidden">{labels.static}</span>
    </Button>
  );
}

function ShellFooter({ showSceneUiStatus, hint }: { showSceneUiStatus: boolean; hint: string | null }) {
  return (
    <footer className="col-start-2 row-start-3 min-w-0">
      <Panel className="mx-auto w-full max-w-lg bg-[#fbfbf9]/85 px-3 py-2 text-center opacity-80 backdrop-blur-sm transition-opacity hover:opacity-100 md:px-4">
        {showSceneUiStatus ? (
          <SceneUiHost placement="status" />
        ) : (
          <p className="text-[10px] font-bold uppercase leading-snug tracking-widest text-[#1a1a1a] md:text-xs">
            {hint}
          </p>
        )}
      </Panel>
    </footer>
  );
}

/** Dev only: `?rw=home` (which `?oob=home` leaves behind) wakes straight into the homecoming. */
const startsAtHome = () => import.meta.env.DEV && devHome(window.location.search);

/**
 * Out of Bounds (#164): the screen shattered into black, then (on Wake up) the
 * real world, and from its last story stop the homecoming (#318).
 */
function PastThePage({
  blackout,
  awake,
  onWakeUp,
  onGiveUp,
  cracks
}: {
  blackout: boolean;
  awake: boolean;
  onWakeUp: () => void;
  onGiveUp: () => void;
  cracks: readonly ScreenCrack[];
}) {
  const [home, setHome] = useState(false);
  // Read on waking, once `?oob=home` has left `rw=home` behind.
  if (awake && (home || startsAtHome())) return <HomecomingHandOff onHome={onGiveUp} />;
  if (awake) return <RealWorldTakeover onGiveUp={onGiveUp} onHomecoming={() => setHome(true)} />;
  return blackout ? <UnpluggedHandOff onWakeUp={onWakeUp} cracks={cracks} /> : null;
}
