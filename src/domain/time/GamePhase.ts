/**
 * The colony's life phases. Each has its own time policy (see TimePolicy):
 * founding in the test tube (accelerated), relocation to the farm, then the established colony.
 */
export const GAME_PHASES = ['founding', 'relocation', 'established'] as const;

export type GamePhase = (typeof GAME_PHASES)[number];

export function isGamePhase(value: unknown): value is GamePhase {
  return (GAME_PHASES as readonly unknown[]).includes(value);
}
