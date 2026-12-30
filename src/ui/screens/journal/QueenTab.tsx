import type { QueenViewModel } from '@application/presenters/QueenPresenter';
import type { ViewModelSource } from '@application/presenters/ViewModelSource';
import { ChronicleIcon } from '../../components/ChronicleIcon';
import { useViewModel } from '../../hooks/useViewModel';
import { formatDate } from '../../i18n/format';
import { t } from '../../i18n/t';
import { QueenHeader, QueenState } from '../queen/QueenHeader';
import { chronicleSentence } from './chronicleSentences';
import styles from './QueenTab.module.css';

export interface QueenTabProps {
  readonly queen: ViewModelSource<QueenViewModel>;
  /** Opens her own panel, where the player can ask for things (M8-21). */
  readonly onPanel: () => void;
}

/**
 * The queen's page (M2-07d, ADR-0044): her name and age, the colony's day, how she is and
 * how much she lays in words and numbers, and her life story from the chronicle. What the
 * player asks for her is on her own panel (M8-21).
 */
export function QueenTab({ queen, onPanel }: QueenTabProps) {
  const { page } = useViewModel(queen);
  if (!page) {
    return (
      <div className={styles.tab} data-testid="journal-queen">
        <p className={styles.hint}>{t('queen.none')}</p>
      </div>
    );
  }
  return (
    <div className={styles.tab} data-testid="journal-queen">
      <QueenHeader page={page} />
      <QueenState page={page} />
      {!page.gone && (
        <button
          type="button"
          className={styles.panel}
          data-testid="queen-panel-open"
          onClick={onPanel}
        >
          {t('queen.panel.open')}
        </button>
      )}
      <h3 className={styles.heading}>{t('queen.story')}</h3>
      {page.story.length === 0 && <p className={styles.hint}>{t('queen.storyEmpty')}</p>}
      <ul className={styles.story} data-testid="queen-story">
        {page.story.map((line) => (
          <li key={line.key} className={styles.line}>
            <ChronicleIcon kind={line.kind} />
            <span>
              <span className={styles.date}>{formatDate(line.worldMs)}</span>{' '}
              {chronicleSentence(line)}
            </span>
          </li>
        ))}
      </ul>
    </div>
  );
}
