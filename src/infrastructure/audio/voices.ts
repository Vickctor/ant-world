/**
 * The short sounds, each made of a few oscillators with an envelope (M5-01, ADR-0084): bird
 * chirps, cricket pulses, the ants' rustle, the two event sounds and a soft piano-like note.
 * Every node stops itself, so nothing needs cleaning up.
 */

/** Ramps `param` up to `peak` in `attack` seconds from `at`, then down to silence by `end`. */
function envelope(param: AudioParam, at: number, attack: number, peak: number, end: number): void {
  param.setValueAtTime(0, at);
  param.linearRampToValueAtTime(peak, at + attack);
  param.exponentialRampToValueAtTime(0.0001, end);
}

/** One bird's short song at `at`: two to five quick rising or falling chirps. */
export function birdSong(
  context: BaseAudioContext,
  out: AudioNode,
  at: number,
  loud: number,
): void {
  const base = 2600 + Math.random() * 1800;
  const chirps = 2 + Math.floor(Math.random() * 4);
  const rising = Math.random() < 0.5;
  for (let i = 0; i < chirps; i++) {
    const start = at + i * (0.09 + Math.random() * 0.07);
    const length = 0.05 + Math.random() * 0.07;
    const osc = context.createOscillator();
    const gain = context.createGain();
    const from = base * (rising ? 0.8 : 1.2);
    osc.frequency.setValueAtTime(from, start);
    osc.frequency.exponentialRampToValueAtTime(base * (rising ? 1.25 : 0.85), start + length);
    envelope(gain.gain, start, 0.01, 0.12 * loud, start + length);
    osc.connect(gain).connect(out);
    osc.start(start);
    osc.stop(start + length + 0.02);
  }
}

/** A cricket's chirp at `at`: three quick high pulses. */
export function cricketChirp(
  context: BaseAudioContext,
  out: AudioNode,
  at: number,
  loud: number,
): void {
  const osc = context.createOscillator();
  const gain = context.createGain();
  osc.frequency.value = 4300 + Math.random() * 400;
  gain.gain.setValueAtTime(0, at);
  for (let i = 0; i < 3; i++) {
    const t = at + i * 0.045;
    gain.gain.linearRampToValueAtTime(0.05 * loud, t + 0.006);
    gain.gain.linearRampToValueAtTime(0, t + 0.025);
  }
  osc.connect(gain).connect(out);
  osc.start(at);
  osc.stop(at + 0.16);
}

/** A tiny tick of grit under ant feet at `at`, from the white noise. */
export function rustleTick(
  context: BaseAudioContext,
  out: AudioNode,
  noise: AudioBuffer,
  at: number,
  loud: number,
): void {
  const source = context.createBufferSource();
  source.buffer = noise;
  const band = context.createBiquadFilter();
  band.type = 'bandpass';
  band.frequency.value = 2500 + Math.random() * 3000;
  band.Q.value = 2;
  const gain = context.createGain();
  envelope(gain.gain, at, 0.002, 0.25 * loud, at + 0.02 + Math.random() * 0.02);
  source.connect(band).connect(gain).connect(out);
  source.start(at, Math.random() * 3);
  source.stop(at + 0.06);
}

/** Danger: two low, soft falling tones. */
export function dangerCue(context: BaseAudioContext, out: AudioNode, at: number): void {
  const tones = [220, 165] as const;
  for (let i = 0; i < tones.length; i++) {
    const start = at + i * 0.28;
    const osc = context.createOscillator();
    osc.type = 'triangle';
    osc.frequency.value = tones[i] ?? 220;
    const low = context.createBiquadFilter();
    low.type = 'lowpass';
    low.frequency.value = 900;
    const gain = context.createGain();
    envelope(gain.gain, start, 0.03, 0.45, start + 0.5);
    osc.connect(low).connect(gain).connect(out);
    osc.start(start);
    osc.stop(start + 0.55);
  }
}

/** Success: a small rising chime. */
export function successCue(context: BaseAudioContext, out: AudioNode, at: number): void {
  const tones = [1046.5, 1318.5, 1568] as const;
  for (let i = 0; i < tones.length; i++) {
    const start = at + i * 0.08;
    const osc = context.createOscillator();
    osc.frequency.value = tones[i] ?? 1046.5;
    const gain = context.createGain();
    envelope(gain.gain, start, 0.005, 0.18, start + 0.9);
    osc.connect(gain).connect(out);
    osc.start(start);
    osc.stop(start + 0.95);
  }
}

/** A soft, round note: a sine with a quiet octave, fading like a struck string. */
export function softNote(
  context: BaseAudioContext,
  out: AudioNode,
  hz: number,
  at: number,
  seconds: number,
  loud: number,
): void {
  const harmonics = [
    [1, 1],
    [2, 0.25],
    [3, 0.06],
  ] as const;
  for (const [multiple, share] of harmonics) {
    const osc = context.createOscillator();
    osc.frequency.value = hz * multiple;
    const gain = context.createGain();
    envelope(gain.gain, at, 0.015, 0.22 * loud * share, at + seconds + 0.8);
    osc.connect(gain).connect(out);
    osc.start(at);
    osc.stop(at + seconds + 0.9);
  }
}

/** A held chord under a melody, fading in and out over `seconds`. */
export function drone(
  context: BaseAudioContext,
  out: AudioNode,
  hz: readonly number[],
  at: number,
  seconds: number,
): void {
  for (const tone of hz) {
    const osc = context.createOscillator();
    osc.frequency.value = tone;
    const gain = context.createGain();
    gain.gain.setValueAtTime(0, at);
    gain.gain.linearRampToValueAtTime(0.035, at + seconds * 0.3);
    gain.gain.linearRampToValueAtTime(0, at + seconds);
    osc.connect(gain).connect(out);
    osc.start(at);
    osc.stop(at + seconds + 0.1);
  }
}
