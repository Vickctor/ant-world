import type { FlightRecord } from '@application/presenters/FlightPresenter';
import { useId } from 'react';
import { useEscape } from '../../hooks/useEscape';
import { useViewModel } from '../../hooks/useViewModel';
import { formatInteger } from '../../i18n/format';
import { type MessageKey, t } from '../../i18n/t';
import type { FlightNewsProps } from '../FlightNews';
import { FlightArt, Stars } from './FlightArt';
import styles from './JournalPage.module.css';

/**
 * The page of a flight that is over (M6-02): the colony has reached its goal. The stars, how
 * many young queens got away, what to do better next summer, and that life goes on.
 */
export function FlightOverPage({ flight, gentle }: FlightNewsProps) {
  const { over } = useViewModel(flight);
  const titleId = useId();
  const close = () => flight.read();
  useEscape(over ? close : null);
  if (!over) return null;
  const lead = over.queensAway === 1 ? 'flight.over.leadOne' : 'flight.over.lead';
  return (
    <div className={styles.backdrop}>
      <section className={styles.card} aria-labelledby={titleId} data-testid="flight-over">
        <FlightArt />
        <h1 id={titleId} className={styles.title}>
          {t('flight.over.title', { year: formatInteger(over.year) })}
        </h1>
        <Stars count={over.stars} />
        <p className={styles.prose}>{t(lead, { away: formatInteger(over.queensAway) })}</p>
        <Facts over={over} gentle={gentle} />
        <h2 className={styles.heading}>{t(`flight.over.advice.${adviceOf(over)}`)}</h2>
        <p className={styles.prose}>{t('flight.over.goesOn')}</p>
        <div className={styles.actions}>
          <button
            type="button"
            className={styles.button}
            onClick={close}
            data-testid="flight-over-close"
          >
            {t('flight.over.close')}
          </button>
        </div>
      </section>
    </div>
  );
}

function Facts({ over, gentle }: { readonly over: FlightRecord; readonly gentle: boolean }) {
  const rows: readonly (readonly [MessageKey, string])[] = [
    ['flight.over.raised', formatInteger(over.queens)],
    ['flight.over.away', formatInteger(over.queensAway)],
    [gentle ? 'flight.over.backGround' : 'flight.over.lostGround', formatInteger(over.lostGround)],
    [gentle ? 'flight.over.backAir' : 'flight.over.lostAir', formatInteger(over.lostAir)],
    ['flight.over.males', formatInteger(over.males)],
    ['flight.over.day', t(`flight.over.signs.s${over.signs}` as MessageKey)],
  ];
  return (
    <dl className={styles.facts}>
      {rows.map(([name, value]) => (
        <div key={name} style={{ display: 'contents' }}>
          <dt>{t(name)}</dt>
          <dd>{value}</dd>
        </div>
      ))}
    </dl>
  );
}

/** Where most were lost: what to do better next time. */
function adviceOf({ stars, lostAir, lostGround }: FlightRecord): 'ground' | 'air' | 'none' {
  if (stars === 3) return 'none';
  return lostGround > lostAir ? 'ground' : 'air';
}
