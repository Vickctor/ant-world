import type { FlightViewModel } from '@application/presenters/FlightPresenter';
import type { ViewModelSource } from '@application/presenters/ViewModelSource';
import { useViewModel } from '../../hooks/useViewModel';
import { formatInteger } from '../../i18n/format';
import { t } from '../../i18n/t';
import { Stars } from './FlightArt';
import art from './FlightArt.module.css';
import styles from './MissionsTab.module.css';

/** Every year's flight, newest first, and the hard years that went by without one (M6-02). */
export function FlightAlbum({ flight }: { readonly flight: ViewModelSource<FlightViewModel> }) {
  const { page, flights, hardYears } = useViewModel(flight);
  if (!page) return null;
  const years = [
    ...flights.map((record) => ({ year: record.year, record })),
    ...hardYears.map((year) => ({ year, record: null })),
  ].sort((a, b) => b.year - a.year);
  return (
    <section className={art.album} data-testid="flight-album">
      <h2 className={styles.title}>{t('flight.album.title')}</h2>
      {years.length === 0 && <p className={styles.hint}>{t('flight.album.none')}</p>}
      {years.map(({ year, record }) => (
        <div key={year}>
          {record && <Stars count={record.stars} />}
          <p className={styles.how}>
            {record
              ? t('flight.album.line', {
                  year: formatInteger(year),
                  away: formatInteger(record.queensAway),
                  queens: formatInteger(record.queens),
                })
              : t('flight.album.hard', { year: formatInteger(year) })}
          </p>
        </div>
      ))}
    </section>
  );
}
