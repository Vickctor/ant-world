import type { SaveProblem } from '@application/ports/SaveRepository';
import { t } from '../i18n/t';
import styles from './StartNotice.module.css';

export type StartNoticeProps =
  | { readonly kind: 'loading' }
  | { readonly kind: 'other-tab' }
  | { readonly kind: 'save-failed'; readonly problems: readonly SaveProblem[] };

/** What the player sees while the game cannot run yet, or cannot run here (ADR-0018). */
export function StartNotice(props: StartNoticeProps) {
  if (props.kind === 'loading') {
    return (
      <main className={styles.screen} data-testid="start-loading">
        <p className={styles.loading}>{t('start.loading')}</p>
      </main>
    );
  }
  const otherTab = props.kind === 'other-tab';
  const problems = otherTab
    ? []
    : [...new Set(props.problems)].map((problem) => t(`start.problem.${problem}`));
  return (
    <main className={styles.screen}>
      <section
        className={styles.card}
        role="alert"
        data-testid={otherTab ? 'start-other-tab' : 'start-save-failed'}
      >
        <h1 className={styles.title}>
          {otherTab ? t('start.otherTab.title') : t('start.saveFailed.title')}
        </h1>
        <p>{otherTab ? t('start.otherTab.body') : t('start.saveFailed.body')}</p>
        {problems.length > 0 && (
          <p className={styles.detail}>
            {t('start.saveFailed.problems', { list: problems.join('; ') })}
          </p>
        )}
      </section>
    </main>
  );
}
