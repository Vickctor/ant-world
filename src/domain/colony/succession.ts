import type { EventSink } from '../core/DomainEvent';
import { type Mg, mg } from '../core/units';
import type { DifficultyPolicy } from '../difficulty/DifficultyPolicy';
import { STAGE_EGG, STAGE_LARVA } from './broodData';
import type { Colony } from './Colony';
import type { DeathCause } from './Corpses';

/** A new queen being raised after the old one's death (M10-08, schema 67). */
export interface Succession {
  /** 0 … 1: how far the raising is. */
  progress: number;
  /** The chamber the new queen will live in (Zone.id): the old one's. */
  chamber: number;
}

/** What raising a successor costs and takes (content/balance/mortality.ts). */
export interface SuccessionBalance {
  readonly proteinMg: number;
  readonly raiseBioDays: number;
}

/** Whether the colony has what a successor is raised from: a young one and the food. */
export function canRaiseQueen({ brood, stores }: Colony, proteinMg: number): boolean {
  if (brood.count(STAGE_EGG) + brood.count(STAGE_LARVA) === 0) return false;
  return stores.amount('protein') >= proteinMg;
}

/** Whether the queen's strength may run out: always, or only where she can be followed. */
export function queenCanBeLost(
  colony: Colony,
  difficulty: DifficultyPolicy,
  { proteinMg }: SuccessionBalance,
): boolean {
  return difficulty.queenDies || (difficulty.queenSucceeds && canRaiseQueen(colony, proteinMg));
}

export interface QueenDeath {
  readonly cause: DeathCause;
  readonly bioMs: number;
  readonly massMg: number;
}

/**
 * The queen dies (M10-08, ADR-0138). Where the mode lets the colony follow her and it has
 * brood and protein, a young one is set aside at once, so the successor cannot fall through.
 */
export function loseQueen(
  colony: Colony,
  succeeds: boolean,
  balance: SuccessionBalance,
  death: QueenDeath,
  events: EventSink,
): void {
  const { queen } = colony;
  if (!queen) return;
  if (succeeds && canRaiseQueen(colony, balance.proteinMg)) {
    setAsideYoung(colony);
    colony.stores.withdraw('protein', mg(balance.proteinMg) as Mg);
    colony.succession = { progress: 0, chamber: queen.chamber };
  }
  colony.lose(queen, death.cause, death.bioMs, death.massMg, events);
}

/** One young one of the oldest stage that can still become a queen: a larva, else an egg. */
function setAsideYoung({ brood }: Colony): void {
  for (const stage of [STAGE_LARVA, STAGE_EGG]) {
    for (let k = 0; k < brood.size; k++) {
      if (brood.stageAt(k) !== stage) continue;
      brood.take(k, 1);
      return;
    }
  }
}
