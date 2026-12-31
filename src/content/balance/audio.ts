/**
 * The game's sound (M5-01, ADR-0084; ADR-0087): made in code, soft calm music all along, the
 * garden's short sounds by the weather, the time of day, the view and the camera (no constant
 * wind or hum), and two event sounds held apart at speed. Real milliseconds, levels 0 … 1.
 */
export const AUDIO_BALANCE = {
  /** The device's starting volumes. */
  volumes: { music: 0.6, effects: 0.7, muted: false },
  /** The shortest gap between two of the same event sound (real ms); danger may come sooner. */
  cueGapMs: {
    ...{ danger: 1_500, success: 4_000, tap: 110, snap: 150, crunch: 150 },
    ...{ wings: 900, peck: 140, robin: 5_000, rustle: 240, snuffle: 900 },
  },
  /**
   * The music: phrase after phrase, each followed by a short rest (real ms, drawn between the
   * two); the first one soon after the sound starts.
   */
  melody: {
    firstMs: 3_000,
    minRestMs: 1_500,
    maxRestMs: 5_000,
    /** How often a phrase has a soft held chord under it: rarely, so it never drones on. */
    chordChance: 0.3,
    /** Beats per phrase and notes in it. */
    beats: 16,
    minNotes: 6,
    maxNotes: 10,
    /** Beat length (ms): slower at night. */
    beatMs: { day: 520, night: 680 },
    /** Tonic (Hz) by season, so the year sounds a little different. */
    tonicHz: { spring: 293.66, summer: 261.63, autumn: 220, winter: 196 },
  },
  ambience: {
    /** Rain on the leaves while it rains. */
    rain: { rain: 0.85 },
    /** Birds sing most around sunrise; this much by day, none at night. */
    birdsDawn: 0.9,
    birdsDay: 0.35,
    /** How long around sunrise counts as the dawn chorus (minutes either side). */
    dawnMin: 90,
    /** Crickets from dusk; the warmth they need (°C) and how loud at night. */
    crickets: 0.6,
    cricketsMinC: 12,
    /** Rain and snow quiet the birds and insects to this share. */
    wetQuiet: 0.25,
    snowQuiet: 0.1,
    /** The ants' rustle with the camera at its closest; it starts at this closeness. */
    rustle: 0.5,
    rustleFrom: 0.55,
  },
} as const;
