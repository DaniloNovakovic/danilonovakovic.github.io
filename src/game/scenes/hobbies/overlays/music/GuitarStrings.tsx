import { useCallback } from 'react';
import { OverlayDialogFrame } from '@/game/overlays/OverlayDialogFrame';
import type { OverlayControllerProps } from '@/game/overlays/types';
import { useMessages, type Messages } from '@/shared/i18n';
import { useOverlayKeys } from '@/shared/hooks/useOverlayKeys';
import { Panel } from '@/shared/ui';
import { SparePartSticker } from '../shared/SparePartSticker';
import { useSparePartReward } from '../shared/useSparePartReward';
import { hobbyBoardClass } from '../shared/hobbyStyles';
import {
  CHORD_GRIPS,
  PICK_ROWS,
  STRING_PICKS,
  chordName,
  gripById,
  gripForLetter,
  rootLetter,
  homeCapo,
  noteLabel,
  pickForKey,
  stepHomeKey,
  type ChordColor,
  type GripId,
  type Voicing
} from './grips';
import { fretsForPosition, positionForm } from './caged';
import { chordLabel, playedFrets } from './extensions';
import { GripBar, inkKeyClass } from './GripBar';
import { GuitarSettings } from './GuitarSettings';
import { RiffNote } from './RiffNote';
import { StringBoard } from './StringBoard';
import { GUITAR_STRINGS, useGuitarSynth, type GuitarStringSpec, type StrumDirection } from './useGuitarSynth';
import { useChordHand, useSketchProgress, useStringMotion, useStrumModes } from './useGuitarHands';

function chordQuality(id: GripId, shown: ChordColor) {
  if (id === 'open') return 'major' as const;
  const grip = gripById(id);
  return shown === 'alt' ? grip.altQuality : grip.scaleQuality;
}

function pickCopy<T>(rewarded: boolean, prize: T, sketch: T): T {
  return rewarded ? prize : sketch;
}

function freshKey(handler: (event: KeyboardEvent) => void) {
  return (event: KeyboardEvent) => {
    if (event.repeat) return;
    handler(event);
  };
}

type GuitarCopy = Messages['miniGames']['guitar'];
type KeyHandler = (event: KeyboardEvent) => void;

/** The same handler on a key and its capital (Shift held). */
const bothCases = (key: string, handler: KeyHandler): [string, KeyHandler][] => [
  [key, handler],
  [key.toUpperCase(), handler]
];

const specForString = (number: number) => GUITAR_STRINGS.find((string) => string.number === number);

/** Each pick key plays its string. */
function pickKeys(playString: (spec: GuitarStringSpec, velocity?: number) => void) {
  return Object.fromEntries(
    STRING_PICKS.flatMap((pick) => {
      const spec = specForString(pick.string);
      return spec
        ? bothCases(
            pick.key,
            freshKey(() => playString(spec, 0.9))
          )
        : [];
    })
  );
}

/** Each chord key picks its grip in the home key: Shift for the high voicing, Alt for the other colour. */
function gripKeys(keyCapo: number, selectGrip: (id: GripId, voicing: Voicing, color: ChordColor) => void) {
  return Object.fromEntries(
    CHORD_GRIPS.flatMap((shape) =>
      bothCases(
        shape.key,
        freshKey((event) => {
          const id = shape.id === 'open' ? 'open' : gripForLetter(shape.key, keyCapo);
          if (id) selectGrip(id, event.shiftKey ? 'high' : 'low', event.altKey ? 'alt' : 'scale');
        })
      )
    )
  );
}

const inkToggleClass = (on: boolean) => (on ? 'bg-[#1a1a1a] text-[#fbfbf9]' : 'bg-[#fbfbf9] text-[#1a1a1a]');

/** One string's key under the board: its letter and the note it sounds (× when muted). */
function PickKey({
  pickKey,
  frets,
  copy,
  onPick
}: {
  pickKey: string;
  frets: readonly (number | null)[];
  copy: GuitarCopy;
  onPick: (spec: GuitarStringSpec) => void;
}) {
  const pick = pickForKey(pickKey);
  const spec = pick ? specForString(pick.string) : undefined;
  if (!spec) return null;
  const fret = frets[spec.number - 1] ?? null;
  const note = fret === null ? '×' : noteLabel(spec.frequency, fret);
  const keyLabel = pickKey.toUpperCase();
  return (
    <button
      type="button"
      onClick={() => onPick(spec)}
      aria-label={fret === null ? copy.mutedStringLabel(keyLabel) : copy.stringLabel(note, keyLabel)}
      className={`${inkKeyClass} w-10 bg-[#fbfbf9] text-[#1a1a1a]`}
    >
      <span className="font-mono text-sm font-black">{keyLabel}</span>
      <span className="text-[9px] font-bold opacity-60">{note}</span>
    </button>
  );
}

