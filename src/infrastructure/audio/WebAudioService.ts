import type {
  AmbienceMix,
  AudioCue,
  AudioPort,
  AudioVolumes,
  Melody,
} from '@application/ports/AudioPort';
import { AmbienceSynth } from './AmbienceSynth';
import { birdCue, isBirdCue } from './birdVoices';
import { touchCue } from './touchVoices';
import { dangerCue, drone, softNote, successCue } from './voices';

/** Volume changes glide this fast (seconds to ~63%), so a slider does not click. */
const VOLUME_GLIDE_S = 0.08;
/** The melodies' echo: delay (s), how much comes back, and its tone. */
const ECHO = { delaySeconds: 0.36, feedback: 0.32, toneHz: 2400 } as const;

/** The parts made once the browser lets the page sound. */
interface Graph {
  readonly context: AudioContext;
  readonly master: GainNode;
  readonly music: GainNode;
  readonly effects: GainNode;
  readonly echo: AudioNode;
  readonly ambience: AmbienceSynth;
}

/**
 * The game's sound with Web Audio (M5-01, ADR-0084): every sound is made in code, no files.
 * Music and effects have their own gain under a master that the mute silences; the garden's
 * sound runs under the effects. It sounds from the player's first gesture on, as the browser
 * requires.
 */
export class WebAudioService implements AudioPort {
  readonly #createContext: () => AudioContext | null;
  #context: AudioContext | null = null;
  #graph: Graph | null = null;
  #volumes: AudioVolumes | null = null;

  constructor(createContext: () => AudioContext | null) {
    this.#createContext = createContext;
  }

  get ready(): boolean {
    return this.#graph !== null;
  }

  /**
   * Opens the sound device, silent yet: that alone takes about 0.1 s, which would stop the
   * picture in the middle of the player's first gesture.
   */
  prepare(): void {
    this.#context ??= this.#createContext();
  }

  unlock(): void {
    if (this.#graph) {
      // A press that was no permission yet (a finger just put down), or a tablet that took the
      // sound away while the game was in the background (M8-16).
      const { context } = this.#graph;
      if (context.state !== 'running') context.resume().catch(() => undefined);
      return;
    }
    this.prepare();
    const context = this.#context;
    if (!context) return;
    this.#graph = buildGraph(context);
    context.resume().catch(() => undefined);
    if (this.#volumes) this.#applyVolumes(this.#volumes, 0);
  }

  setVolumes(volumes: AudioVolumes): void {
    this.#volumes = volumes;
    this.#applyVolumes(volumes, VOLUME_GLIDE_S);
  }

  /** Glides to the volumes, or sets them at once (`glide` 0: the first sound is already right). */
  #applyVolumes(volumes: AudioVolumes, glide: number): void {
    const graph = this.#graph;
    if (!graph) return;
    const now = graph.context.currentTime;
    const levels = [
      [graph.master.gain, volumes.muted ? 0 : 1],
      [graph.music.gain, volumes.music],
      [graph.effects.gain, volumes.effects],
    ] as const;
    for (const [param, level] of levels) {
      if (glide > 0) param.setTargetAtTime(level, now, glide);
      else param.setValueAtTime(level, now);
    }
  }

  setAmbience(mix: AmbienceMix): void {
    this.#graph?.ambience.set(mix);
  }

  play(cue: AudioCue): void {
    const graph = this.#graph;
    if (!graph) return;
    const at = graph.context.currentTime + 0.02;
    if (cue === 'danger') dangerCue(graph.context, graph.effects, at);
    else if (cue === 'success') successCue(graph.context, graph.effects, at);
    else if (isBirdCue(cue)) birdCue(graph.context, graph.effects, at, cue);
    else touchCue(graph.context, graph.effects, graph.context.currentTime, cue);
  }

  playMelody(melody: Melody): void {
    const graph = this.#graph;
    if (!graph) return;
    const { context, echo } = graph;
    const start = context.currentTime + 0.1;
    const beat = melody.beatMs / 1000;
    let end = start;
    for (const note of melody.notes) {
      const at = start + note.beat * beat;
      const hz = melody.tonicHz * 2 ** (note.semitones / 12);
      softNote(context, echo, hz, at, note.beats * beat, note.velocity);
      end = Math.max(end, at + note.beats * beat);
    }
    if (melody.drone.length === 0) return;
    const chord = melody.drone.map((semitones) => (melody.tonicHz / 2) * 2 ** (semitones / 12));
    drone(context, echo, chord, start, end - start + 1);
  }
}

function buildGraph(context: AudioContext): Graph {
  const master = context.createGain();
  master.connect(context.destination);
  const music = context.createGain();
  const effects = context.createGain();
  music.connect(master);
  effects.connect(master);
  return {
    context,
    master,
    music,
    effects,
    echo: echoInto(context, music),
    ambience: new AmbienceSynth(context, effects),
  };
}

/** A soft echo before `out`: what goes in is heard, then again quieter and duller. */
function echoInto(context: AudioContext, out: AudioNode): AudioNode {
  const input = context.createGain();
  const delay = context.createDelay(1);
  delay.delayTime.value = ECHO.delaySeconds;
  const back = context.createGain();
  back.gain.value = ECHO.feedback;
  const tone = context.createBiquadFilter();
  tone.type = 'lowpass';
  tone.frequency.value = ECHO.toneHz;
  input.connect(out);
  input.connect(delay);
  delay.connect(tone).connect(back).connect(delay);
  back.connect(out);
  return input;
}
