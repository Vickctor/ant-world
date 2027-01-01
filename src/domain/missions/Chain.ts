import type { StampId } from '../progress/Stamp';
import type { UpgradeId } from '../projects/Upgrade';

export const CHAIN_IDS = [
  'firstWorker',
  'aphids',
  'workers25',
  'insect',
  'workers50',
  'rain',
  'firstUpgrade',
  'week',
  'workers100',
  'workers200',
  'year',
  'flight',
] as const;
export type ChainId = (typeof CHAIN_IDS)[number];

/** One great mission (M10-07, ADR-0137): done by a stamp earned, or by upgrades made. */
export interface ChainDefinition {
  readonly id: ChainId;
  readonly when: { readonly stamp: StampId } | { readonly upgrades: number };
  /** Food into the stores (mg), or an upgrade unlocked before its time. */
  readonly reward:
    | { readonly sugar?: number; readonly protein?: number }
    | { readonly unlock: UpgradeId };
}

/** The first `open` goals not done yet, in the book's order. */
export function openChain(
  book: readonly ChainDefinition[],
  done: readonly ChainId[],
  open: number,
): ChainDefinition[] {
  const next: ChainDefinition[] = [];
  for (const entry of book) {
    if (next.length >= open) break;
    if (!done.includes(entry.id)) next.push(entry);
  }
  return next;
}

/** Whether the goals done have unlocked upgrade `id`. */
export function chainUnlocks(
  book: readonly ChainDefinition[],
  done: readonly ChainId[],
  id: UpgradeId,
): boolean {
  return book.some(
    ({ id: goal, reward }) => 'unlock' in reward && reward.unlock === id && done.includes(goal),
  );
}
