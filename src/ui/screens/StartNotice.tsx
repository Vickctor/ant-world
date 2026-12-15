import { t } from '../i18n/t';
import styles from './StartNotice.module.css';

export type StartNoticeProps = { readonly kind: 'loading' } | { readonly kind: 'other-tab' };

/**
 * What the player sees while the game cannot run yet, or cannot run here (ADR-0018). A save
 * that does not load opens the restore page instead (M2-04, `RestorePage`).
 */
export function StartNotice(props: StartNoticeProps) {
  if (props.kind === 'loading') {
    return (
      <main className={styles.screen} data-testid="start-loading">
        <p className={styles.loading}>{t('start.loading')}</p>
      </main>
    );
  }
  return (
    <main className={styles.screen}>
      <section className={styles.card} role="alert" data-testid="start-other-tab">
        <h1 className={styles.title}>{t('start.otherTab.title')}</h1>
        <p>{t('start.otherTab.body')}</p>
      </section>
    </main>
  );
}
