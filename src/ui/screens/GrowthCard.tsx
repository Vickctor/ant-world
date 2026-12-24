import type {
  GrowthPresenter,
  GrowthRow,
  GrowthViewModel,
} from '@application/presenters/GrowthPresenter';
import type { ViewModelSource } from '@application/presenters/ViewModelSource';
import { useViewModel } from '../hooks/useViewModel';
import { formatInteger } from '../i18n/format';
import { t } from '../i18n/t';
import { EventStrip } from './actions/EventStrip';
import styles from './GrowthCard.module.css';

export interface GrowthProps {
  readonly growth: ViewModelSource<GrowthViewModel> & Pick<GrowthPresenter, 'rise'>;
}

/** The colony's next growth level (MJ-02): what it lacks, and the button once nothing. */
export function GrowthCard({ growth }: GrowthProps) {
  const model = useViewModel(growth);
  if (!model.shown) return null;
  return (
    <section className={styles.card} data-testid="growth">
      <h3 className={styles.heading}>{headingOf(model)}</h3>
      <GrowthNeeds model={model} onRise={() => growth.rise()} />
    </section>
  );
}

/** The same among the news, as one line that opens. */
export function GrowthNews({ growth }: GrowthProps) {
  const model = useViewModel(growth);
  if (!model.shown) return null;
  const what = newsOf(model);
  return (
    <EventStrip
      summary={t(`growth.news.${what}`, { ants: formatInteger(model.ants) })}
      testId="growth-news"
      data={{ 'data-what': what }}
    >
      <strong>{headingOf(model)}</strong>
      <GrowthNeeds model={model} onRise={() => growth.rise()} />
    </EventStrip>
  );
}

function GrowthNeeds({ model, onRise }: { model: GrowthViewModel; onRise: () => void }) {
  const { points, havePoints } = model;
  return (
    <>
      <p className={styles.hint}>{t(model.held ? 'growth.held' : 'growth.soon')}</p>
      <ul className={styles.needs}>
        {model.rows.map((row) => (
          <Need key={row.id} row={row} />
        ))}
        <Need row={{ id: 'points', count: points, have: havePoints, met: havePoints >= points }} />
      </ul>
      <button
        type="button"
        className={styles.rise}
        disabled={!model.ready}
        onClick={onRise}
        data-testid="growth-rise"
      >
        {t('growth.rise')}
      </button>
    </>
  );
}

function Need({ row }: { row: Omit<GrowthRow, 'id'> & { id: GrowthRow['id'] | 'points' } }) {
  const need = t(`growth.need.${row.id}`);
  const { have, count } = row;
  return (
    <li data-met={row.met} data-testid={`growth-need-${row.id}`}>
      <span aria-hidden="true">{row.met ? '✓' : '○'}</span>{' '}
      {row.id === 'grounds'
        ? need
        : t('growth.row', { have: formatInteger(have), count: formatInteger(count), need })}
      <span className={styles.hidden}> ({t(row.met ? 'growth.met' : 'growth.missing')})</span>
    </li>
  );
}

function headingOf({ level, levels, ants }: GrowthViewModel): string {
  return t('growth.heading', {
    level: formatInteger(level),
    levels: formatInteger(levels),
    ants: formatInteger(ants),
  });
}

function newsOf({ ready, held }: GrowthViewModel) {
  if (ready) return 'ready';
  return held ? 'held' : 'soon';
}
