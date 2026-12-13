/**
 * The colony's life phases. Each has its own time policy (see TimePolicy):
 * the landing after the nuptial flight (the queen sheds her wings and digs in), the founding
 * (accelerated, up to the first workers), then the established colony (ADR-0013).
 */
export const GAME_PHASES = ['landing', 'founding', 'established'] as const;

export type GamePhase = (typeof GAME_PHASES)[number];

export function isGamePhase(value: unknown): value is GamePhase {
  return (GAME_PHASES as readonly unknown[]).includes(value);
}
