import type { DirectivesViewModel } from '@application/presenters/DirectivesPresenter';
import type { HudViewModel } from '@application/presenters/HudPresenter';
import type { ViewModelSource } from '@application/presenters/ViewModelSource';
import { PORTRAITS } from '../../components/portraits';
import { useViewModel } from '../../hooks/useViewModel';
import { formatInteger } from '../../i18n/format';
import { t } from '../../i18n/t';
import styles from './ColonySummary.module.css';
import { Picked } from './SelectionPanel';

const NO_DIRECTIVES: ViewModelSource<DirectivesViewModel | null> = {
  subscribe: () => () => {},
  getSnapshot: () => null,
};

export interface ColonySummaryProps {
  readonly hud: ViewModelSource<HudViewModel>;
  readonly directives?: ViewModelSource<DirectivesViewModel>;
  /** Opens the queen's panel. */
  readonly onQueen?: () => void;
}

/**
 * What the selection panel shows while nothing is picked (the owner's choice, ADR-0105): the
 * colony under the queen's portrait, where its workers are as a bar and in numbers, and what
 * can be picked.
 */
export function ColonySummary({ hud, directives, onQueen }: ColonySummaryProps) {
  const { colonyName } = useViewModel(hud);
  const split = useViewModel(directives ?? NO_DIRECTIVES);
  const crew = split?.available ? split.crew : null;
  return (
    <Picked portrait={PORTRAITS.queen}>
      <section className={styles.summary} data-testid="colony-summary">
        <header className={styles.head}>
          <h2 className={styles.name}>{colonyName || t('layout.summary.title')}</h2>
          {onQueen && (
            <button type="button" className={styles.queen} onClick={onQueen}>
              {t('journal.book.queen')}
            </button>
          )}
        </header>
        {crew && <Workers crew={crew} />}
        <p className={styles.hint}>{t('layout.summary.hint')}</p>
      </section>
    </Picked>
  );
}

const PLACES = ['outside', 'nurses', 'resting'] as const;

function Workers({ crew }: { crew: DirectivesViewModel['crew'] }) {
  return (
    <>
      <p className={styles.workers}>
        <strong>{formatInteger(crew.workers)}</strong> {t('layout.summary.workers')}
      </p>
      <div className={styles.bar} aria-hidden="true">
        {PLACES.map((place) => (
          <span
            key={place}
            className={styles.part}
            data-place={place}
            style={{ flexGrow: crew[place] }}
          />
        ))}
      </div>
      <ul className={styles.places}>
        {PLACES.map((place) => (
          <li key={place} className={styles.place} data-place={place}>
            <span className={styles.count}>{formatInteger(crew[place])}</span>
            <span className={styles.label}>{t(`layout.summary.${place}`)}</span>
          </li>
        ))}
      </ul>
    </>
  );
}
