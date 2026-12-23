import type { PlantController } from '@application/controllers/PlantController';
import type { PlantCardModel, PlantViewModel } from '@application/presenters/PlantPresenter';
import type { ViewModelSource } from '@application/presenters/ViewModelSource';
import { useCallback } from 'react';
import { NatureFact } from '../components/NatureFact';
import { SourceLine } from '../components/SourceLine';
import { useKey } from '../hooks/useKey';
import { useViewModel } from '../hooks/useViewModel';
import { formatDecimal, formatInteger } from '../i18n/format';
import { type MessageKey, t } from '../i18n/t';
import styles from './ChamberCard.module.css';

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
  useKey('Escape', card ? close : null);
  if (!card) return null;
  return (
    <section className={styles.card} aria-label={t('plant.label')} data-testid="plant-card">
      <button
        type="button"
        className={styles.close}
        aria-label={t('plant.close')}
        title={t('plant.close')}
        onClick={close}
      >
        ×
      </button>
      <h2 className={styles.name}>{t('plant.name')}</h2>
      <NatureFact kind="dandelion" kid={card.kid} />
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
    </section>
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

function Fact(props: { readonly name: string; readonly value: string; readonly testId?: string }) {
  return (
    <div className={styles.fact} data-testid={props.testId}>
      <dt>{props.name}</dt>
      <dd>{props.value}</dd>
    </div>
  );
}
