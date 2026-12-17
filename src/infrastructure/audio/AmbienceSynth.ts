import type { AmbienceMix } from '@application/ports/AudioPort';
import { loop, noiseBuffer } from './noise';
import { birdSong, cricketChirp, rustleTick } from './voices';

/** How fast the beds follow a new mix (seconds to ~63%). */
const GLIDE_S = 1.5;
/** The garden's sound is muffled to this (Hz) in the nest slice, open above. */
const MUFFLED_HZ = 450;
const OPEN_HZ = 16_000;
/** Chance per second at full level of a bird's song, a cricket's chirp, a rustle tick. */
const PER_SECOND = { birds: 0.8, crickets: 2.5, rustle: 9 } as const;

/**
 * The garden's sound (M5-01, ADR-0084): wind, rain and the insects' hum as looping beds whose
 * loudness glides to the mix, and birds, crickets and the ants' rustle as short voices drawn
 * at random for the next stretch each time the mix is set (a few times a second).
 */
export class AmbienceSynth {
  readonly #context: BaseAudioContext;
  readonly #out: GainNode;
  readonly #filter: BiquadFilterNode;
  readonly #wind: GainNode;
  readonly #rain: GainNode;
  readonly #hum: GainNode;
  readonly #white: AudioBuffer;
  #mix: AmbienceMix | null = null;
  #scheduledTo = 0;

  constructor(context: BaseAudioContext, destination: AudioNode) {
    this.#context = context;
    this.#filter = context.createBiquadFilter();
    this.#filter.type = 'lowpass';
    this.#filter.frequency.value = OPEN_HZ;
    this.#out = context.createGain();
    this.#out.connect(this.#filter).connect(destination);
    this.#white = noiseBuffer(context, false);
    this.#wind = this.#windBed();
    this.#rain = this.#rainBed();
    this.#hum = this.#humBed();
  }

  set(mix: AmbienceMix): void {
    const now = this.#context.currentTime;
    this.#mix = mix;
    this.#wind.gain.setTargetAtTime(mix.wind * 0.5, now, GLIDE_S);
    this.#rain.gain.setTargetAtTime(mix.rain * 0.35, now, GLIDE_S);
    this.#hum.gain.setTargetAtTime(mix.hum * 0.05, now, GLIDE_S);
    const hz = mix.muffle > 0.5 ? MUFFLED_HZ : OPEN_HZ;
    this.#filter.frequency.setTargetAtTime(hz, now, 0.4);
    this.#out.gain.setTargetAtTime(mix.muffle > 0.5 ? 0.7 : 1, now, 0.4);
    this.#schedule(now);
  }

  /** Draws the short voices for the time since the last call, up to half a second ahead. */
  #schedule(now: number): void {
    const mix = this.#mix;
    if (!mix) return;
    const from = Math.max(now, this.#scheduledTo);
    const to = now + 0.5;
    if (to <= from) return;
    const span = to - from;
    const context = this.#context;
    for (const at of draws(from, span, mix.birds * PER_SECOND.birds)) {
      birdSong(context, this.#out, at, mix.birds);
    }
    for (const at of draws(from, span, mix.crickets * PER_SECOND.crickets)) {
      cricketChirp(context, this.#out, at, mix.crickets);
    }
    for (const at of draws(from, span, mix.rustle * PER_SECOND.rustle)) {
      rustleTick(context, this.#out, this.#white, at, mix.rustle);
    }
    this.#scheduledTo = to;
  }

  /** Brown noise, low-passed, with a slow swell. */
  #windBed(): GainNode {
    const context = this.#context;
    const low = context.createBiquadFilter();
    low.type = 'lowpass';
    low.frequency.value = 500;
    const swell = context.createGain();
    swell.gain.value = 0.7;
    const lfo = context.createOscillator();
    lfo.frequency.value = 0.07;
    const depth = context.createGain();
    depth.gain.value = 0.3;
    lfo.connect(depth).connect(swell.gain);
    lfo.start();
    const level = context.createGain();
    level.gain.value = 0;
    loop(context, noiseBuffer(context, true)).connect(low).connect(swell).connect(level);
    level.connect(this.#out);
    return level;
  }

  /** White noise in the hiss band of rain on leaves. */
  #rainBed(): GainNode {
    const context = this.#context;
    const high = context.createBiquadFilter();
    high.type = 'highpass';
    high.frequency.value = 1200;
    const low = context.createBiquadFilter();
    low.type = 'lowpass';
    low.frequency.value = 7000;
    const level = context.createGain();
    level.gain.value = 0;
    loop(context, this.#white).connect(high).connect(low).connect(level);
    level.connect(this.#out);
    return level;
  }

  /** Two detuned low buzzes with a flutter: insects in the warm grass, far off. */
  #humBed(): GainNode {
    const context = this.#context;
    const low = context.createBiquadFilter();
    low.type = 'lowpass';
    low.frequency.value = 600;
    const level = context.createGain();
    level.gain.value = 0;
    for (const hz of [196, 199.5]) {
      const osc = context.createOscillator();
      osc.type = 'sawtooth';
      osc.frequency.value = hz;
      osc.connect(low);
      osc.start();
    }
    low.connect(level).connect(this.#out);
    return level;
  }
}

/** Times in [from, from + span) for events at `perSecond` on average (a Poisson draw). */
function draws(from: number, span: number, perSecond: number): number[] {
  const times: number[] = [];
  if (perSecond <= 0) return times;
  let t = from - Math.log(1 - Math.random()) / perSecond;
  while (t < from + span) {
    times.push(t);
    t -= Math.log(1 - Math.random()) / perSecond;
  }
  return times;
}
