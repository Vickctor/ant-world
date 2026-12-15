import type { AwaySummaryViewModel } from '@application/presenters/AwaySummaryPresenter';
import type { ChronicleViewModel } from '@application/presenters/ChroniclePresenter';
import type { ObservationsViewModel } from '@application/presenters/ObservationsPresenter';
import type { QueenViewModel } from '@application/presenters/QueenPresenter';
import type { StampsViewModel } from '@application/presenters/StampsPresenter';
import type { StatsPresenter, StatsViewModel } from '@application/presenters/StatsPresenter';
import type { ViewModelSource } from '@application/presenters/ViewModelSource';
import { useEffect, useId, useRef } from 'react';
import { useEscape } from '../../hooks/useEscape';
import { useViewModel } from '../../hooks/useViewModel';
import { t } from '../../i18n/t';
import { AwayTab } from './AwayTab';
import { ChronicleTab } from './ChronicleTab';
import styles from './FieldJournal.module.css';
import { ObservationsTab } from './ObservationsTab';
import { QueenTab } from './QueenTab';
import { StampsTab } from './StampsTab';
import { StatsTab } from './StatsTab';

export type JournalTab = 'stamps' | 'observations' | 'chronicle' | 'queen' | 'stats' | 'away';

/** Whether the journal is open, and at which page. */
export interface BookState {
  readonly open: boolean;
  readonly tab: JournalTab;
}

export const BOOK_CLOSED: BookState = { open: false, tab: 'stamps' };

export interface FieldJournalProps {
  readonly book: BookState;
  readonly onBook: (book: BookState) => void;
  readonly stamps: ViewModelSource<StampsViewModel>;
  readonly onSeeStamps: () => void;
  /** The observations page (M2-07b). */
  readonly observations: ViewModelSource<ObservationsViewModel>;
  readonly onSeeObservations: () => void;
  readonly onSwapObservation: (slot: number) => void;
  /** The chronicle page (M2-07c), and opening an ant's card from it. */
  readonly chronicle: ViewModelSource<ChronicleViewModel>;
  readonly onShowAnt: (antId: number) => void;
  /** The queen's page (M2-07d). */
  readonly queen: ViewModelSource<QueenViewModel>;
  /** The statistics page (M2-07e). */
  readonly stats: ViewModelSource<StatsViewModel> & Pick<StatsPresenter, 'show'>;
  readonly summary: ViewModelSource<AwaySummaryViewModel>;
  /** The player read the latest absence's summary. */
  readonly onReadSummary: () => void;
}

/**
 * The field journal (M2-07, ADR-0041), opened with the book on the HUD or the J key: its
 * stamps, the observations (M2-07b), the chronicle (M2-07c), and „Amíg távol voltál”, the latest long absence's summary. A new summary opens the
 * journal at its page by itself; leaving that page or closing the journal reads it.
 */
export function FieldJournal(props: FieldJournalProps) {
  const { book, onBook, summary, onReadSummary } = props;
  const { record, open: unread } = useViewModel(summary);
  const titleId = useId();
  useReadOnLeave(unread, book, onBook, onReadSummary);
  const visible = book.open || unread;
  const tab = book.open && (book.tab !== 'away' || record) ? book.tab : 'away';
  const pick = (next: JournalTab) => onBook({ open: true, tab: next });
  const close = () => onBook({ ...book, open: false });
  useEscape(visible ? close : null);
  if (!visible) return null;
  return (
    <div className={styles.backdrop}>
      <section className={styles.card} aria-labelledby={titleId} data-testid="field-journal">
        <button
          type="button"
          className={styles.close}
          aria-label={t('journal.book.close')}
          title={t('journal.book.close')}
          onClick={close}
        >
          ×
        </button>
        <h1 id={titleId} className={styles.title}>
          {t('journal.book.title')}
        </h1>
        <div className={styles.tabs} role="tablist" aria-label={t('journal.book.tabs')}>
          <TabButton tab="stamps" current={tab} onPick={pick} />
          <TabButton tab="observations" current={tab} onPick={pick} />
          <TabButton tab="chronicle" current={tab} onPick={pick} />
          <TabButton tab="queen" current={tab} onPick={pick} />
          <TabButton tab="stats" current={tab} onPick={pick} />
          {record && <TabButton tab="away" current={tab} onPick={pick} />}
        </div>
        <div role="tabpanel" className={styles.page}>
          {tab === 'stamps' && <StampsTab stamps={props.stamps} onSee={props.onSeeStamps} />}
          {tab === 'observations' && (
            <ObservationsTab
              observations={props.observations}
              onSee={props.onSeeObservations}
              onSwap={props.onSwapObservation}
            />
          )}
          {tab === 'chronicle' && (
            <ChronicleTab chronicle={props.chronicle} onShowAnt={props.onShowAnt} />
          )}
          {tab === 'queen' && <QueenTab queen={props.queen} />}
          {tab === 'stats' && <StatsTab stats={props.stats} />}
          {tab === 'away' && record && <AwayTab record={record} />}
        </div>
        <div className={styles.actions}>
          <button
            type="button"
            className={styles.button}
            onClick={close}
            data-testid="field-journal-close"
          >
            {t('journal.book.close')}
          </button>
        </div>
      </section>
    </div>
  );
}

/**
 * A new, unread summary opens the journal at its page; once the player leaves that page (the
 * stamps, Escape, the book, J), it has been read.
 */
function useReadOnLeave(
  unread: boolean,
  book: BookState,
  onBook: (book: BookState) => void,
  onRead: () => void,
): void {
  const shown = useRef(false);
  useEffect(() => {
    if (!unread) {
      shown.current = false;
      return;
    }
    const onAway = book.open && book.tab === 'away';
    if (!shown.current) {
      shown.current = true;
      if (!onAway) onBook({ open: true, tab: 'away' });
    } else if (!onAway) {
      onRead();
    }
  }, [unread, book, onBook, onRead]);
}

function TabButton(props: {
  tab: JournalTab;
  current: JournalTab;
  onPick: (tab: JournalTab) => void;
}) {
  const selected = props.tab === props.current;
  return (
    <button
      type="button"
      role="tab"
      aria-selected={selected}
      className={styles.tab}
      onClick={() => props.onPick(props.tab)}
      data-testid={`field-journal-tab-${props.tab}`}
    >
      {t(`journal.book.${props.tab}`)}
    </button>
  );
}
