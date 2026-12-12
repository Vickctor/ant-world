/** Serializable state of a seeded random stream. */
export interface RngState {
  /** The seed the stream was created from; forks derive their seeds from it. */
  readonly seed: number;
  /** The four 32-bit words of the generator state. */
  readonly words: readonly [number, number, number, number];
}

/**
 * Deterministic random source. The domain never uses `Math.random`: every random choice
 * comes from a seeded stream, so the same seed and commands always give the same game.
 */
export interface Rng {
  /** Uniform float in [0, 1). */
  float(): number;
  /** Uniform integer in [0, maxExclusive). `maxExclusive` must be an integer in [1, 2^32]. */
  int(maxExclusive: number): number;
  /** True with probability `p` (values outside [0, 1] act as 0 or 1). */
  chance(p: number): boolean;
  /**
   * An independent child stream. It depends only on this stream's seed and the label,
   * not on how many numbers were drawn before, so adding a draw somewhere does not
   * reshuffle every other system.
   */
  fork(label: string): Rng;
  state(): RngState;
  restore(state: RngState): void;
}
