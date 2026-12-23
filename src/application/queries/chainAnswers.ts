import { CHAIN_BOOK, CHAIN_OPEN } from '@content/missions/chainBook';
import { type ChainDefinition, type ChainId, openChain } from '@domain/missions/Chain';

/** An open great mission (M10-07), with how far it is and what it gives. */
export interface ChainGoal {
  readonly id: ChainId;
  readonly count: number;
  readonly goal: number;
  readonly reward: ChainDefinition['reward'];
}

export interface ChainInfo {
  readonly open: readonly ChainGoal[];
  readonly done: number;
  readonly total: number;
}

/** What the goals' progress is read from. */
export interface ChainFacts {
  readonly workers: number;
  /** Upgrades with at least their first level. */
  readonly upgrades: number;
}

export function chainInfo(done: readonly ChainId[], facts: ChainFacts): ChainInfo {
  return {
    open: openChain(CHAIN_BOOK, done, CHAIN_OPEN).map((entry) => goalOf(entry, facts)),
    done: done.length,
    total: CHAIN_BOOK.length,
  };
}

function goalOf({ id, when, reward }: ChainDefinition, facts: ChainFacts): ChainGoal {
  if ('upgrades' in when) {
    return { id, count: Math.min(facts.upgrades, when.upgrades), goal: when.upgrades, reward };
  }
  // A colony-size stamp counts the workers; any other is earned or not.
  const size = /^workers(\d+)$/.exec(when.stamp)?.[1];
  if (!size) return { id, count: 0, goal: 1, reward };
  return { id, count: Math.min(facts.workers, Number(size)), goal: Number(size), reward };
}
