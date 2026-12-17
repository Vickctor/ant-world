/** Seconds of noise in a looping buffer: long enough that the loop is not heard. */
const NOISE_SECONDS = 4;

/**
 * A looping noise buffer: white (`brown` false) for rain and rustle, or brown (each sample a
 * small step from the last) for the low roar of wind.
 */
export function noiseBuffer(context: BaseAudioContext, brown: boolean): AudioBuffer {
  const length = Math.floor(context.sampleRate * NOISE_SECONDS);
  const buffer = context.createBuffer(1, length, context.sampleRate);
  const data = buffer.getChannelData(0);
  let last = 0;
  for (let i = 0; i < length; i++) {
    const white = Math.random() * 2 - 1;
    if (brown) {
      last = (last + 0.02 * white) / 1.02;
      data[i] = last * 3.5;
    } else {
      data[i] = white;
    }
  }
  return buffer;
}

/** A looping source of `buffer`, started. */
export function loop(context: BaseAudioContext, buffer: AudioBuffer): AudioBufferSourceNode {
  const source = context.createBufferSource();
  source.buffer = buffer;
  source.loop = true;
  source.start();
  return source;
}
