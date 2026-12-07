/**
 * Just enough of Web Audio, for tests of the real world's sounds (#225, #230),
 * to count what plays: every source started, those not yet stopped, and the
 * nodes still connected. `end()` ends every source, as the audio clock would.
 */
export function fakeAudio() {
  const started: object[] = [];
  const playing = new Set<object>();
  const connected = new Set<object>();
  const param = () => ({
    value: 0,
    setValueAtTime() {},
    linearRampToValueAtTime() {},
    exponentialRampToValueAtTime() {},
    setTargetAtTime() {},
    cancelScheduledValues() {}
  });
  const node = () => {
    const it = {
      gain: param(),
      frequency: param(),
      Q: param(),
      type: '',
      connect: (next: unknown) => (connected.add(it), next),
      disconnect: () => connected.delete(it)
    };
    return it;
  };
  const sources: Array<{ onended: (() => void) | null }> = [];
  const source = () => {
    const it = Object.assign(node(), {
      buffer: null,
      loop: false,
      onended: null as (() => void) | null,
      start: () => (started.push(it), playing.add(it)),
      stop: () => playing.delete(it)
    });
    sources.push(it);
    return it;
  };
  const context = {
    currentTime: 0,
    sampleRate: 8000,
    state: 'running',
    destination: node(),
    createGain: node,
    createBiquadFilter: node,
    createOscillator: source,
    createBufferSource: source,
    createBuffer: (_channels: number, length: number) => ({ getChannelData: () => new Float32Array(length) }),
    resume: () => Promise.resolve(),
    close: () => Promise.resolve()
  };
  return {
    audio: { context: () => context as unknown as AudioContext },
    started,
    playing,
    connected,
    end: () => sources.forEach((it) => it.onended?.())
  };
}
