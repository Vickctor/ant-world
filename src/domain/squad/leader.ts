import { LEADER_BALANCE } from '@content/balance/leader';
import type { Colony } from '../colony/Colony';
import type { BioMs } from '../core/units';
import type { Squad } from './Squad';

/** How many times as well a squad holds an insect with a leader of `led` tasks behind it. */
export function leadershipOf(led: number): number {
  const { base, perDeed, most } = LEADER_BALANCE;
  return 1 + Math.min(most, base + led * perDeed);
}

/** The leadership of `squad` (M10-04): 1 without a leader. Allocates nothing. */
export function leadershipIn(colony: Colony | null, squad: Squad): number {
  const leader = squad.leader === null ? null : (colony?.population.byId(squad.leader) ?? null);
  return leader ? leadershipOf(leader.life.led) : 1;
}

/** `squad` has seen its task through: its leader has one more behind it. */
export function creditLeader(colony: Colony | null, squad: Squad, now: BioMs): void {
  if (squad.leader === null) return;
  colony?.population.byId(squad.leader)?.life.did('led', now);
}
