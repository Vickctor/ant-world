import type { ViewModelSource } from '@application/presenters/ViewModelSource';
import type { WildRow, WildsViewModel } from '@application/presenters/WildsPresenter';
import { useViewModel } from '../hooks/useViewModel';
import { formatInteger } from '../i18n/format';
import { t } from '../i18n/t';
import { EventStrip } from './actions/EventStrip';
import styles from './buildings/BuildingsSheet.module.css';
import upgradeStyles from './upgrades/UpgradesPage.module.css';

export interface WildsProps {
  readonly wilds: ViewModelSource<WildsViewModel>;
}

/** The special areas on the buildings' sheet (M7-07): each one's stage, food and peril. */
export function WildsSection({ wilds }: WildsProps) {
  const { places } = useViewModel(wilds);
  if (places.length === 0) return null;
  return (
    <section data-testid="wilds">
      <h2 className={styles.heading}>{t('wilds.title')}</h2>
      <p className={styles.hint}>{t('wilds.hint')}</p>
      <ul className={styles.cards}>
        {places.map((place) => (
          <Place key={place.id} place={place} />
        ))}
      </ul>
    </section>
  );
}

function Place({ place }: { place: WildRow }) {
  const { id, stage, percent, lostToday, danger } = place;
  const known = stage !== 'unknown';
  return (
    <li
      className={known ? styles.place : styles.locked}
      data-testid={`wild-${id}`}
      data-stage={stage}
    >
      <span className={upgradeStyles.name}>
        {known ? t(`wilds.place.${id}.name`) : t('wilds.unknown')}
      </span>
      <span className={styles.state}>
        {t(`wilds.stage.${stage}`, { percent: formatInteger(percent) })}
      </span>
      {known && <span className={styles.state}>{t(`wilds.place.${id}.gives`)}</span>}
      {known && <span className={styles.state}>{t(`wilds.place.${id}.risk`)}</span>}
      {danger && <strong className={styles.state}>{t(`wilds.place.${id}.now`)}</strong>}
      {lostToday > 0 && (
        <span className={styles.state}>
          {t('wilds.lostToday', { count: formatInteger(lostToday) })}
        </span>
      )}
    </li>
  );
}

/** What happened in a special area, told for a while. */
export function WildsNews({ wilds }: WildsProps) {
  const { news } = useViewModel(wilds);
  if (!news) return null;
  const place = t(`wilds.place.${news.place}.name`);
  return (
    <EventStrip
      summary={t(`wilds.news.${news.what}`, { place })}
      testId="wilds-news"
      data={{ 'data-what': news.what }}
    />
  );
}
