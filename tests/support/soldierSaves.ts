import { SOLDIER_BALANCE } from '@content/balance/soldiers';
import type { SaveGame } from '@domain/sim/SaveGame';

/** `save` whose colony has made `level` levels of the soldiers' upgrade (M8-01b). */
export function withLevel(save: SaveGame, level: number): SaveGame {
  const copy = structuredClone(save) as unknown as {
    world: { colony: { projects: { levels: Record<string, number> } } };
  };
  copy.world.colony.projects.levels.soldierRearing = level;
  return copy as unknown as SaveGame;
}

/** `save` whose `count` youngest workers grew up as soldiers, and their ids. */
export function withSoldiers(save: SaveGame, count: number): { save: SaveGame; ids: number[] } {
  const copy = structuredClone(save) as unknown as {
    world: {
      colony: {
        ants: { id: number; caste: string; bornAt: number; size: number; soldier: boolean }[];
      };
    };
  };
  const youngest = copy.world.colony.ants
    .filter((ant) => ant.caste === 'worker')
    .sort((a, b) => b.bornAt - a.bornAt)
    .slice(0, count);
  for (const ant of youngest) {
    ant.soldier = true;
    ant.size = SOLDIER_BALANCE.carryGain;
  }
  return { save: copy as unknown as SaveGame, ids: youngest.map((ant) => ant.id) };
}
