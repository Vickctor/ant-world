import {
  CHRONICLE_FILTERS,
  type ChronicleDay,
  type ChronicleLine,
  type ChronicleViewModel,
} from '@application/presenters/ChroniclePresenter';
import type { ViewModelSource } from '@application/presenters/ViewModelSource';
import type { ChronicleCategory } from '@domain/journal/ChronicleEntry';
import { useState } from 'react';
import { ChronicleIcon } from '../../components/ChronicleIcon';
import { useViewModel } from '../../hooks/useViewModel';
import { formatDate, formatHour, formatInteger } from '../../i18n/format';
import { t } from '../../i18n/t';
import styles from './ChronicleTab.module.css';
import { chronicleDetail, chronicleSentence, lossReason } from './chronicleSentences';

type Filter = ChronicleCategory | 'all';

export interface ChronicleTabProps {
  readonly chronicle: ViewModelSource<ChronicleViewModel>;
  /** Opens the card of ant `antId` (its memorial if it is gone), closing the journal. */
  readonly onShowAnt: (antId: number) => void;
}

/**
 * The field journal's chronicle (M2-07c, ADR-0043): the colony's story by garden day, newest
 * first, each line with its icon, its sentence and „Bővebben”; filtered by category.
 */
export function ChronicleTab({ chronicle, onShowAnt }: ChronicleTabProps) {
  const vm = useViewModel(chronicle);
  const [filter, setFilter] = useState<Filter>('all');
  const days = filtered(vm.days, filter);
  return (
    <div className={styles.tab} data-testid="journal-chronicle">
      <p className={styles.intro}>{t('chronicle.intro')}</p>
      <fieldset className={styles.filters}>
        <legend className={styles.legend}>{t('chronicle.filters')}</legend>
        {CHRONICLE_FILTERS.map((f) => (
          <button
            key={f}
            type="button"
            className={styles.filter}
            aria-pressed={filter === f}
            onClick={() => setFilter(f)}
            data-testid={`chronicle-filter-${f}`}
          >
            {t(`chronicle.filter.${f}`)}
          </button>
        ))}
      </fieldset>
      {days.length === 0 && (
        <p className={styles.hint}>
          {vm.days.length === 0 ? t('chronicle.empty') : t('chronicle.emptyFilter')}
        </p>
      )}
      {days.map((day) => (
        <section key={day.day} className={styles.day} data-testid="chronicle-day">
          <h2 className={styles.date}>{formatDate(day.worldMs)}</h2>
          <ul className={styles.lines}>
            {day.lines.map((line) => (
              <Line key={line.key} line={line} onShowAnt={onShowAnt} />
            ))}
          </ul>
          {day.hidden > 0 && filter === 'all' && (
            <p className={styles.hint} data-testid="chronicle-hidden">
              {t('chronicle.hidden', { count: formatInteger(day.hidden) })}
            </p>
          )}
        </section>
      ))}
    </div>
  );
}

function filtered(days: readonly ChronicleDay[], filter: Filter): readonly ChronicleDay[] {
  if (filter === 'all') return days;
  return days
    .map((day) => ({ ...day, lines: day.lines.filter((line) => line.category === filter) }))
    .filter((day) => day.lines.length > 0);
}

function Line(props: { line: ChronicleLine; onShowAnt: (antId: number) => void }) {
  const { line, onShowAnt } = props;
  const [open, setOpen] = useState(false);
  const antId = line.antId;
  const loss = lossReason(line);
  return (
    <li className={styles.line} data-testid="chronicle-line" data-kind={line.kind}>
      <span className={styles.icon}>
        <ChronicleIcon kind={line.kind} />
      </span>
      <div className={styles.body}>
        <p className={styles.sentence}>
          <span className={styles.time}>{formatHour(line.worldMs)}</span> {chronicleSentence(line)}
        </p>
        {loss && (
          <p className={styles.detail} data-testid="chronicle-loss">
            {loss.text} <cite className={styles.source}>{t('chronicle.source', loss)}</cite>
          </p>
        )}
        {open && <p className={styles.detail}>{chronicleDetail(line)}</p>}
        <div className={styles.actions}>
          <button type="button" className={styles.link} onClick={() => setOpen(!open)}>
            {open ? t('chronicle.less') : t('chronicle.more')}
          </button>
          {antId !== null && (
            <button
              type="button"
              className={styles.link}
              onClick={() => onShowAnt(antId)}
              data-testid="chronicle-show-ant"
            >
              {t('chronicle.showAnt')}
            </button>
          )}
        </div>
      </div>
    </li>
  );
}
