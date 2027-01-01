import type { PlantController } from '@application/controllers/PlantController';
import type { PlantCardModel, PlantViewModel } from '@application/presenters/PlantPresenter';
import type { ViewModelSource } from '@application/presenters/ViewModelSource';
import { useCallback } from 'react';
import { Fact, InfoCard } from '../components/InfoCard';
import styles from '../components/InfoCard.module.css';
import { NatureFact } from '../components/NatureFact';
import { SourceLine } from '../components/SourceLine';
import { useViewModel } from '../hooks/useViewModel';
import { formatDecimal, formatInteger } from '../i18n/format';
import { type MessageKey, t } from '../i18n/t';

export interface PlantCardProps {
  readonly card: ViewModelSource<PlantViewModel>;
  readonly controller: PlantController;
}

/**
 * A garden plant's card (M4-02b, ADR-0081), opened by a click on it: what it is (M5-02e), its
 * aphids, the honeydew waiting for the milkers, and their winter eggs. Esc or the close mark
 * closes it.
 */
export function PlantCard({ card: source, controller }: PlantCardProps) {
  const { card } = useViewModel(source);
  const close = useCallback(() => controller.close(), [controller]);
  if (!card) return null;
  return (
    <InfoCard label={t('plant.label')} testId="plant-card" title={t('plant.name')} onClose={close}>
      <NatureFact kind="dandelion" simple={card.simple} />
      <p className={styles.about}>{about(card.aphids, card.eggs, card.stored)}</p>
      <Species card={card} />
      {card.aphids !== null && card.aphids > 0 && (
        <SourceLine
          gives={card.eatAphids ? BOTH : SUGAR}
          note={`${t('plant.gives.honeydew')}${card.eatAphids ? ` ${t('plant.gives.eating')}` : ''}`}
        />
      )}
      {card.aphids !== null && (
        <dl className={styles.facts}>
          <Fact name={t('plant.aphids')} value={formatInteger(card.aphids)} />
          <Fact
            name={t('plant.honeydew')}
            value={t('plant.mg', { mg: formatDecimal(card.honeydewMg) })}
          />
          {card.yieldMg > 0 && (
            <Fact
              name={t('plant.yield')}
              value={t('plant.mg', { mg: formatInteger(card.yieldMg) })}
              testId="plant-yield"
            />
          )}
          {card.stored > 0 && (
            <Fact
              name={t('plant.storedEggs')}
              value={formatInteger(card.stored)}
              testId="plant-stored-eggs"
            />
          )}
          {card.eggs > 0 && (
            <Fact name={t('plant.eggs')} value={formatInteger(card.eggs)} testId="plant-eggs" />
          )}
          {card.barn !== null && (
            <Fact
              name={t('plant.barn')}
              value={t('plant.barnDone', { percent: formatInteger(card.barn) })}
              testId="plant-barn"
            />
          )}
        </dl>
      )}
      <EatChoice card={card} controller={controller} />
      {card.barn !== null && <p className={styles.about}>{t('plant.barnAbout')}</p>}
    </InfoCard>
  );
}

/** Which aphids live there (M10-05). */
function Species({ card }: { readonly card: PlantCardModel }) {
  if (card.aphids === null || card.aphids === 0) return null;
  return (
    <p className={styles.about} data-testid="plant-species">
      {t(`plant.species.${card.plant}` as MessageKey)}
    </p>
  );
}

/** Only milked, or eaten too when protein is short (M10-05). */
function EatChoice(props: { card: PlantCardModel; controller: PlantController }) {
  const { card, controller } = props;
  if (card.aphids === null || card.aphids === 0) return null;
  return (
    <label className={styles.about} title={t('plant.eat.hint')}>
      <input
        type="checkbox"
        checked={card.eatAphids}
        data-testid="plant-eat-aphids"
        onChange={(event) => controller.setEating(event.target.checked)}
      />{' '}
      {t('plant.eat.label')}
    </label>
  );
}

const SUGAR = ['sugar'] as const;
const BOTH = ['sugar', 'protein'] as const;

/** What the card says of the plant's aphids. */
function about(aphids: number | null, eggs: number, stored: number): string {
  if (aphids === null) return t('plant.about.unknown');
  if (aphids === 0 && stored > 0) return t('plant.about.stored');
  if (aphids === 0 && eggs > 0) return t('plant.about.eggs');
  return aphids > 0 ? t('plant.about.aphids') : t('plant.about.none');
}
