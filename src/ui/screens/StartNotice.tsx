import { t } from '../i18n/t';
import styles from './StartNotice.module.css';

/**
 * What the player sees while the colony lives in another tab (ADR-0018). A save that does not
 * load opens the restore page instead (M2-04, `RestorePage`).
 */
export function StartNotice() {
  return (
    <main className={styles.screen}>
      <section className={styles.card} role="alert" data-testid="start-other-tab">
        <h1 className={styles.title}>{t('start.otherTab.title')}</h1>
        <p>{t('start.otherTab.body')}</p>
      </section>
    </main>
  );
}
