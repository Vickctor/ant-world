import type { RegionId } from '../world/Region';
import type { LaborParts } from './ColonyLabor';

/** A pose with nothing in it, for the slot left empty. */
function emptyPose(length: number): number[] {
  return new Array<number>(length).fill(0);
}

/**
 * Frees ant slot `i` of the colony's work (its ant died or left, M2-03): the ants after it
 * move down a slot, in their order, as they do in the population, so a game loaded later
 * (whose slots follow the population) goes on exactly as this one. The movement's slots are
 * copied through its own save and restore, which carry everything a slot holds, and keep the
 * cells' occupancy right. Rare (an ant dies), so it may allocate.
 */
export function removeSlot(parts: Pick<LaborParts, 'agents' | 'moves' | 'route'>, i: number): void {
  const { agents, moves, route } = parts;
  const n = agents.count;
  if (i < 0 || i >= n) throw new RangeError(`No ant in slot ${i}`);
  const floats = moves.poseState(i).length;
  for (let j = i; j < n - 1; j++) {
    const from = j + 1;
    moves.restore(
      j,
      (moves.region[from] ?? 0) as RegionId,
      moves.cell[from] ?? -1,
      moves.target[from] ?? -1,
      moves.speed[from] ?? 0,
      moves.poseState(from),
    );
  }
  // The last slot is empty now: it counts in no cell.
  moves.restore(n - 1, (moves.region[n - 1] ?? 0) as RegionId, -1, -1, 0, emptyPose(floats));
  route.goalRegion.copyWithin(i, i + 1, n);
  route.goalCell.copyWithin(i, i + 1, n);
  route.stop.copyWithin(i * 3, (i + 1) * 3, n * 3);
  route.tieBreak.copyWithin(i, i + 1, n);
  route.generation.copyWithin(i, i + 1, n);
  agents.remove(i);
  moves.count = agents.count;
}
