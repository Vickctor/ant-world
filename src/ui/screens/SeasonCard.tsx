import type { ViewModelSource } from '@application/presenters/ViewModelSource';
import type { YearPresenter, YearViewModel } from '@application/presenters/YearPresenter';
import { useViewModel } from '../hooks/useViewModel';
import { t } from '../i18n/t';
import { SeasonSummary } from './journal/YearTab';
import styles from './MissionsCard.module.css';

export interface SeasonCardProps {
  readonly year: ViewModelSource<YearViewModel> & Pick<YearPresenter, 'see'>;
  /** Opens the journal at the year's page. */
  readonly onOpen: () => void;
}

/** A season is over (M10-10): what became of its goals, until the player has seen it. */
export function SeasonCard({ year, onOpen }: SeasonCardProps) {
  const info = useViewModel(year).year;
  const latest = info && info.unseen > 0 ? info.records[0] : undefined;
  if (!latest) return null;
  const open = () => {
    year.see();
    onOpen();
  };
  return (
    <section className={styles.card} aria-label={t('year.card')} data-testid="season-card">
      <h2 className={styles.title}>{t('year.card')}</h2>
      <div className={styles.season}>
        <SeasonSummary record={latest} />
      </div>
      <button type="button" className={styles.open} onClick={open} data-testid="season-card-open">
        {t('year.openAlbum')}
      </button>
      <button type="button" className={styles.open} onClick={() => year.see()}>
        {t('year.dismiss')}
      </button>
    </section>
  );
}
