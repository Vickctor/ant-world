import type { CatchUpViewModel } from '@application/presenters/CatchUpPresenter';
import type { ViewModelSource } from '@application/presenters/ViewModelSource';
import { useViewModel } from '../hooks/useViewModel';
import { formatRoughDuration } from '../i18n/format';
import { t } from '../i18n/t';
import styles from './CatchUpNotice.module.css';

const MS_PER_MINUTE = 60_000;

export interface CatchUpNoticeProps {
  readonly catchUp: ViewModelSource<CatchUpViewModel>;
}

/**
 * While an absence is caught up and it takes a while (M2-05): how long the player was away,
 * the part the colony rested beyond the mode's cap, and how far the catching up is.
 */
export function CatchUpNotice({ catchUp }: CatchUpNoticeProps) {
  const vm = useViewModel(catchUp);
  if (!vm.showing) return null;
  const span = formatRoughDuration(vm.spanMs / MS_PER_MINUTE);
  const lived = formatRoughDuration((vm.spanMs - vm.restedMs) / MS_PER_MINUTE);
  return (
    <div className={styles.layer}>
      <section className={styles.card} role="status" data-testid="catch-up">
        <h2 className={styles.title}>{t(`catchUp.title.${vm.mode}`)}</h2>
        <p>{t(`catchUp.body.${vm.mode}`, { span })}</p>
        {vm.restedMs > 0 && <p className={styles.detail}>{t('catchUp.rested', { lived })}</p>}
        <progress
          className={styles.bar}
          max={100}
          value={vm.percent}
          aria-label={t('catchUp.progress')}
          data-testid="catch-up-progress"
        />
      </section>
    </div>
  );
}
