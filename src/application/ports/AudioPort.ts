/** The two kinds of event sound (M5-01): something threatens the colony, or something went well. */
export const AUDIO_CUES = ['danger', 'success'] as const;
export type AudioCue = (typeof AUDIO_CUES)[number];

/**
 * How loud each of the garden's sounds is now, each 0 … 1 (M5-01, ADR-0084). The director
 * works it out a few times a second from the weather, the time of day, the view and the
 * camera; the sound engine glides to it.
 */
export interface AmbienceMix {
  readonly wind: number;
  readonly rain: number;
  readonly birds: number;
  /** Crickets: dusk and night, warm days. */
  readonly crickets: number;
  /** The low hum of insects in the grass on a warm day. */
  readonly hum: number;
  /** The ants' rustling, heard with the camera close. */
  readonly rustle: number;
  /** 0 in the garden, 1 in the nest slice: everything comes through the soil. */
  readonly muffle: number;
}

/** One note of a melody: a scale step from the tonic, when it starts and how long (beats). */
export interface MelodyNote {
  /** Semitones above the phrase's tonic. */
  readonly semitones: number;
  readonly beat: number;
  readonly beats: number;
  /** 0 … 1. */
  readonly velocity: number;
}

/** A short calm melody, played once (M5-01: a few every several minutes). */
export interface Melody {
  /** The tonic's frequency (Hz). */
  readonly tonicHz: number;
  readonly beatMs: number;
  readonly notes: readonly MelodyNote[];
  /** A soft held chord under it, in semitones above the tonic; empty for none. */
  readonly drone: readonly number[];
}

/** The device's volumes (M5-01): music and effects apart, 0 … 1, and a mute over both. */
export interface AudioVolumes {
  readonly music: number;
  readonly effects: number;
  readonly muted: boolean;
}

/**
 * The game's sound (port; the browser makes it with Web Audio, without sound files). The
 * browser lets a page sound only after the player's first click or key, so nothing is heard
 * before `unlock`; what is asked before it is dropped.
 */
export interface AudioPort {
  /** Called on the player's first gesture; later calls do nothing. */
  unlock(): void;
  /** True once the browser lets the page sound. */
  readonly ready: boolean;
  setVolumes(volumes: AudioVolumes): void;
  setAmbience(mix: AmbienceMix): void;
  play(cue: AudioCue): void;
  playMelody(melody: Melody): void;
}
