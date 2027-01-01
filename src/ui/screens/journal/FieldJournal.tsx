import type { AwaySummaryViewModel } from '@application/presenters/AwaySummaryPresenter';
import type { ChronicleViewModel } from '@application/presenters/ChroniclePresenter';
import type {
  MissionsPresenter,
  MissionsViewModel,
} from '@application/presenters/MissionsPresenter';
import type { ObservationsViewModel } from '@application/presenters/ObservationsPresenter';
import type { QueenViewModel } from '@application/presenters/QueenPresenter';
import type { StampsViewModel } from '@application/presenters/StampsPresenter';
import type { StatsPresenter, StatsViewModel } from '@application/presenters/StatsPresenter';
import type { ViewModelSource } from '@application/presenters/ViewModelSource';
import type { YearPresenter, YearViewModel } from '@application/presenters/YearPresenter';
import { useEffect, useRef } from 'react';
import { useEscape } from '../../hooks/useEscape';
import { useViewModel } from '../../hooks/useViewModel';
import { t } from '../../i18n/t';
import type { FlightProps } from '../queen/FlightSection';
import { AwayTab } from './AwayTab';
import { ChronicleTab } from './ChronicleTab';
import styles from './FieldJournal.module.css';
import { MissionsTab } from './MissionsTab';
import { ObservationsTab } from './ObservationsTab';
import { QueenTab } from './QueenTab';
import { StampsTab } from './StampsTab';
import { StatsTab } from './StatsTab';
import { type SightingsSource, SightingsTab } from './sightings/SightingsTab';
import { YearTab } from './YearTab';

export type JournalTab =
  | 'stamps'
  | 'missions'
  | 'year'
  | 'observations'
  | 'sightings'
  | 'chronicle'
  | 'queen'
  | 'stats'
  | 'away';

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
  /** The short missions' page (MS-22a). */
  readonly missions: ViewModelSource<MissionsViewModel> & Pick<MissionsPresenter, 'see' | 'swap'>;
  /** The year's page (M10-10). */
  readonly year: ViewModelSource<YearViewModel> & Pick<YearPresenter, 'see'>;
  /** The observations page (M2-07b). */
  readonly observations: ViewModelSource<ObservationsViewModel>;
  readonly onSeeObservations: () => void;
  readonly onSwapObservation: (slot: number) => void;
  /** The nuptial flights, on the year's page (M6). */
  readonly flight?: FlightProps['flight'] | undefined;
  /** The page of the animals and scenes watched (MV-06). */
  readonly sightings: SightingsSource;
  /** The chronicle page (M2-07c), and opening an ant's card from it. */
  readonly chronicle: ViewModelSource<ChronicleViewModel>;
  readonly onShowAnt: (antId: number) => void;
  /** The queen's page (M2-07d). */
  readonly queen: ViewModelSource<QueenViewModel>;
  /** Opens the queen's own panel in the journal's place (M8-21). */
  readonly onQueenPanel: () => void;
  /** The statistics page (M2-07e). */
  readonly stats: ViewModelSource<StatsViewModel> & Pick<StatsPresenter, 'show'>;
  readonly summary: ViewModelSource<AwaySummaryViewModel>;
  /** The player read the latest absence's summary. */
  readonly onReadSummary: () => void;
}

/**
 * The field journal (M2-07, ADR-0041), a page floating above the console (ADR-0105): the book
 * in the top bar or the J key opens it. Its stamps, the missions (MS-22a), the observations (M2-07b), the
 * chronicle (M2-07c), the queen (M2-07d), the statistics (M2-07e), and „Amíg távol voltál”,
 * the latest long absence's summary. A new summary opens the journal at its page by itself;
 * leaving that page or closing the journal reads it.
 */
export function FieldJournal(props: FieldJournalProps) {
  const { book, onBook, summary, onReadSummary } = props;
  const { record, open: unread, shares } = useViewModel(summary);
  const news = {
    stamps: useViewModel(props.stamps).unseen > 0,
    missions: useViewModel(props.missions).unseen > 0,
    observations: useViewModel(props.observations).unseen > 0,
    sightings: useViewModel(props.sightings).unseen > 0,
    year: (useViewModel(props.year).year?.unseen ?? 0) > 0,
  };
  useReadOnLeave(unread, book, onBook, onReadSummary);
  const visible = book.open || unread;
  const tab = book.open && (book.tab !== 'away' || record) ? book.tab : 'away';
  const pick = (next: JournalTab) => onBook({ open: true, tab: next });
  const close = () => onBook({ ...book, open: false });
  useEscape(visible ? close : null);
  if (!visible) return null;
  return (
    <section className={styles.sheet} aria-label={t('journal.book.title')}>
      <div className={styles.journal} data-testid="field-journal">
        <div className={styles.tabs} role="tablist" aria-label={t('journal.book.tabs')}>
          <TabButton tab="stamps" current={tab} onPick={pick} news={news.stamps} />
          <TabButton tab="missions" current={tab} onPick={pick} news={news.missions} />
          <TabButton tab="year" current={tab} onPick={pick} news={news.year} />
          <TabButton tab="observations" current={tab} onPick={pick} news={news.observations} />
          <TabButton tab="sightings" current={tab} onPick={pick} news={news.sightings} />
          <TabButton tab="chronicle" current={tab} onPick={pick} />
          <TabButton tab="queen" current={tab} onPick={pick} />
          <TabButton tab="stats" current={tab} onPick={pick} />
          {record && <TabButton tab="away" current={tab} onPick={pick} />}
        </div>
        <JournalPage props={props} tab={tab} record={record} shares={shares} />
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
      </div>
    </section>
  );
}

/** The page of the open tab. */
function JournalPage(props: {
  props: FieldJournalProps;
  tab: JournalTab;
  record: AwaySummaryViewModel['record'];
  shares: AwaySummaryViewModel['shares'];
}) {
  const { tab, record, shares } = props;
  const p = props.props;
  return (
    <div role="tabpanel" className={styles.page}>
      {tab === 'stamps' && <StampsTab stamps={p.stamps} onSee={p.onSeeStamps} />}
      {tab === 'missions' && (
        <MissionsTab
          missions={p.missions}
          onSee={() => p.missions.see()}
          onSwap={(slot) => p.missions.swap(slot)}
        />
      )}
      {tab === 'year' && <YearTab year={p.year} flight={p.flight} />}
      {tab === 'observations' && (
        <ObservationsTab
          observations={p.observations}
          onSee={p.onSeeObservations}
          onSwap={p.onSwapObservation}
        />
      )}
      {tab === 'sightings' && <SightingsTab sightings={p.sightings} />}
      {tab === 'chronicle' && <ChronicleTab chronicle={p.chronicle} onShowAnt={p.onShowAnt} />}
      {tab === 'queen' && <QueenTab queen={p.queen} onPanel={p.onQueenPanel} />}
      {tab === 'stats' && <StatsTab stats={p.stats} />}
      {tab === 'away' && record && <AwayTab record={record} shares={shares} />}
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
  /** Something new waits on its page: a dot. */
  news?: boolean;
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
      {props.news && <span className={styles.dot} title={t('journal.book.newStamps')} />}
    </button>
  );
}
