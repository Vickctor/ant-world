/**
 * What a game is started with and keeps for its whole life. Species, difficulty and the
 * colony's name join it with the new-game dialog (M2-03).
 */
export interface GameConfig {
  /** The root of every random stream (ADR-0009). */
  readonly seed: number;
}
