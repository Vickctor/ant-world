import type { GameViewInput } from './GameViewInput';

/** The player is giving an order: a tool is armed, or a squad waits for one. */
export function isOrdering(
  input: Pick<GameViewInput, 'directives' | 'squads' | 'guards' | 'works' | 'drawing' | 'dig'>,
): boolean {
  const { directives, squads, guards, works, drawing, dig } = input;
  if (directives.tool || squads.selected !== null) return true;
  return Boolean(
    squads.armed || guards.armed || works.controller.armed || drawing.armed || dig.armed,
  );
}
