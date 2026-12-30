/** The dry little sounds of an ant's antennae and jaws (M9-08): bursts of filtered noise. */
interface Tick {
  /** After the start (s), how long (s), how loud, and its pitch (Hz). */
  readonly at: number;
  readonly long: number;
  readonly loud: number;
  readonly hz: number;
}

const TICKS: Readonly<Record<'tap' | 'snap' | 'crunch', readonly Tick[]>> = {
  tap: [
    { at: 0, long: 0.018, loud: 0.1, hz: 3200 },
    { at: 0.05, long: 0.015, loud: 0.07, hz: 3700 },
  ],
  snap: [
    { at: 0, long: 0.03, loud: 0.3, hz: 2100 },
    { at: 0.008, long: 0.05, loud: 0.18, hz: 900 },
  ],
  crunch: [
    { at: 0, long: 0.04, loud: 0.34, hz: 1500 },
    { at: 0.035, long: 0.05, loud: 0.26, hz: 1100 },
    { at: 0.085, long: 0.06, loud: 0.16, hz: 1900 },
  ],
};
const NOISE_S = 0.25;
/** One noise a context: made at its first tick. */
const NOISES = new WeakMap<BaseAudioContext, AudioBuffer>();

export function noiseOf(context: BaseAudioContext): AudioBuffer {
  let noise = NOISES.get(context);
  if (!noise) {
    noise = context.createBuffer(1, context.sampleRate * NOISE_S, context.sampleRate);
    const samples = noise.getChannelData(0);
    for (let k = 0; k < samples.length; k++) samples[k] = Math.random() * 2 - 1;
    NOISES.set(context, noise);
  }
  return noise;
}

export function touchCue(
  context: BaseAudioContext,
  out: AudioNode,
  start: number,
  cue: keyof typeof TICKS,
): void {
  const pitch = 0.9 + Math.random() * 0.25;
  for (const { at, long, loud, hz } of TICKS[cue]) {
    const from = start + at;
    const source = context.createBufferSource();
    source.buffer = noiseOf(context);
    const band = context.createBiquadFilter();
    band.type = 'bandpass';
    band.frequency.value = hz * pitch;
    band.Q.value = 1.6;
    const gain = context.createGain();
    gain.gain.setValueAtTime(loud, from);
    gain.gain.exponentialRampToValueAtTime(0.0001, from + long);
    source.connect(band).connect(gain).connect(out);
    source.start(from, Math.random() * 0.1);
    source.stop(from + long + 0.02);
  }
}
