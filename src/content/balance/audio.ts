/**
 * The game's sound (M5-01, ADR-0084; the owner's choices): made in code, calm melodies now and
 * then, the garden's sounds by the weather, the time of day, the view and the camera, and two
 * event sounds held apart at speed. Real milliseconds, levels 0 … 1.
 */
export const AUDIO_BALANCE = {
  /** The device's starting volumes. */
  volumes: { music: 0.6, effects: 0.7, muted: false },
  /** The shortest gap between two of the same event sound (real ms); danger may come sooner. */
  cueGapMs: { danger: 1_500, success: 4_000 },
  /** A melody comes every so often (real ms, drawn between the two), the first one sooner. */
  melody: {
    firstMs: 20_000,
    minGapMs: 150_000,
    maxGapMs: 300_000,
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
    /** Wind by weather (the base), and how much rain and snow add or take. */
    wind: { clear: 0.18, overcast: 0.32, rain: 0.4, drought: 0.12, heat: 0.08, snow: 0.22 },
    rain: { rain: 0.85 },
    /** Birds sing most around sunrise; this much by day, none at night. */
    birdsDawn: 0.9,
    birdsDay: 0.35,
    /** How long around sunrise counts as the dawn chorus (minutes either side). */
    dawnMin: 90,
    /** Crickets from dusk; the warmth they need (°C) and how loud at night. */
    crickets: 0.6,
    cricketsMinC: 12,
    /** The insects' hum on warm days (°C from which it starts, full at the second). */
    hum: 0.35,
    humFromC: 16,
    humFullC: 26,
    /** Rain and snow quiet the birds and insects to this share. */
    wetQuiet: 0.25,
    snowQuiet: 0.1,
    /** The ants' rustle with the camera at its closest; it starts at this closeness. */
    rustle: 0.5,
    rustleFrom: 0.55,
  },
} as const;
