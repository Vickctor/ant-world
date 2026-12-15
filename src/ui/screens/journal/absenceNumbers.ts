import type { AbsenceLedger } from '@domain/journal/AbsenceRecord';
import { formatInteger } from '../../i18n/format';
import { t } from '../../i18n/t';

/** One row of the summary's numbers: what it is, before the absence and now. */
export interface NumberRow {
  readonly key: string;
  readonly label: string;
  readonly before: string;
  readonly now: string;
}

type Row = 'workers' | 'eggs' | 'larvae' | 'pupae' | 'aphids' | 'bodies';
type Share = 'sugar' | 'protein' | 'water';

const COUNTS: readonly (readonly [Row, (ledger: AbsenceLedger) => number])[] = [
  ['workers', (ledger) => ledger.workers],
  ['eggs', (ledger) => ledger.eggs],
  ['larvae', (ledger) => ledger.larvae],
  ['pupae', (ledger) => ledger.pupae],
  ['aphids', (ledger) => ledger.aphids],
  ['bodies', (ledger) => ledger.bodiesInNest],
];
const SHARES: readonly Share[] = ['sugar', 'protein', 'water'];

/** The colony before the absence and now, as the summary's table shows it (M2-06). */
export function absenceNumbers(before: AbsenceLedger, now: AbsenceLedger): NumberRow[] {
  const rows: NumberRow[] = [];
  for (const [key, of] of COUNTS.slice(0, 4)) rows.push(count(key, of(before), of(now)));
  for (const key of SHARES) rows.push(row(key, store(before, key), store(now, key)));
  for (const [key, of] of COUNTS.slice(4)) rows.push(count(key, of(before), of(now)));
  rows.push(
    row('nestWaste', mg(before.nestWasteMg), mg(now.nestWasteMg)),
    row('queen', condition(before.queenCondition), condition(now.queenCondition)),
  );
  return rows;
}

function count(key: Row, before: number, now: number): NumberRow {
  return row(key, formatInteger(before), formatInteger(now));
}

function row(key: Row | Share | 'nestWaste' | 'queen', before: string, now: string): NumberRow {
  return { key, label: t(`journal.away.row.${key}`), before, now };
}

/** A store's meter; none once no ant is left (an empty colony needs nothing, M2-06). */
function store(ledger: AbsenceLedger, key: Share): string {
  const empty = ledger.workers === 0 && ledger.queenCondition === null;
  return empty ? t('journal.away.none') : percent(ledger[key]);
}

function percent(level: number): string {
  return t('units.percent', { value: formatInteger(level) });
}

function mg(value: number): string {
  return t('units.mg', { value: formatInteger(value) });
}

function condition(value: number | null): string {
  return value === null ? t('journal.away.none') : percent(value * 100);
}
