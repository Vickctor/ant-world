import type { ThingController } from '@application/controllers/ThingController';
import type { ThingViewModel } from '@application/presenters/ThingPresenter';
import type { ViewModelSource } from '@application/presenters/ViewModelSource';
import { useCallback } from 'react';
import { NatureFact } from '../components/NatureFact';
import { useKey } from '../hooks/useKey';
import { useViewModel } from '../hooks/useViewModel';
import { t } from '../i18n/t';
import styles from './ChamberCard.module.css';

export interface ThingCardProps {
  readonly card: ViewModelSource<ThingViewModel>;
  readonly controller: ThingController;
}

/**
 * The card of a forest thing the player clicked (M5-02e, ADR-0091): a tree, a stone, a
 * mushroom, what it is in nature. Esc or the close mark closes it.
 */
export function ThingCard({ card: source, controller }: ThingCardProps) {
  const { kind, kid } = useViewModel(source);
  const close = useCallback(() => controller.close(), [controller]);
  useKey('Escape', kind ? close : null);
  if (!kind) return null;
  return (
    <section
      className={styles.card}
      aria-label={t('nature.label')}
      data-testid="thing-card"
      data-thing={kind}
    >
      <button
        type="button"
        className={styles.close}
        aria-label={t('nature.close')}
        title={t('nature.close')}
        onClick={close}
      >
        ×
      </button>
      <h2 className={styles.name}>{t(`nature.things.${kind}.name`)}</h2>
      <NatureFact key={kind} kind={kind} kid={kid} />
    </section>
  );
}
