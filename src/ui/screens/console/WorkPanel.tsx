import type { ColonyController } from '@application/controllers/ColonyController';
import type {
  CrewKind,
  DirectivesViewModel,
  WorkShareRow,
} from '@application/presenters/DirectivesPresenter';
import type { ViewModelSource } from '@application/presenters/ViewModelSource';
import type { ShareTable } from '@domain/labor/WorkShares';
import { type MouseEvent, useEffect, useState } from 'react';
import { useViewModel } from '../../hooks/useViewModel';
import { formatInteger } from '../../i18n/format';
import { t } from '../../i18n/t';
import { reasonSentence } from '../../reasonSentence';
import { CountField } from '../CountField';
import styles from './WorkPanel.module.css';

/** A button moves one worker, with Shift this many. */
const BIG_STEP = 10;

export interface WorkPanelProps {
  readonly panel: ViewModelSource<DirectivesViewModel>;
  readonly controller: ColonyController;
  /** Whether the split's details are open above the console, and their switch. */
  readonly details: boolean;
  readonly onDetails: () => void;
}

/**
 * The work split in the console (MS-01b, ADR-0062; ADR-0105): the free ants on top, then a row
 * for each work with − and +. A row takes only from the free ones and gives back to them. While
 * the model catches up (the next tick) the panel shows the split it asked for.
 */
export function WorkPanel({ panel, controller, details, onDetails }: WorkPanelProps) {
  const model = useViewModel(panel);
  const [asked, setAsked] = useState<ShareTable | null>(null);
  const { shares } = model;
  useEffect(() => {
    if (asked && shares && (same(asked, shares) || total(asked) !== total(shares))) setAsked(null);
  }, [asked, shares]);
  if (!model.available || !shares) return null;
  const shown = asked ?? shares;
  const workers = total(shown);
  const free = Math.max(0, shown.reserve - model.inSquads);
  const write = (count: number) =>
    model.unit === 'percent'
      ? t('units.percent', { value: workers > 0 ? Math.round((count * 100) / workers) : 0 })
      : formatInteger(count);
  return (
    <section
      className={styles.panel}
      aria-label={t('layout.console.workLabel')}
      data-testid="work-panel"
    >
      <div className={styles.head}>
        <button
          type="button"
          className={styles.title}
          aria-expanded={details}
          title={t('layout.console.detailsHint')}
          data-marked={model.shift !== null || undefined}
          data-testid="colony-panel-open"
          onClick={onDetails}
        >
          {t('layout.console.work')}
          <span className={styles.more} aria-hidden="true">
            ⋯
          </span>
        </button>
        <span
          className={styles.free}
          title={t(free > 0 ? 'directives.free.hint' : 'directives.free.none')}
          data-testid="crew-free"
          data-count={free}
        >
          {t('layout.console.free', { free: write(free) })}
        </span>
      </div>
      <ul className={styles.rows}>
        {model.works.map((row) => (
          <Row
            key={row.kind}
            row={row}
            assigned={shown[row.kind]}
            free={free}
            workers={workers}
            percent={model.unit === 'percent'}
            write={write}
            onAssign={(count) =>
              setAsked(controller.assign(shown, row.kind, count, model.inSquads))
            }
          />
        ))}
      </ul>
    </section>
  );
}

function Row(props: {
  row: WorkShareRow;
  assigned: number;
  free: number;
  workers: number;
  /** The device's setting (MS-01c): a slider in percent instead of − and +. */
  percent: boolean;
  write: (count: number) => string;
  onAssign: (count: number) => void;
}) {
  const { row, assigned, free, write, onAssign } = props;
  const work = t(`directives.work.${row.kind}`);
  const step = (event: MouseEvent) => (event.shiftKey ? BIG_STEP : 1);
  const why = row.reason ? ` ${reasonSentence(row.reason)}` : '';
  const hint = `${t(`directives.workHint.${row.kind}`)} ${nowText(row)}${why}`;
  if (props.percent) {
    return (
      <li className={styles.row} title={hint}>
        <span className={styles.name}>{t(`layout.work.${row.kind}`)}</span>
        <input
          className={styles.slider}
          type="range"
          min={0}
          max={props.workers}
          step={1}
          value={assigned}
          aria-label={work}
          aria-valuetext={write(assigned)}
          data-testid={`work-share-${row.kind}`}
          onChange={(event) => onAssign(Number(event.target.value))}
        />
        <output className={styles.count} data-testid={`crew-count-${row.kind}`}>
          {write(assigned)}
        </output>
      </li>
    );
  }
  return (
    <li className={styles.row} title={hint}>
      <span className={styles.name}>{t(`layout.work.${row.kind}`)}</span>
      <button
        type="button"
        className={styles.step}
        aria-label={t('directives.less', { work })}
        disabled={assigned === 0}
        data-testid={`crew-less-${row.kind}`}
        onClick={(event) => onAssign(assigned - step(event))}
      >
        −
      </button>
      <CountField
        value={assigned}
        label={t('directives.count', { work })}
        className={styles.count}
        testId={`crew-count-${row.kind}`}
        onCount={onAssign}
      />
      <button
        type="button"
        className={styles.step}
        aria-label={t('directives.more', { work })}
        disabled={free === 0}
        data-testid={`crew-more-${row.kind}`}
        onClick={(event) => onAssign(assigned + step(event))}
      >
        +
      </button>
    </li>
  );
}

/** How many do it now, and how many still search. */
function nowText(row: WorkShareRow): string {
  const working = formatInteger(row.working);
  return row.searching > 0
    ? t('directives.searching', { working, searching: formatInteger(row.searching) })
    : t('directives.working', { count: working });
}

const KINDS: readonly CrewKind[] = ['forage', 'tend', 'clean', 'dig', 'scout', 'nurse', 'guard'];

function total(shares: ShareTable): number {
  return KINDS.reduce((sum, kind) => sum + shares[kind], shares.reserve);
}

function same(a: ShareTable, b: ShareTable): boolean {
  return KINDS.every((kind) => a[kind] === b[kind]);
}
