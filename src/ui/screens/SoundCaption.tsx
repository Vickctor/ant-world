import type { CaptionViewModel } from '@application/presenters/CaptionPresenter';
import type { ViewModelSource } from '@application/presenters/ViewModelSource';
import { useViewModel } from '../hooks/useViewModel';
import { t } from '../i18n/t';
import styles from './SoundCaption.module.css';

/** What was just heard, in a line over the console (M11-03); the place is there for readers. */
export function SoundCaption({ caption }: { caption: ViewModelSource<CaptionViewModel> }) {
  const { heard, danger } = useViewModel(caption);
  return (
    <div className={styles.place} role="status" aria-label={t('captions.label')}>
      {heard && (
        <p className={styles.line} data-danger={danger} data-testid="sound-caption">
          <span aria-hidden="true">{danger ? '⚠' : '♪'}</span> {t(`captions.of.${heard}`)}
        </p>
      )}
    </div>
  );
}
