import { t } from '../../i18n/t';
import styles from './JournalButton.module.css';

export interface JournalButtonProps {
  readonly open: boolean;
  /** New stamps wait in the journal: a dot on the book. */
  readonly news: boolean;
  readonly onToggle: () => void;
}

/** The book on the HUD, next to the gear, that opens the field journal (M2-07). */
export function JournalButton({ open, news, onToggle }: JournalButtonProps) {
  const label = news
    ? `${t('journal.book.open')}: ${t('journal.book.newStamps')}`
    : t('journal.book.open');
  return (
    <button
      type="button"
      className={styles.book}
      aria-label={label}
      title={label}
      aria-expanded={open}
      onClick={onToggle}
      data-testid="journal-open"
      data-news={news}
    >
      <svg viewBox="0 0 24 24" width="18" height="18" aria-hidden="true">
        <path
          fill="currentColor"
          d="M5 3.5h11.5A2.5 2.5 0 0 1 19 6v14.5H6.5A2.5 2.5 0 0 1 4 18V4.5a1 1 0 0 1 1-1zm1.5 14a1 1 0 0 0 0 2H17v-2zM8 7v1.5h7V7zm0 3v1.5h5V10z"
        />
      </svg>
      {news && <span className={styles.dot} />}
    </button>
  );
}
