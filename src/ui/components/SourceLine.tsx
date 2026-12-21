import type { StoreNutrient } from '@application/presenters/storeShare';
import { t } from '../i18n/t';
import { NeedIcon } from './NeedIcon';
import styles from './SourceLine.module.css';

export interface SourceLineProps {
  /** What it fills, the main one first. */
  readonly gives: readonly StoreNutrient[];
  /** Said after them: how, or when (the plant's aphids, M5-02h). */
  readonly note?: string;
}

/**
 * What a thing of the garden fills of the colony's stores (M5-02h, ADR-0102), in the top
 * meters' drawings and words: so that sugar and protein are told apart at a glance.
 */
export function SourceLine({ gives, note }: SourceLineProps) {
  if (gives.length === 0) return null;
  return (
    <p className={styles.line} data-testid="source-line" data-gives={gives.join(' ')}>
      <span className={styles.lead}>{t('nature.gives.lead')}</span>
      {gives.map((nutrient) => (
        <span key={nutrient} className={styles.item} data-nutrient={nutrient}>
          <NeedIcon kind={nutrient} />
          {t(`nature.gives.${nutrient}`)}
        </span>
      ))}
      {note && <span className={styles.note}>{note}</span>}
    </p>
  );
}
