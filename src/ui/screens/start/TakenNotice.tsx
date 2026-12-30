import { t } from '../../i18n/t';
import styles from './FirstStart.module.css';

/** Over the stopped game: the colony goes on on another device (ADR-0168). */
export function TakenNotice({ onHere }: { readonly onHere: () => void }) {
  return (
    <div className={styles.backdrop}>
      <section className={styles.card} role="alert" data-testid="colony-taken">
        <h1 className={styles.title}>{t('cloud.takenTitle')}</h1>
        <p>{t('cloud.takenBody')}</p>
        <button
          type="button"
          className={styles.button}
          onClick={onHere}
          data-testid="colony-taken-here"
        >
          {t('cloud.takenHere')}
        </button>
      </section>
    </div>
  );
}
