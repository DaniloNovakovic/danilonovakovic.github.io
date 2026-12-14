import { useState, useRef, useEffect } from 'react';
import { OverlayDialogFrame } from '@/game/overlays/OverlayDialogFrame';
import type { OverlayControllerProps } from '@/game/overlays/types';
import { useMessages } from '@/shared/i18n';
import { bridgeActions, bridgeStore, isItemOwned } from '@/game/bridge/store';
import { CIRCUIT_PART_IDS, countCircuitParts } from '@/game/core/console/content/circuitParts';
import { answerHelloHook, openHelloHook, type HelloHookState } from '@/game/core/console';
// Straight to the flag's module, not the homecoming barrel: that would pull its scene into this chunk.
import { hasBeenGreeted, hasTrueEnding, saveGreeted } from '@/game/homecoming/trueEnding';
import { executeDeveloperConsoleCommand } from './commands';
import { useTypedLines } from './useTypedLines';

/** The `hello?` (#319) waits a beat after the welcome, then types slowly, unsure. */
const KNOCK_PAUSE_MS = 1400;
const KNOCK_LETTER_MS = 160;

export default function CodingOverlay({ close, titleId, descriptionId }: OverlayControllerProps) {
  const messages = useMessages();
  const copy = messages.miniGames.coding;
  const [history, setHistory] = useState<string[]>([copy.welcome, copy.helpText]);
  const [input, setInput] = useState('');
  const bottomRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);
  const { typing, typeLines } = useTypedLines(setHistory);
  const [hello, setHello] = useState<HelloHookState>(() =>
    openHelloHook({ hasTrueEnding: hasTrueEnding(), greeted: hasBeenGreeted() })
  );

  useEffect(
    function knockAfterTheTrueEnding() {
      if (hello !== 'asking') return;
      typeLines([{ prefix: '> ', text: copy.hello.knock, pauseMs: KNOCK_PAUSE_MS, letterMs: KNOCK_LETTER_MS }]);
    },
    [hello, typeLines, copy.hello.knock]
  );

  useEffect(
    function refocusInputAfterTyping() {
      if (!typing) inputRef.current?.focus();
    },
    [typing]
  );

  useEffect(
    function scrollTerminalHistoryToBottom() {
      bottomRef.current?.scrollIntoView({ behavior: 'smooth' });
    },
    [history]
  );

  useEffect(function focusTerminalInputOnMount() {
    const raf = requestAnimationFrame(() => {
      inputRef.current?.focus();
    });
    return () => cancelAnimationFrame(raf);
  }, []);

  const handleCommand = (cmd: string) => {
    const heard = answerHelloHook(hello, cmd);
    if (heard.answered) {
      setHello(heard.state);
      saveGreeted();
      setHistory((prev) => [...prev, `> ${cmd}`]);
      typeLines(copy.hello.answer.map((text) => ({ text })));
      return;
    }

    const result = executeDeveloperConsoleCommand(cmd, copy, {
      enterScene: (sceneId) => bridgeActions.enterScene(sceneId),
      getCircuitStatus: () => ({
        ownedParts: countCircuitParts(bridgeStore.getState().inventory.ownedItemIds),
        totalParts: CIRCUIT_PART_IDS.length,
        hasCircuit: isItemOwned('circuit')
      })
    });

    if (result.clearHistory) {
      setHistory([]);
      return;
    }

    if (!result.responseLines?.length) {
      return;
    }

    setHistory((prev) => [...prev, `> ${cmd}`, ...(result.responseLines || [])]);
  };

  const onSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!input || typing) return;
    handleCommand(input);
    setInput('');
  };

  return (
    <OverlayDialogFrame
      title={messages.catalog.basement.games.name}
      description={messages.catalog.basement.games.description}
      close={close}
      titleId={titleId}
      descriptionId={descriptionId}
    >
      <div className="w-full flex flex-col items-center">
        <div className="w-full h-[250px] border-4 border-[#1a1a1a] shadow-[6px_6px_0px_0px_rgba(26,26,26,1)] bg-[#1a1a1a] text-[#33ff33] p-4 font-mono text-sm overflow-y-auto flex flex-col">
          {history.map((line, i) => (
            <div key={i} className="mb-1">
              {line}
            </div>
          ))}

          <form onSubmit={onSubmit} className="flex mt-2">
            <span className="mr-2">{'>'}</span>
            <input
              ref={inputRef}
              type="text"
              value={input}
              onChange={(e) => setInput(e.target.value)}
              disabled={typing}
              aria-busy={typing}
              className="bg-transparent outline-none flex-1 text-[#33ff33]"
              spellCheck={false}
            />
          </form>
          <div ref={bottomRef} />
        </div>
        <div className="mt-4 text-sm font-bold text-[#1a1a1a] opacity-60">{copy.instruction}</div>
      </div>
    </OverlayDialogFrame>
  );
}
