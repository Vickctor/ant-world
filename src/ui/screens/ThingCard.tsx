import type { ThingController } from '@application/controllers/ThingController';
import type { ThingViewModel } from '@application/presenters/ThingPresenter';
import type { ViewModelSource } from '@application/presenters/ViewModelSource';
import { useCallback } from 'react';
import { InfoCard } from '../components/InfoCard';
import { NatureFact } from '../components/NatureFact';
import { useViewModel } from '../hooks/useViewModel';
import { t } from '../i18n/t';

export interface ThingCardProps {
  readonly card: ViewModelSource<ThingViewModel>;
  readonly controller: ThingController;
}

/**
 * The card of a forest thing the player clicked (M5-02e, ADR-0091): a tree, a stone, a
 * mushroom, what it is in nature. Esc or the close mark closes it.
 */
export function ThingCard({ card: source, controller }: ThingCardProps) {
  const { kind, simple } = useViewModel(source);
  const close = useCallback(() => controller.close(), [controller]);
  if (!kind) return null;
  return (
    <InfoCard
      label={t('nature.label')}
      testId="thing-card"
      data={{ 'data-thing': kind }}
      title={t(`nature.things.${kind}.name`)}
      onClose={close}
    >
      <NatureFact key={kind} kind={kind} simple={simple} />
    </InfoCard>
  );
}
