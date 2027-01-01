import type { ViewModelSource } from '@application/presenters/ViewModelSource';
import type { YearPresenter, YearViewModel } from '@application/presenters/YearPresenter';
import type { SeasonGoalInfo, YearInfo } from '@application/queries/yearAnswers';
import { useEffect } from 'react';
import { useViewModel } from '../../hooks/useViewModel';
import { formatInteger } from '../../i18n/format';
import { t } from '../../i18n/t';
import type { FlightProps } from '../queen/FlightSection';
import { chronicleSentence } from './chronicleSentences';
import { FlightAlbum } from './FlightAlbum';
import styles from './MissionsTab.module.css';

type Record = YearInfo['records'][number];
export interface YearTabProps {
  readonly year: YearPage;
  /** The nuptial flights (M6). */
  readonly flight?: FlightProps['flight'] | undefined;
}

type YearPage = ViewModelSource<YearViewModel> & Pick<YearPresenter, 'see'>;

/**
 * The year's page (M10-10): the season's goals, then the album of the seasons over, year by
 * year; in winter also the plan for the spring.
 */
export function YearTab({ year, flight }: YearTabProps) {
  const info = useViewModel(year).year;
  const unseen = info?.unseen ?? 0;
  useEffect(() => {
    if (unseen > 0) year.see();
  }, [unseen, year]);
  if (!info) return <p className={styles.hint}>{t('year.none')}</p>;
  const title = { year: formatInteger(info.year), season: t(`year.season.${info.season}`) };
  return (
    <div data-testid="journal-year">
      <h2 className={styles.title}>{t('year.title', title)}</h2>
      <ul className={styles.list}>
        {info.goals.map((goal) => (
          <Goal key={goal.id} goal={goal} />
        ))}
      </ul>
      {info.season === 'winter' && <p className={styles.hint}>{t('year.springPlan')}</p>}
      {flight && <FlightAlbum flight={flight} />}
      <h2 className={styles.title}>{t('year.album')}</h2>
      {info.records.length === 0 && <p className={styles.hint}>{t('year.albumEmpty')}</p>}
      {info.records.map((record) => (
        <SeasonSummary key={`${record.year}-${record.season}`} record={record} />
      ))}
    </div>
  );
}

function Goal({ goal }: { readonly goal: SeasonGoalInfo }) {
  const { progress } = goal;
  return (
    <li className={styles.place} data-testid={`year-goal-${goal.id}`}>
      <p className={styles.name}>
        {goal.met ? '✓ ' : ''}
        {t(`year.goal.${goal.id}`)}
      </p>
      {progress && (
        <p className={styles.how}>
          {t('missions.progress.count', {
            count: formatInteger(progress.count),
            goal: formatInteger(progress.goal),
          })}
        </p>
      )}
    </li>
  );
}

/** One season of the album: its goals, the workers at its end and the lines that mattered. */
export function SeasonSummary({ record }: { readonly record: Record }) {
  const title = { year: formatInteger(record.year), season: t(`year.season.${record.season}`) };
  return (
    <section>
      <h3 className={styles.name}>{t('year.title', title)}</h3>
      <p className={styles.how}>{t('year.workers', { count: formatInteger(record.workers) })}</p>
      {record.goals.map((goal) => (
        <p key={goal.id} className={styles.how}>
          {t(goal.met ? 'year.met' : 'year.missed', { goal: t(`year.goal.${goal.id}`) })}
        </p>
      ))}
      {record.lines.map((line) => (
        <p key={`${line.worldMs}-${line.kind}-${line.antId}`} className={styles.how}>
          {chronicleSentence({ ...line, key: line.worldMs })}
        </p>
      ))}
    </section>
  );
}
