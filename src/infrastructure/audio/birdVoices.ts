import type { AudioCue } from '@application/ports/AudioPort';
import { noiseOf } from './touchVoices';

const BIRD_CUES = ['wings', 'peck', 'robin', 'rustle', 'snuffle'] as const;
export type BirdCue = (typeof BIRD_CUES)[number];

export function isBirdCue(cue: AudioCue): cue is BirdCue {
  return (BIRD_CUES as readonly AudioCue[]).includes(cue);
}

/** The robin's song: thin high whistles, warbles and slides, falling off into silence. */
const SONG = { notes: 17, lowHz: 2_300, highHz: 6_400, loud: 0.055, wholeS: 2.3 } as const;
/** The wings: soft puffs of air, one a beat. */
const WINGS = { beats: 9, everyS: 0.052, loud: 0.17, hz: 520 } as const;

/** Dry leaves thrown about, and the hedgehog's quick breaths through its nose (MV-05). */
const RUSTLE = { bits: 7, withinS: 0.24, loud: 0.12 } as const;
const SNUFFLE = { breaths: 5, everyS: 0.13, loud: 0.13, hz: 900 } as const;

/** The animals of the clearing: the bird (MV-01), the hedgehog and the squirrel (MV-05). */
export function birdCue(
  context: BaseAudioContext,
  out: AudioNode,
  start: number,
  cue: BirdCue,
): void {
  if (cue === 'robin') song(context, out, start);
  else if (cue === 'wings') wings(context, out, start);
  else if (cue === 'rustle') rustle(context, out, start);
  else if (cue === 'snuffle') snuffle(context, out, start);
  else {
    puff(context, out, start, { long: 0.035, loud: 0.16, hz: 2_600 });
    puff(context, out, start + 0.03, { long: 0.09, loud: 0.09, hz: 4_300 });
  }
}

function song(context: BaseAudioContext, out: AudioNode, start: number): void {
  let at = start;
  for (let k = 0; k < SONG.notes && at < start + SONG.wholeS; k++) {
    const trill = Math.random() < 0.3;
    const long = trill ? 0.16 + Math.random() * 0.16 : 0.05 + Math.random() * 0.13;
    whistle(context, out, at, long, trill);
    at += long + 0.015 + Math.random() * 0.05;
  }
}

function whistle(
  context: BaseAudioContext,
  out: AudioNode,
  at: number,
  long: number,
  trill: boolean,
): void {
  const hz = SONG.lowHz + (SONG.highHz - SONG.lowHz) * Math.random();
  const tone = context.createOscillator();
  tone.type = 'sine';
  tone.frequency.setValueAtTime(hz, at);
  if (trill) {
    for (let t = 0; t < long; t += 0.032) {
      tone.frequency.linearRampToValueAtTime(hz * 1.13, at + t + 0.016);
      tone.frequency.linearRampToValueAtTime(hz, at + t + 0.032);
    }
  } else {
    tone.frequency.exponentialRampToValueAtTime(hz * (0.72 + Math.random() * 0.62), at + long);
  }
  const gain = context.createGain();
  gain.gain.setValueAtTime(0.0001, at);
  gain.gain.exponentialRampToValueAtTime(SONG.loud * (0.5 + Math.random() * 0.5), at + 0.014);
  gain.gain.exponentialRampToValueAtTime(0.0001, at + long);
  tone.connect(gain).connect(out);
  tone.start(at);
  tone.stop(at + long + 0.02);
}

function wings(context: BaseAudioContext, out: AudioNode, start: number): void {
  for (let k = 0; k < WINGS.beats; k++) {
    const loud = WINGS.loud * Math.sin(((k + 1) / (WINGS.beats + 1)) * Math.PI);
    const hz = WINGS.hz * (0.9 + Math.random() * 0.25);
    puff(context, out, start + k * WINGS.everyS, { long: 0.045, loud, hz });
  }
}

function rustle(context: BaseAudioContext, out: AudioNode, start: number): void {
  for (let k = 0; k < RUSTLE.bits; k++) {
    const at = start + Math.random() * RUSTLE.withinS;
    const loud = RUSTLE.loud * (0.35 + 0.65 * Math.random());
    puff(context, out, at, {
      long: 0.03 + 0.05 * Math.random(),
      loud,
      hz: 1_700 + 3_600 * Math.random(),
    });
  }
}

function snuffle(context: BaseAudioContext, out: AudioNode, start: number): void {
  for (let k = 0; k < SNUFFLE.breaths; k++) {
    const hz = SNUFFLE.hz * (k % 2 === 0 ? 1 : 1.45) * (0.93 + 0.14 * Math.random());
    puff(context, out, start + k * SNUFFLE.everyS, { long: 0.1, loud: SNUFFLE.loud, hz });
  }
}

/** A burst of filtered noise, `loud` at its height. */
function puff(
  context: BaseAudioContext,
  out: AudioNode,
  at: number,
  { long, loud, hz }: { readonly long: number; readonly loud: number; readonly hz: number },
): void {
  const source = context.createBufferSource();
  source.buffer = noiseOf(context);
  const band = context.createBiquadFilter();
  band.type = 'bandpass';
  band.frequency.value = hz;
  band.Q.value = 0.8;
  const gain = context.createGain();
  gain.gain.setValueAtTime(0.0001, at);
  gain.gain.exponentialRampToValueAtTime(loud, at + long * 0.3);
  gain.gain.exponentialRampToValueAtTime(0.0001, at + long);
  source.connect(band).connect(gain).connect(out);
  source.start(at, Math.random() * 0.1);
  source.stop(at + long + 0.02);
}
