import { PlayerAnt } from '@domain/player/PlayerAnt';
import { PlayerMotion } from '@domain/player/PlayerMotion';
import type { SystemContext } from '@domain/sim/SimSystem';
import { describe, expect, it } from 'vitest';

function ride(ids: number[], hurt = false, dtSim = 20) {
  const player = new PlayerAnt();
  player.take(7);
  const agents = { ids, count: ids.length, indexOf: (id: number) => ids.indexOf(id) };
  const motion = new PlayerMotion(
    {} as never,
    { runTimes: 2, backTimes: 1, easeS: 0.1, loadedTimes: 1 },
    { pace: 1, outdoorPace: 1 },
    () => 1,
  );
  const state = { labor: { player, agents, moves: {} }, squads: { isHurt: () => hurt } };
  motion.update({ state, dtSim } as unknown as SystemContext);
  return player;
}

describe('the end of a ride (M9-02)', () => {
  it('goes on while she lives', () => {
    expect(ride([3, 7]).id).toBe(7);
  });

  it('ends when she dies, is hurt, or an absence is caught up', () => {
    expect(ride([3]).ended).toBe('died');
    expect(ride([3, 7], true).ended).toBe('hurt');
    expect(ride([3, 7], false, 60_000).ended).toBe('away');
  });
});
