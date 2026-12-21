import type { ColonyController } from '@application/controllers/ColonyController';
import type {
  CrewKind,
  DirectivesViewModel,
  WorkShareRow,
} from '@application/presenters/DirectivesPresenter';
import type { ShareTable } from '@domain/labor/WorkShares';
import { Fragment, type MouseEvent, useEffect, useState } from 'react';
import { formatInteger } from '../i18n/format';
import { t } from '../i18n/t';
import { CountField } from './CountField';
import styles from './CrewSection.module.css';

/** An arrow moves one worker, with Shift this many. */
const BIG_STEP = 10;

/**
 * The colony's workers by work, in whole ants (MS-01b, ADR-0062): the free ones first, then a
 * row for each work. The device's setting says what sets a row: arrows by the ant, or a slider
 * in percent (MS-01c). A row takes only from the free ones and gives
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
  const { inSquads } = model;
  const free = Math.max(0, shown.reserve - inSquads);
  const write = (count: number) =>
    model.unit === 'percent'
      ? t('units.percent', { value: workers > 0 ? Math.round((count * 100) / workers) : 0 })
      : formatInteger(count);
  const Row = model.unit === 'percent' ? PercentRow : CountRow;
  const row = (r: WorkShareRow) => (
    <Fragment key={r.kind}>
      <Row
        row={r}
        now={nowText(r, model.sugarFull)}
        assigned={shown[r.kind]}
        free={free}
        workers={workers}
        write={write}
        onAssign={(count) => setAsked(controller.assign(shown, r.kind, count, inSquads))}
      />
      {r.kind === 'tend' && <EatAphids on={model.eatAphids} controller={controller} />}
    </Fragment>
  );
  return (
    <>
      <div className={styles.free} data-testid="crew-free" data-count={free}>
        <span className={styles.name}>{t('directives.free.title')}</span>
        <span className={styles.freeCount}>{write(free)}</span>
        <p className={styles.hint}>
          {t(free > 0 ? 'directives.free.hint' : 'directives.free.none')}
          {inSquads > 0 && ` ${t('directives.free.inSquads', { count: formatInteger(inSquads) })}`}
        </p>
      </div>
      <h3 className={styles.group}>{t('directives.group.outside')}</h3>
      <ul className={styles.works}>{model.works.filter((r) => r.kind !== 'nurse').map(row)}</ul>
      <h3 className={styles.group}>{t('directives.group.inside')}</h3>
      <ul className={styles.works}>{model.works.filter((r) => r.kind === 'nurse').map(row)}</ul>
    </>
  );
}

interface CrewRowProps {
  row: WorkShareRow;
  /** How many do it now, and why the rest wait. */
  now: string;
  assigned: number;
  free: number;
  workers: number;
  write: (count: number) => string;
  onAssign: (count: number) => void;
}

/** One work set by arrows, in ants: its name, how many do it now, the number to type between them. */
function CountRow({ row, now, assigned, free, onAssign }: CrewRowProps) {
  const work = t(`directives.work.${row.kind}`);
  const step = (event: MouseEvent) => (event.shiftKey ? BIG_STEP : 1);
  return (
    <li className={styles.countWork} title={t(`directives.workHint.${row.kind}`)}>
      <span className={styles.name}>{work}</span>
      <span className={styles.now} data-testid={`crew-now-${row.kind}`}>
        {now}
      </span>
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
        <CountField
          value={assigned}
          label={t('directives.count', { work })}
          className={styles.field}
          testId={`crew-count-${row.kind}`}
          onCount={onAssign}
        />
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

/**
 * One work set by a slider, in percent of the whole colony. A notch is one ant, so it only
 * stands where whole ants are; every row has the same scale, and stops where the free ones
 * run out.
 */
function PercentRow({ row, now, assigned, workers, write, onAssign }: CrewRowProps) {
  const id = `work-share-${row.kind}`;
  return (
    <li className={styles.percentWork} title={t(`directives.workHint.${row.kind}`)}>
      <label htmlFor={id} className={styles.name}>
        {t(`directives.work.${row.kind}`)}
      </label>
      <span className={styles.now} data-testid={`crew-now-${row.kind}`}>
        {now}
      </span>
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
      <output htmlFor={id} className={styles.count} data-testid={`crew-count-${row.kind}`}>
        {write(assigned)}
      </output>
    </li>
  );
}

/**
 * The tenders' choice under their row (M5-02h, ADR-0102): in a protein shortage they may take
 * aphids of the surplus home as protein.
 */
function EatAphids({ on, controller }: { on: boolean; controller: ColonyController }) {
  return (
    <li className={styles.choice} title={t('directives.eatAphids.hint')}>
      <label>
        <input
          type="checkbox"
          checked={on}
          data-testid="crew-eat-aphids"
          onChange={(event) => controller.setEatAphids(event.target.checked)}
        />{' '}
        {t('directives.eatAphids.label')}
      </label>
    </li>
  );
}

/** How many do it now; tenders without honeydew room say they wait for it (M5-02h). */
function nowText(row: WorkShareRow, sugarFull: boolean): string {
  const working = formatInteger(row.working);
  if (row.kind === 'tend' && sugarFull && row.searching > 0) {
    return t('directives.waitingSugar', { working, waiting: formatInteger(row.searching) });
  }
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

const KINDS: readonly CrewKind[] = ['forage', 'tend', 'clean', 'dig', 'scout', 'nurse', 'guard'];
