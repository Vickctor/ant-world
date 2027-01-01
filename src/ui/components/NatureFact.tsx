import type { ThingKind } from '@application/controllers/ThingController';
import { useState } from 'react';
import { t } from '../i18n/t';
import styles from './ObservationFact.module.css';

/** What a forest thing or a dandelion is (M5-02e, ADR-0091). */
export type NatureKind = ThingKind | 'dandelion';

/**
 * What a forest thing is in nature (M5-02e): the short text, a simpler one for those who asked for it, and a
 * real fact behind „Bővebben”, with its source. Looks like an observation's fact.
 */
export function NatureFact({
  kind,
  simple,
}: {
  readonly kind: NatureKind;
  readonly simple: boolean;
}) {
  const [more, setMore] = useState(false);
  return (
    <div className={styles.fact} data-testid="nature-fact" data-thing={kind}>
      <p className={styles.short}>{t(`nature.things.${kind}.${simple ? 'kid' : 'short'}`)}</p>
      {more && <p className={styles.long}>{t(`nature.things.${kind}.long`)}</p>}
      <button
        type="button"
        className={styles.more}
        aria-expanded={more}
        data-testid="nature-more"
        onClick={() => setMore(!more)}
      >
        {more ? t('nature.less') : t('nature.more')}
      </button>
      {more && (
        <p className={styles.source}>
          {t('nature.source', { source: t(`nature.things.${kind}.source`) })}
        </p>
      )}
    </div>
  );
}
