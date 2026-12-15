import type { ObservationId } from '@domain/progress/Observation';
import { useState } from 'react';
import { t } from '../i18n/t';
import styles from './ObservationFact.module.css';

/**
 * An observation's fact (M2-07b): the short sentence, the longer text behind „Bővebben”, and
 * where it comes from. The same on the ant card and in the journal.
 */
export function ObservationFact({ id }: { readonly id: ObservationId }) {
  const [more, setMore] = useState(false);
  return (
    <div className={styles.fact} data-testid="observation-fact" data-observation={id}>
      <p className={styles.short}>{t(`observations.short.${id}`)}</p>
      {more && <p className={styles.long}>{t(`observations.long.${id}`)}</p>}
      <button
        type="button"
        className={styles.more}
        aria-expanded={more}
        onClick={() => setMore(!more)}
      >
        {more ? t('observations.less') : t('observations.more')}
      </button>
      <p className={styles.source}>
        {t('observations.source', { source: t(`observations.sourceOf.${id}`) })}
      </p>
    </div>
  );
}
