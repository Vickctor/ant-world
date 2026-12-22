import type { DirectivesViewModel } from '@application/presenters/DirectivesPresenter';
import type { HudViewModel } from '@application/presenters/HudPresenter';
import type { ViewModelSource } from '@application/presenters/ViewModelSource';
import { useViewModel } from '../../hooks/useViewModel';
import { formatInteger } from '../../i18n/format';
import { t } from '../../i18n/t';
import { PanelActions, PanelRow } from './PanelCard';
import styles from './PanelCard.module.css';
import { Picked, PORTRAITS } from './SelectionPanel';

const NO_DIRECTIVES: ViewModelSource<DirectivesViewModel | null> = {
  subscribe: () => () => {},
  getSnapshot: () => null,
};

export interface ColonySummaryProps {
  readonly hud: ViewModelSource<HudViewModel>;
  readonly directives?: ViewModelSource<DirectivesViewModel>;
  /** Opens the field journal, at the queen's page or where it was. */
  readonly onJournal?: () => void;
  readonly onQueen?: () => void;
}

/**
 * What the selection panel shows while nothing is picked (the owner's choice, ADR-0105): the
 * colony under the queen's portrait, where its workers are, and the way to the journal.
 */
export function ColonySummary({ hud, directives, onJournal, onQueen }: ColonySummaryProps) {
  const { colonyName } = useViewModel(hud);
  const split = useViewModel(directives ?? NO_DIRECTIVES);
  const crew = split?.available ? split.crew : null;
  return (
    <Picked portrait={PORTRAITS.queen}>
      <section className={styles.card} data-testid="colony-summary">
        <h2 className={styles.title}>{colonyName || t('layout.summary.title')}</h2>
        {crew && (
          <>
            <PanelRow label={t('layout.summary.workers')} value={formatInteger(crew.workers)} />
            <PanelRow label={t('layout.summary.outside')} value={formatInteger(crew.outside)} />
            <PanelRow label={t('layout.summary.nurses')} value={formatInteger(crew.nurses)} />
            <PanelRow label={t('layout.summary.resting')} value={formatInteger(crew.resting)} />
          </>
        )}
        {!crew && <p className={styles.hint}>{t('layout.summary.hint')}</p>}
        {(onQueen || onJournal) && (
          <PanelActions>
            {onQueen && (
              <button type="button" className={styles.main} onClick={onQueen}>
                {t('journal.book.queen')}
              </button>
            )}
            {onJournal && (
              <button type="button" className={styles.plain} onClick={onJournal}>
                {t('layout.summary.journal')}
              </button>
            )}
          </PanelActions>
        )}
      </section>
    </Picked>
  );
}
