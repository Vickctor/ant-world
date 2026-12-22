import type { NeedMeter } from '@application/presenters/HudPresenter';
import { useCallback, useState } from 'react';
import type { DockPage } from './screens/console/ConsoleDock';
import type { MoundFocus } from './screens/console/MoundBar';
import { BOOK_CLOSED, type BookState, type JournalTab } from './screens/journal/FieldJournal';

/** What the screen has open, apart from the model (ADR-0105). */
export interface AppUi {
  readonly book: BookState;
  readonly setBook: (book: BookState) => void;
  readonly toggleBook: () => void;
  readonly openBook: (tab: JournalTab) => void;
  /** The page the dock opened: the upgrades or the buildings. */
  readonly page: DockPage;
  readonly setPage: (page: DockPage) => void;
  /** The meter whose explanation is open. */
  readonly gauge: NeedMeter['kind'] | null;
  readonly setGauge: (kind: NeedMeter['kind'] | null) => void;
  /** Whether the work split's details are open. */
  readonly details: boolean;
  readonly toggleDetails: () => void;
  /** The squad, post, trail or favourites picked over the console. */
  readonly focus: MoundFocus | null;
  readonly setFocus: (focus: MoundFocus | null) => void;
}

export function useAppUi(): AppUi {
  const [book, setBook] = useState<BookState>(BOOK_CLOSED);
  const [page, setPage] = useState<DockPage>(null);
  const [gauge, setGauge] = useState<NeedMeter['kind'] | null>(null);
  const [details, setDetails] = useState(false);
  const [focus, setFocus] = useState<MoundFocus | null>(null);
  const toggleBook = useCallback(() => setBook((last) => ({ ...last, open: !last.open })), []);
  const openBook = useCallback((tab: JournalTab) => setBook({ open: true, tab }), []);
  const toggleDetails = useCallback(() => setDetails((last) => !last), []);
  return {
    ...{ book, setBook, toggleBook, openBook, page, setPage, gauge, setGauge },
    ...{ details, toggleDetails, focus, setFocus },
  };
}
