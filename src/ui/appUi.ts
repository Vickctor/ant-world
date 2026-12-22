import type { NeedMeter } from '@application/presenters/HudPresenter';
import { useCallback, useState } from 'react';
import type { MoundFocus } from './screens/console/MoundBar';
import { BOOK_CLOSED, type BookState, type JournalTab } from './screens/journal/FieldJournal';
import type { TopPage } from './screens/topbar/TopBar';

/** What the screen has open, apart from the model (ADR-0105). */
export interface AppUi {
  readonly book: BookState;
  readonly setBook: (book: BookState) => void;
  readonly toggleBook: () => void;
  readonly openBook: (tab: JournalTab) => void;
  /** The page the top bar opened: the upgrades or the buildings. */
  readonly page: TopPage;
  readonly setPage: (page: TopPage) => void;
  /** The meter whose explanation is open. */
  readonly gauge: NeedMeter['kind'] | null;
  readonly setGauge: (kind: NeedMeter['kind'] | null) => void;
  /** Whether the work split's details are open. */
  readonly details: boolean;
  readonly toggleDetails: () => void;
  /** The squad, post or trail picked on the mound. */
  readonly focus: MoundFocus | null;
  readonly setFocus: (focus: MoundFocus | null) => void;
}

export function useAppUi(): AppUi {
  const [book, setBook] = useState<BookState>(BOOK_CLOSED);
  const [page, setPage] = useState<TopPage>(null);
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
