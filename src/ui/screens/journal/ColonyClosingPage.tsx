import type { ColonyClosingViewModel } from '@application/presenters/ColonyClosingPresenter';
import type { ViewModelSource } from '@application/presenters/ViewModelSource';
import type { RememberedAnt } from '@application/queries/journalAnswers';
import { useId } from 'react';
import { useEscape } from '../../hooks/useEscape';
import { useViewModel } from '../../hooks/useViewModel';
import { formatInteger } from '../../i18n/format';
import { t } from '../../i18n/t';
import styles from './JournalPage.module.css';

export interface ColonyClosingPageProps {
  readonly closing: ViewModelSource<ColonyClosingViewModel>;
  readonly onClose: () => void;
  /** Asks for a new colony; absent where none can be started. */
  readonly onNewColony?: () => void;
  /** Opens the saves page; absent where nothing is saved. */
  readonly onSaves?: () => void;
}

/**
 * The last page of a colony that died out (M2-06, ADR-0038): its name, how long it lived, the
 * most workers it had, how many hatched, and the ants the player knew; then a new colony, or
 * an older save.
 */
export function ColonyClosingPage(props: ColonyClosingPageProps) {
  const { closing, onClose, onNewColony, onSaves } = props;
  const { life } = useViewModel(closing);
  const titleId = useId();
  useEscape(life ? onClose : null);
  if (!life) return null;
  return (
    <div className={styles.backdrop}>
      <section className={styles.card} aria-labelledby={titleId} data-testid="colony-closing">
        <button
          type="button"
          className={styles.close}
          aria-label={t('journal.closing.close')}
          title={t('journal.closing.close')}
          onClick={onClose}
        >
          ×
        </button>
        <h1 id={titleId} className={styles.title}>
          {life.name
            ? t('journal.closing.title', { name: life.name })
            : t('journal.closing.titleUnnamed')}
        </h1>
        <p className={styles.prose}>
          {t(life.ended ? 'journal.closing.body' : 'journal.closing.queenless')}
        </p>
        <dl className={styles.facts}>
          <dt>{t('journal.closing.days')}</dt>
          <dd>{formatInteger(life.day)}</dd>
          <dt>{t('journal.closing.peakWorkers')}</dt>
          <dd>{formatInteger(life.peakWorkers)}</dd>
          <dt>{t('journal.closing.hatched')}</dt>
          <dd>{formatInteger(life.hatched)}</dd>
        </dl>
        <h2 className={styles.heading}>{t('journal.closing.remembered')}</h2>
        <Remembered ants={life.remembered} />
        <div className={styles.actions}>
          {onNewColony && (
            <button
              type="button"
              className={styles.button}
              onClick={onNewColony}
              data-testid="colony-closing-new"
            >
              {t('journal.closing.newColony')}
            </button>
          )}
          {onSaves && (
            <button
              type="button"
              className={styles.button}
              onClick={onSaves}
              data-testid="colony-closing-saves"
            >
              {t('journal.closing.saves')}
            </button>
          )}
        </div>
      </section>
    </div>
  );
}

function Remembered({ ants }: { ants: readonly RememberedAnt[] }) {
  if (ants.length === 0) return <p className={styles.hint}>{t('journal.closing.nobody')}</p>;
  return (
    <ul className={styles.remembered}>
      {ants.map((ant) => (
        <li key={ant.id}>
          {t('journal.closing.line', {
            who: t(`departures.who.${ant.caste}`, { name: ant.name }),
            cause: t(`journal.closing.cause.${ant.cause}`),
          })}
        </li>
      ))}
    </ul>
  );
}
