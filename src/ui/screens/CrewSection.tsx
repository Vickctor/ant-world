import type { ColonyController } from '@application/controllers/ColonyController';
import type {
  CrewKind,
  DirectivesViewModel,
  WorkShareRow,
} from '@application/presenters/DirectivesPresenter';
import type { ShareTable } from '@domain/labor/WorkShares';
import { type MouseEvent, useEffect, useState } from 'react';
import { formatInteger } from '../i18n/format';
import { t } from '../i18n/t';
import styles from './CrewSection.module.css';

/** An arrow moves one worker, with Shift this many. */
const BIG_STEP = 10;

/**
 * The colony's workers by work, in whole ants (MS-01b, ADR-0062): the free ones first, then a
 * row for each work with arrows and a slider. A row takes only from the free ones and gives
 * back to them; the others never move. While the model catches up (the next tick) the section
 * shows the split it asked for.
 */
export function CrewSection({
  model,
  controller,
}: {
  model: DirectivesViewModel;
  controller: ColonyController;
}) {
  const [asked, setAsked] = useState<ShareTable | null>(null);
  const { shares } = model;
  useEffect(() => {
    // Caught up, or the colony has another headcount since: the model's numbers are right.
    if (asked && shares && (same(asked, shares) || total(asked) !== total(shares))) setAsked(null);
  }, [asked, shares]);
  if (!shares) return null;
  const shown = asked ?? shares;
  const workers = total(shown);
  const write = (count: number) =>
    model.unit === 'percent'
      ? t('units.percent', { value: workers > 0 ? Math.round((count * 100) / workers) : 0 })
      : formatInteger(count);
  const row = (r: WorkShareRow) => (
    <CrewRow
      key={r.kind}
      row={r}
      assigned={shown[r.kind]}
      free={shown.reserve}
      workers={workers}
      write={write}
      onAssign={(count) => setAsked(controller.assign(shown, r.kind, count))}
    />
  );
  return (
    <>
      <div className={styles.free} data-testid="crew-free" data-count={shown.reserve}>
        <span className={styles.name}>{t('directives.free.title')}</span>
        <span className={styles.freeCount}>{write(shown.reserve)}</span>
        <p className={styles.hint}>
          {t(shown.reserve > 0 ? 'directives.free.hint' : 'directives.free.none')}
        </p>
      </div>
      <h3 className={styles.group}>{t('directives.group.outside')}</h3>
      <ul className={styles.works}>{model.works.filter((r) => r.kind !== 'nurse').map(row)}</ul>
      <h3 className={styles.group}>{t('directives.group.inside')}</h3>
      <ul className={styles.works}>{model.works.filter((r) => r.kind === 'nurse').map(row)}</ul>
    </>
  );
}

/** One work: its name and how many do it now, the arrows with the number, the slider. */
function CrewRow(props: {
  row: WorkShareRow;
  assigned: number;
  free: number;
  workers: number;
  write: (count: number) => string;
  onAssign: (count: number) => void;
}) {
  const { row, assigned, free, workers, write, onAssign } = props;
  const id = `work-share-${row.kind}`;
  const work = t(`directives.work.${row.kind}`);
  const step = (event: MouseEvent) => (event.shiftKey ? BIG_STEP : 1);
  return (
    <li className={styles.work} title={t(`directives.workHint.${row.kind}`)}>
      <label htmlFor={id} className={styles.name}>
        {work}
      </label>
      <span className={styles.now} data-testid={`crew-now-${row.kind}`}>
        {nowText(row)}
      </span>
      {/* The whole colony's scale, so the rows compare; it stops where the free ones run out. */}
      <input
        id={id}
        className={styles.slider}
        type="range"
        min={0}
        max={workers}
        step={1}
        value={assigned}
        aria-valuetext={write(assigned)}
        data-testid={id}
        onChange={(event) => onAssign(Number(event.target.value))}
      />
      <span className={styles.stepper}>
        <button
          type="button"
          className={styles.arrow}
          aria-label={t('directives.less', { work })}
          title={t('directives.less', { work })}
          disabled={assigned === 0}
          data-testid={`crew-less-${row.kind}`}
          onClick={(event) => onAssign(assigned - step(event))}
        >
          ‹
        </button>
        <output htmlFor={id} className={styles.count} data-testid={`crew-count-${row.kind}`}>
          {write(assigned)}
        </output>
        <button
          type="button"
          className={styles.arrow}
          aria-label={t('directives.more', { work })}
          title={t('directives.more', { work })}
          disabled={free === 0}
          data-testid={`crew-more-${row.kind}`}
          onClick={(event) => onAssign(assigned + step(event))}
        >
          ›
        </button>
      </span>
    </li>
  );
}

function nowText(row: WorkShareRow): string {
  const working = formatInteger(row.working);
  return row.searching > 0
    ? t('directives.searching', { working, searching: formatInteger(row.searching) })
    : t('directives.working', { count: working });
}

function total(shares: ShareTable): number {
  return KINDS.reduce((sum, kind) => sum + shares[kind], shares.reserve);
}

function same(a: ShareTable, b: ShareTable): boolean {
  return KINDS.every((kind) => a[kind] === b[kind]);
}

const KINDS: readonly CrewKind[] = ['forage', 'tend', 'clean', 'dig', 'scout', 'nurse'];
