import { useCallback, useState } from 'react';
import { cagedVoicings, fretsForPosition, nextVoicing } from './caged';
import { playedFrets, type Extension } from './extensions';
import { homeCapo, type ChordColor, type GripId, type HomeKeyId, type Voicing } from './grips';
import { advanceProgression } from './progression';
import { sketchById, stepSketch, type SketchId } from './sketches';
import { GUITAR_STRINGS, type useGuitarSynth } from './useGuitarSynth';

/**
 * The guitar overlay's state, in the hands that hold it: the strings'
 * shimmer, the strum modes, the sketch being learned, and the fretting hand.
 */

const NO_PLUCKS: readonly number[] = GUITAR_STRINGS.map(() => 0);
const NO_CHOPS: readonly boolean[] = GUITAR_STRINGS.map(() => false);
const START_GRIP: GripId = 'g';

type Synth = ReturnType<typeof useGuitarSynth>;
type Frets = readonly (number | null)[];

/** How often each string has been set ringing (it shimmers anew each time), and whether that was a short chop. */
export function useStringMotion() {
  const [plucks, setPlucks] = useState(NO_PLUCKS);
  const [chops, setChops] = useState(NO_CHOPS);
  const vibrate = useCallback((number: number | 'all', chop: boolean) => {
    const touched = (index: number) => number === 'all' || GUITAR_STRINGS[index]?.number === number;
    setPlucks((current) => current.map((count, index) => (touched(index) ? count + 1 : count)));
    setChops((current) => current.map((value, index) => (touched(index) ? chop : value)));
  }, []);
  return { plucks, chops, vibrate };
}

/** Palm muting and short strums, each toggled on and off. */
export function useStrumModes() {
  const [palm, setPalm] = useState(false);
  const [shortStrum, setShortStrum] = useState(false);
  const togglePalm = useCallback(() => setPalm((muted) => !muted), []);
  const toggleShort = useCallback(() => setShortStrum((short) => !short), []);
  return { palm, shortStrum, togglePalm, toggleShort };
}

/** The sketch being learned and how far into its steps the strums have got; `onReward` when a rewarded one is done. */
export function useSketchProgress(onReward: () => void) {
  const [sketchId, setSketchId] = useState<SketchId>('campfire');
  const [progress, setProgress] = useState(0);
  const [songDone, setSongDone] = useState(false);
  const sketch = sketchById(sketchId);

  const advance = useCallback(
    (step: GripId) => {
      const next = advanceProgression(progress, step, sketch.steps);
      const completed = next === sketch.steps.length;
      setProgress(completed ? 0 : next);
      setSongDone(completed);
      if (completed && sketch.reward) onReward();
    },
    [onReward, progress, sketch]
  );

  const cycleSketch = useCallback((delta: number) => {
    setSketchId((current) => stepSketch(current, delta).id);
    setProgress(0);
    setSongDone(false);
  }, []);

  return { sketch, progress, songDone, advance, cycleSketch };
}

/**
 * The fretting hand: which grip, voicing and colour it holds, in which home
 * key, with which added tones, where up the neck. Every change sounds the new
 * chord: its bass note alone (`bassOnChord`), or the whole shape held.
 */
export function useChordHand({
  palm,
  synth,
  vibrate
}: {
  palm: boolean;
  synth: Pick<Synth, 'holdChord' | 'pluckLowest'>;
  vibrate: (number: number, chop: boolean) => void;
}) {
  const [gripId, setGripId] = useState<GripId>(START_GRIP);
  const [voicing, setVoicing] = useState<Voicing>('low');
  const [color, setColor] = useState<ChordColor>('scale');
  const [homeKey, setHomeKey] = useState<HomeKeyId>('G');
  const [extensions, setExtensions] = useState<readonly Extension[]>([]);
  const [bassOnChord, setBassOnChord] = useState(true);
  /** Neck region shared by the scale. Null keeps the open fingering. */
  const [anchor, setAnchor] = useState<number | null>(null);
  const { holdChord, pluckLowest } = synth;

  const voiceChord = useCallback(
    (shapeFrets: Frets) => {
      if (bassOnChord) {
        const number = pluckLowest(shapeFrets, palm);
        if (number !== null) vibrate(number, false);
        return;
      }
      holdChord(shapeFrets);
    },
    [bassOnChord, holdChord, palm, pluckLowest, vibrate]
  );

  const selectGrip = useCallback(
    (id: GripId, requestedVoicing: Voicing, requestedColor: ChordColor) => {
      const shape = id === 'open' ? 'low' : requestedVoicing;
      const nextColor = id === 'open' ? 'scale' : requestedColor;
      const nextAnchor = shape === 'high' ? null : anchor;
      setAnchor(nextAnchor);
      setGripId(id);
      setVoicing(shape);
      setColor(nextColor);
      voiceChord(playedFrets(id, shape, nextColor, homeCapo(homeKey), nextAnchor, extensions));
    },
    [anchor, extensions, homeKey, voiceChord]
  );

  const chooseKey = useCallback(
    (id: HomeKeyId) => {
      setHomeKey(id);
      setAnchor(null);
      voiceChord(playedFrets(gripId, voicing, color, homeCapo(id), null, extensions));
    },
    [color, extensions, gripId, voiceChord, voicing]
  );

  const movePosition = useCallback(() => {
    const transposed = homeCapo(homeKey);
    const current = fretsForPosition(gripId, voicing, color, transposed, 0, anchor);
    const following = nextVoicing(cagedVoicings(gripId, color, transposed), current);
    if (!following) return;
    setAnchor(following.center);
    voiceChord(playedFrets(gripId, voicing, color, transposed, following.center, extensions));
  }, [anchor, color, extensions, gripId, homeKey, voiceChord, voicing]);

  const toggleExtension = useCallback(
    (tone: Extension) => {
      const next = extensions.includes(tone) ? extensions.filter((item) => item !== tone) : [...extensions, tone];
      setExtensions(next);
      voiceChord(playedFrets(gripId, voicing, color, homeCapo(homeKey), anchor, next));
    },
    [anchor, color, extensions, gripId, homeKey, voiceChord, voicing]
  );

  return {
    gripId,
    voicing,
    color,
    homeKey,
    extensions,
    anchor,
    bassOnChord,
    setBassOnChord,
    selectGrip,
    chooseKey,
    movePosition,
    toggleExtension
  };
}
