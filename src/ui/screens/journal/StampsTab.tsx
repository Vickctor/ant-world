import type { StampCell, StampRow, StampsViewModel } from '@application/presenters/StampsPresenter';
import type { ViewModelSource } from '@application/presenters/ViewModelSource';
import type { StampId } from '@domain/progress/Stamp';
import { type CSSProperties, Fragment, type ReactNode, useEffect, useRef, useState } from 'react';
import { PostageStamp } from '../../components/PostageStamp';
import { useViewModel } from '../../hooks/useViewModel';
import { itemCentre, lineEnd, useWrapColumns } from '../../hooks/useWrapColumns';
import { dayCount, formatDate, formatInteger } from '../../i18n/format';
import { t } from '../../i18n/t';
import styles from './FieldJournal.module.css';

export interface StampsTabProps {
  readonly stamps: ViewModelSource<StampsViewModel>;
  /** The player looked at the stamps: the new ones are not new any more. */
  readonly onSee: () => void;
}

/**
 * The field journal's stamps (M2-07, ADR-0041): the four rows, earned stamps and the empty
 * places with their goals; a chosen stamp's day, its one sentence and where it comes from,
 * opened right under the line of the stamp, pointing at it.
 * The ones new when the page opened stay marked while it is open.
 */
export function StampsTab({ stamps, onSee }: StampsTabProps) {
  const vm = useViewModel(stamps);
  const [fresh] = useState(() => freshIds(vm.rows));
  const [chosen, setChosen] = useState<StampId | null>(() => fresh.values().next().value ?? null);
  const see = useRef(onSee);
  see.current = onSee;
  useEffect(() => {
    if (vm.unseen > 0) see.current();
  }, [vm.unseen]);
  const cell = vm.rows.flatMap((row) => row.stamps).find((stamp) => stamp.id === chosen) ?? null;
  return (
    <div className={styles.stampsTab} data-testid="journal-stamps">
      <p className={styles.count}>
        {t('stamps.count', { earned: formatInteger(vm.earned), total: formatInteger(vm.total) })}
      </p>
      {vm.rows.map((row) => (
        <StampRowView
          key={row.group}
          row={row}
          chosen={chosen}
          fresh={fresh}
          onChoose={(id) => setChosen(id === chosen ? null : id)}
          detail={(pointerPx) => (
            <StampDetail cell={cell} since={vm.sinceWorldMs} pointerPx={pointerPx} />
          )}
        />
      ))}
      {cell ? null : <p className={styles.detailHint}>{t('stamps.detail.pick')}</p>}
    </div>
  );
}

interface StampRowViewProps {
  readonly row: StampRow;
  readonly chosen: StampId | null;
  readonly fresh: ReadonlySet<StampId>;
  readonly onChoose: (id: StampId) => void;
  /** The chosen stamp's detail, its notch `pointerPx` from the left. */
  readonly detail: (pointerPx: number) => ReactNode;
}

/** One group's stamps; the chosen one's detail opens after the last stamp of its line. */
function StampRowView({ row, chosen, fresh, onChoose, detail }: StampRowViewProps) {
  const ref = useRef<HTMLDivElement>(null);
  const layout = useWrapColumns(ref);
  const at = row.stamps.findIndex((stamp) => stamp.id === chosen);
  const end = at < 0 ? -1 : lineEnd(at, row.stamps.length, layout.columns);
  return (
    <section className={styles.row} data-group={row.group}>
      <h2 className={styles.rowTitle}>{t(`stamps.group.${row.group}`)}</h2>
      <div className={styles.stamps} ref={ref}>
        {row.stamps.map((stamp, index) => (
          <Fragment key={stamp.id}>
            <PostageStamp
              id={stamp.id}
              value={stamp.value}
              earned={stamp.earned !== null}
              fresh={fresh.has(stamp.id)}
              stamping={fresh.has(stamp.id)}
              selected={stamp.id === chosen}
              onSelect={() => onChoose(stamp.id)}
            />
            {index === end ? detail(itemCentre(at, layout)) : null}
          </Fragment>
        ))}
      </div>
    </section>
  );
}

/** The chosen stamp up close, under its line, its notch pointing up at it. */
function StampDetail({
  cell,
  since,
  pointerPx,
}: {
  cell: StampCell | null;
  since: number | null;
  pointerPx: number;
}) {
  if (!cell) return null;
  const { id, earned } = cell;
  const pointer = { '--pointer-x': `${pointerPx}px` } as CSSProperties;
  return (
    <section
      className={styles.detail}
      style={pointer}
      aria-live="polite"
      data-testid="journal-stamp-detail"
    >
      <PostageStamp id={id} value={cell.value} earned={earned !== null} size="large" />
      <div className={styles.detailText}>
        <h3 className={styles.detailTitle}>{t(`stamps.name.${id}`)}</h3>
        {earned ? (
          <>
            <p className={styles.detailWhen}>
              {t('stamps.detail.earned', {
                date: formatDate(earned.worldMs),
                day: formatInteger(dayCount(since ?? earned.worldMs, earned.worldMs)),
              })}
            </p>
            <p className={styles.fact}>{t(`stamps.fact.${id}`)}</p>
            <p className={styles.source}>
              {t('stamps.detail.source', { source: t(`stamps.source.${id}`) })}
            </p>
          </>
        ) : (
          <>
            <p className={styles.detailWhen}>{t('stamps.detail.missing')}</p>
            <p className={styles.fact}>{t(`stamps.goal.${id}`)}</p>
          </>
        )}
      </div>
    </section>
  );
}

function freshIds(rows: readonly StampRow[]): ReadonlySet<StampId> {
  const ids = new Set<StampId>();
  for (const row of rows) {
    for (const stamp of row.stamps) if (stamp.fresh) ids.add(stamp.id);
  }
  return ids;
}
