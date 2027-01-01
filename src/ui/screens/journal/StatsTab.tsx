import type { StatsPresenter, StatsViewModel } from '@application/presenters/StatsPresenter';
import type { ViewModelSource } from '@application/presenters/ViewModelSource';
import { useViewModel } from '../../hooks/useViewModel';
import { t } from '../../i18n/t';
import { StatsChartView } from './StatsChartView';
import styles from './StatsTab.module.css';
import { statsSentence } from './statsText';

const RANGES = ['week', 'month', 'all'] as const;

export interface StatsTabProps {
  readonly stats: ViewModelSource<StatsViewModel> & Pick<StatsPresenter, 'show'>;
}

/**
 * The field journal's statistics (M2-07e, ADR-0040, ADR-0045): five charts over a week, a month
 * or the whole story, each with what the data shows and, where it makes sense, an estimate.
 */
export function StatsTab({ stats }: StatsTabProps) {
  const model = useViewModel(stats);
  return (
    <section className={styles.tab} data-testid="journal-stats">
      <fieldset className={styles.ranges} aria-label={t('stats.ranges.label')}>
        {RANGES.map((range) => (
          <button
            key={range}
            type="button"
            aria-pressed={model.range === range}
            className={styles.range}
            onClick={() => stats.show(range)}
            data-testid={`stats-range-${range}`}
          >
            {t(`stats.ranges.${range}`)}
          </button>
        ))}
      </fieldset>
      {model.days.length <= 1 && <p className={styles.note}>{t('stats.early')}</p>}
      {model.charts.map((chart) => (
        <article key={chart.id} className={styles.entry}>
          <h3 className={styles.title}>{t(`stats.charts.${chart.id}`)}</h3>
          <StatsChartView chart={chart} days={model.days} today={model.today} />
          <p className={styles.sentence} data-testid="stats-trend">
            {chart.trend
              ? statsSentence(chart.id, chart.trend, 'trend', model.simple)
              : t('stats.few')}
          </p>
          {chart.forecast && (
            <p className={styles.forecast} data-testid="stats-forecast">
              {statsSentence(chart.id, chart.forecast, 'forecast', model.simple)}{' '}
              <em className={styles.estimate}>({t('stats.estimate')})</em>
            </p>
          )}
        </article>
      ))}
    </section>
  );
}
