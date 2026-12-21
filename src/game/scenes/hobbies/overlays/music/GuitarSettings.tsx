import { useCallback, useEffect, useId, useRef, useState, type RefObject } from 'react';
import { Settings } from 'lucide-react';
import type { Messages } from '@/shared/i18n';
import { hobbyFocusRing } from '../shared/hobbyStyles';
import type { Extension } from './extensions';
import { HOME_KEYS, type HomeKeyId } from './grips';
import { inkKeyClass } from './GripBar';

const COLOR_TONES: readonly Extension[] = [2, 4, 6, 7];

interface GuitarSettingsProps {
  copy: Messages['miniGames']['guitar'];
  bass: boolean;
  onBass: (on: boolean) => void;
  homeKey: HomeKeyId;
  onHomeKey: (id: HomeKeyId) => void;
  extensions: readonly Extension[];
  onExtension: (tone: Extension) => void;
}

const inkChoiceClass = (on: boolean) => (on ? 'bg-[#1a1a1a] text-[#fbfbf9]' : 'bg-[#fbfbf9] text-[#1a1a1a]');

/** One colour tone added to the chord, or taken off. */
function ToneToggle({
  tone,
  on,
  label,
  onToggle
}: {
  tone: Extension;
  on: boolean;
  label: (tone: string, on: boolean) => string;
  onToggle: (tone: Extension) => void;
}) {
  return (
    <button
      type="button"
      aria-pressed={on}
      aria-label={label(String(tone), on)}
      onClick={() => onToggle(tone)}
      className={`${inkKeyClass} min-w-0 flex-1 ${inkChoiceClass(on)}`}
    >
      <span className="font-black">{tone}</span>
    </button>
  );
}

/** Open or shut, closing on a press anywhere outside its root. */
function usePopover() {
  const [open, setOpen] = useState(false);
  const rootRef = useRef<HTMLDivElement>(null);
  const close = useCallback(() => setOpen(false), []);
  const toggle = useCallback(() => setOpen((current) => !current), []);
  useCloseOnPressOutside(open, rootRef, close);
  return { open, rootRef, close, toggle };
}

function useCloseOnPressOutside(open: boolean, root: RefObject<HTMLElement | null>, close: () => void) {
  useEffect(() => {
    if (!open) return;
    const onPointer = (event: PointerEvent) => {
      if (!root.current?.contains(event.target as Node)) close();
    };
    window.addEventListener('pointerdown', onPointer, true);
    return () => window.removeEventListener('pointerdown', onPointer, true);
  }, [close, open, root]);
}

/** The popover itself: the bass-note toggle, the home key (picking one closes it) and the colour tones. */
function SettingsPanel({
  id,
  settings,
  onPicked
}: {
  id: string;
  settings: GuitarSettingsProps;
  onPicked: () => void;
}) {
  const { copy, bass, onBass, homeKey, onHomeKey, extensions, onExtension } = settings;
  const hintId = useId();
  return (
    <div
      id={id}
      role="dialog"
      aria-label={copy.settingsLabel}
      className="absolute right-0 top-full z-30 mt-1.5 w-64 border-2 border-[#1a1a1a] bg-[#fbfbf9] p-3 text-left shadow-[4px_4px_0px_0px_rgba(26,26,26,1)]"
    >
      <label className="flex cursor-pointer items-center gap-2 text-sm font-black">
        <input
          type="checkbox"
          checked={bass}
          aria-describedby={hintId}
          onChange={(event) => onBass(event.target.checked)}
          className={`size-4 accent-[#1a1a1a] ${hobbyFocusRing}`}
        />
        {copy.bassNote}
      </label>
      <p id={hintId} className="mt-1 text-[11px] italic leading-snug opacity-60">
        {copy.bassNoteHint}
      </p>
      <div role="radiogroup" aria-label={copy.homeKey} className="mt-3 grid grid-cols-4 gap-1.5">
        {HOME_KEYS.map((key) => (
          <button
            key={key.id}
            type="button"
            role="radio"
            aria-checked={key.id === homeKey}
            aria-label={copy.homeKeyLabel(key.id)}
            onClick={() => {
              onHomeKey(key.id);
              onPicked();
            }}
            className={`${inkKeyClass} min-w-0 ${inkChoiceClass(key.id === homeKey)}`}
          >
            <span className="font-black">{key.id}</span>
          </button>
        ))}
      </div>
      <div role="group" aria-label={copy.extensionGroup} className="mt-3 flex gap-1.5">
        {COLOR_TONES.map((tone) => (
          <ToneToggle
            key={tone}
            tone={tone}
            on={extensions.includes(tone)}
            label={copy.extensionLabel}
            onToggle={onExtension}
          />
        ))}
      </div>
      <p className="mt-1 text-[11px] italic leading-snug opacity-60">{copy.extensionHint}</p>
    </div>
  );
}

/** Small settings popover: bass-note toggle and the home key. */
export function GuitarSettings(settings: GuitarSettingsProps) {
  const { open, rootRef, close, toggle } = usePopover();
  const panelId = useId();
  const label = settings.copy.settingsLabel;

  return (
    <div ref={rootRef} className="relative shrink-0">
      <button
        type="button"
        aria-label={label}
        aria-expanded={open}
        aria-controls={panelId}
        onClick={toggle}
        className={`${inkKeyClass} w-11 bg-[#fbfbf9] text-[#1a1a1a]`}
      >
        <Settings size={16} aria-hidden />
      </button>
      {open ? <SettingsPanel id={panelId} settings={settings} onPicked={close} /> : null}
    </div>
  );
}
