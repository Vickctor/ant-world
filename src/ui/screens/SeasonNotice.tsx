import type { SeasonNewsViewModel } from '@application/presenters/SeasonNewsPresenter';
import type { ViewModelSource } from '@application/presenters/ViewModelSource';
import { useViewModel } from '../hooks/useViewModel';
import { t } from '../i18n/t';
import styles from './SeasonNotice.module.css';

export interface SeasonNoticeProps {
  readonly news: ViewModelSource<SeasonNewsViewModel>;
  readonly onDismiss: () => void;
}

/**
 * The season's quiet line under the colony's card (M4-02b, ADR-0081): winter began or ended,
 * the aphids left their eggs, or the eggs hatched. It fades by itself.
 */
export function SeasonNotice({ news: source, onDismiss }: SeasonNoticeProps) {
  const { news, showMs } = useViewModel(source);
  if (!news) return null;
  return (
    <p
      key={news.key}
      className={styles.line}
      style={{ animationDuration: `${showMs}ms` }}
      data-testid="season-notice"
      data-kind={news.kind}
    >
      <span>{t(`seasonNews.${news.kind}`)}</span>
      <button
        type="button"
        className={styles.dismiss}
        aria-label={t('seasonNews.dismiss')}
        title={t('seasonNews.dismiss')}
        onClick={onDismiss}
      >
        ×
      </button>
    </p>
  );
}
