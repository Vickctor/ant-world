import { t } from '../i18n/t';
import styles from './LoadingScreen.module.css';

/** What the start is at, in order (ADR-0150). */
export const LOADING_STAGES = ['colony', 'code', 'scene', 'shaders'] as const;
export type LoadingStage = (typeof LOADING_STAGES)[number];

/**
 * Covers the page until the 3D view is ready to play: the stage in words, and a bar that creeps
 * on within it, because a shader's compiling tells nothing of how far it is.
 */
export function LoadingScreen({ stage }: { readonly stage: LoadingStage }) {
  const at = LOADING_STAGES.indexOf(stage);
  return (
    <div className={styles.screen} data-testid="start-loading" data-stage={stage}>
      <div className={styles.box}>
        <p className={styles.text} role="status">
          {t(`start.stage.${stage}`)}
        </p>
        <div
          className={styles.track}
          role="progressbar"
          aria-label={t('start.progress')}
          aria-valuemin={0}
          aria-valuemax={LOADING_STAGES.length}
          aria-valuenow={at}
        >
          <div className={`${styles.bar} ${styles[stage]}`} />
        </div>
      </div>
    </div>
  );
}