/** A key's face: its name over the keyboard key that does it (a touch darker while pressed). */
function KeyFace({ label, hotkey, pressed = false }: { label: string; hotkey: string; pressed?: boolean }) {
  return (
    <>
      <span className="font-black">{label}</span>
      <span className={`font-mono text-[9px] ${pressed ? 'opacity-70' : 'opacity-60'}`}>{hotkey}</span>
    </>
  );
}

export default function GuitarStrings({ close, titleId, descriptionId }: OverlayControllerProps) {
  const messages = useMessages();
  const copy = messages.miniGames.guitar;
  const synth = useGuitarSynth();
  const { pluck, strumShape } = synth;
  const reward = useSparePartReward('copper-string');
  const { plucks, chops, vibrate } = useStringMotion();
  const { palm, shortStrum, togglePalm, toggleShort } = useStrumModes();
  const { sketch, progress, songDone, advance, cycleSketch } = useSketchProgress(reward.claim);
  const hand = useChordHand({ palm, synth, vibrate });
  const { gripId, voicing, color, homeKey, extensions, anchor, selectGrip, chooseKey, movePosition, toggleExtension } =
    hand;

  const keyCapo = homeCapo(homeKey);
  const plain = fretsForPosition(gripId, voicing, color, keyCapo, 0, anchor);
  const frets = playedFrets(gripId, voicing, color, keyCapo, anchor, extensions);
  const quality = chordQuality(gripId, color);
  const sounding = chordLabel(chordName(gripId, color, keyCapo), quality, extensions);
  const form = positionForm(gripId, color, keyCapo, 0, plain);

  /** A strum counts toward the sketch as its grip; one in the other colour only as the open strings. */
  const commitStrum = useCallback((id: GripId) => advance(color === 'scale' ? id : 'open'), [advance, color]);

  const playString = useCallback(
    (spec: GuitarStringSpec, velocity = 1, short = false) => {
      const shape = playedFrets(gripId, voicing, color, homeCapo(homeKey), anchor, extensions);
      const fret = shape[spec.number - 1] ?? null;
      pluck(spec, fret === null ? 0.8 : velocity, { fret, palm, short });
      vibrate(spec.number, short);
    },
    [anchor, color, extensions, gripId, homeKey, palm, pluck, vibrate, voicing]
  );

  const strum = useCallback(
    (direction: StrumDirection) => {
      const shape = playedFrets(gripId, voicing, color, homeCapo(homeKey), anchor, extensions);
      strumShape(shape, direction, palm, shortStrum);
      vibrate('all', shortStrum);
      commitStrum(gripId);
    },
    [anchor, color, commitStrum, extensions, gripId, homeKey, palm, shortStrum, strumShape, vibrate, voicing]
  );

  const nameGrip = (id: GripId) => {
    const shown = id === gripId ? color : 'scale';
    return chordLabel(chordName(id, shown, keyCapo), chordQuality(id, shown), extensions);
  };

  useOverlayKeys({
    ...pickKeys(playString),
    ...gripKeys(keyCapo, selectGrip),
    ' ': freshKey(() => strum('down')),
    v: freshKey(() => strum('up')),
    V: freshKey(() => strum('up')),
    ArrowUp: freshKey(() => strum('up')),
    ArrowDown: freshKey(() => strum('down')),
    '-': freshKey(() => chooseKey(stepHomeKey(homeKey, -1))),
    '=': freshKey(() => chooseKey(stepHomeKey(homeKey, 1))),
    '+': freshKey(() => chooseKey(stepHomeKey(homeKey, 1))),
    x: freshKey(togglePalm),
    X: freshKey(togglePalm),
    s: freshKey(toggleShort),
    S: freshKey(toggleShort),
    p: freshKey(movePosition),
    P: freshKey(movePosition),
    '2': freshKey(() => toggleExtension(2)),
    '4': freshKey(() => toggleExtension(4)),
    '6': freshKey(() => toggleExtension(6)),
    '7': freshKey(() => toggleExtension(7)),
    '[': freshKey(() => cycleSketch(-1)),
    ']': freshKey(() => cycleSketch(1))
  });

  const stepNames = sketch.steps.map((id) => chordName(id, 'scale', keyCapo));

  return (
    <OverlayDialogFrame
      title={messages.catalog.hobbies.music.name}
      description={messages.catalog.hobbies.music.description}
      close={close}
      titleId={titleId}
      descriptionId={descriptionId}
    >
      <div className="flex w-full flex-col items-center gap-3">
        <RiffNote
          title={copy.sketches[sketch.id]}
          figures={sketch.figures}
          hint={pickCopy(sketch.reward, copy.riffHint(stepNames.join(', ')), copy.sketchHint(stepNames.join(', ')))}
          progressLabel={copy.riffProgress(progress, sketch.steps.length)}
          doneLabel={pickCopy(sketch.reward, copy.riffDone, copy.sketchDone)}
          nextLabel={copy.nextSketch}
          rewarded={sketch.reward}
          steps={stepNames}
          progress={progress}
          done={songDone}
          onNext={() => cycleSketch(1)}
        />

        <div className="flex w-full items-start gap-1.5">
          <div className="min-w-0 flex-1">
            <GripBar
              label={copy.gripsLabel}
              activeId={gripId}
              gripName={nameGrip}
              gripKey={(id) => (id === 'open' ? 'Z' : rootLetter(id, keyCapo).toUpperCase())}
              gripLabel={copy.gripLabel}
              onSelect={selectGrip}
            />
          </div>
          <GuitarSettings
            copy={copy}
            bass={hand.bassOnChord}
            onBass={hand.setBassOnChord}
            homeKey={homeKey}
            onHomeKey={chooseKey}
            extensions={extensions}
            onExtension={toggleExtension}
          />
        </div>

        <Panel border="thick" className={`${hobbyBoardClass} p-2`}>
          <StringBoard
            label={copy.boardLabel(sounding, palm, shortStrum)}
            gripName={sounding}
            frets={frets}
            palm={palm}
            shortStrum={shortStrum}
            stringKeys={STRING_PICKS.map((pick) => pick.key.toUpperCase())}
            plucks={plucks}
            chops={chops}
            onPick={(spec) => playString(spec, 0.9)}
            onStrum={(spec) => playString(spec, 0.62, shortStrum)}
            onRake={() => commitStrum(gripId)}
          />
          <SparePartSticker
            key={reward.stickerKey}
            partId="copper-string"
            outcome={reward.outcome === 'replay' ? null : reward.outcome}
            onDismiss={reward.dismiss}
          />
        </Panel>

        <div className="flex flex-col items-center gap-1.5">
          {PICK_ROWS.map((row) => (
            <div key={row[0]} className="flex justify-center gap-1.5">
              {row.map((key) => (
                <PickKey key={key} pickKey={key} frets={frets} copy={copy} onPick={(spec) => playString(spec, 0.9)} />
              ))}
            </div>
          ))}
        </div>

        <div className="flex flex-wrap justify-center gap-1.5">
          <button
            type="button"
            onClick={() => strum('down')}
            aria-label={copy.strumDownLabel}
            className={`${inkKeyClass} bg-[#fbfbf9] px-3 text-[#1a1a1a]`}
          >
            <KeyFace label={copy.strumDown} hotkey="space" />
          </button>
          <button
            type="button"
            onClick={() => strum('up')}
            aria-label={copy.strumUpLabel}
            className={`${inkKeyClass} bg-[#fbfbf9] px-3 text-[#1a1a1a]`}
          >
            <KeyFace label={copy.strumUp} hotkey="V" />
          </button>
          <button
            type="button"
            onClick={togglePalm}
            aria-pressed={palm}
            aria-label={copy.palmLabel(palm)}
            className={`${inkKeyClass} px-3 ${inkToggleClass(palm)}`}
          >
            <KeyFace label={copy.palm} hotkey="X" pressed={palm} />
          </button>
          <button
            type="button"
            onClick={toggleShort}
            aria-pressed={shortStrum}
            aria-label={copy.shortLabel(shortStrum)}
            className={`${inkKeyClass} px-3 ${inkToggleClass(shortStrum)}`}
          >
            <KeyFace label={copy.shortStrum} hotkey="S" pressed={shortStrum} />
          </button>
          <button
            type="button"
            onClick={movePosition}
            aria-label={copy.positionLabel(form ?? '')}
            className={`${inkKeyClass} bg-[#fbfbf9] px-3 text-[#1a1a1a]`}
          >
            <KeyFace label={form ?? copy.position} hotkey="P" />
          </button>
        </div>

        <p className="text-center text-sm font-bold text-[#1a1a1a] opacity-60">{copy.instruction}</p>
        <p className="text-center text-[11px] italic opacity-45">{copy.marginNote}</p>
      </div>
    </OverlayDialogFrame>
  );
}
