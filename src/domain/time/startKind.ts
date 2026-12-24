import { START_BALANCE } from '@content/balance/start';

/** What a new game of the real calendar starts as (M10-09). */
export type StartKind = 'summer' | 'founding' | 'small';

export function startKind(dayOfYear: number): StartKind {
  const within = ([from, to]: readonly [number, number]) => dayOfYear >= from && dayOfYear <= to;
  if (within(START_BALANCE.summer)) return 'summer';
  return within(START_BALANCE.founding) ? 'founding' : 'small';
}
