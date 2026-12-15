import type {
  StampNotice,
  StampNoticeViewModel,
} from '@application/presenters/StampNoticePresenter';
import type { ViewModelSource } from '@application/presenters/ViewModelSource';
import { PostageStamp } from '../components/PostageStamp';
import { useViewModel } from '../hooks/useViewModel';
import { formatInteger } from '../i18n/format';
import { t } from '../i18n/t';
import styles from './StampNoticeCard.module.css';

export interface StampNoticeCardProps {
  readonly notice: ViewModelSource<StampNoticeViewModel>;
  /** Opens the field journal at its stamps. */
  readonly onOpen: () => void;
  readonly onDismiss: () => void;
}

/**
 * New stamps (M2-07, ADR-0041), among the quiet news under the colony's card: the stamp is
 * stamped down, the card fades as its time runs out, and a click opens the journal.
 */
export function StampNoticeCard({ notice: source, onOpen, onDismiss }: StampNoticeCardProps) {
  const { notice, showMs } = useViewModel(source);
  if (!notice) return null;
  const last = notice.stamps[notice.stamps.length - 1];
  return (
    <div
      key={notice.key}
      className={styles.card}
      style={{ animationDuration: `${showMs}ms` }}
      data-testid="stamp-notice"
      data-stamps={notice.stamps.join(' ')}
    >
      <button
        type="button"
        className={styles.open}
        onClick={onOpen}
        title={t('stamps.notice.open')}
      >
        {last && <PostageStamp id={last} value={null} earned stamping />}
        <span className={styles.text}>{text(notice)}</span>
      </button>
      <button
        type="button"
        className={styles.dismiss}
        aria-label={t('stamps.notice.dismiss')}
        title={t('stamps.notice.dismiss')}
        onClick={onDismiss}
      >
        ×
      </button>
    </div>
  );
}

function text(notice: StampNotice): string {
  const [only] = notice.stamps;
  if (notice.stamps.length === 1 && only) {
    return t('stamps.notice.one', { name: t(`stamps.name.${only}`) });
  }
  return t('stamps.notice.many', { count: formatInteger(notice.stamps.length) });
}
