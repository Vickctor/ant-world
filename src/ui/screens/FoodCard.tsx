import type { FoodController } from '@application/controllers/FoodController';
import type { FoodAmount, FoodViewModel } from '@application/presenters/FoodPresenter';
import type { ViewModelSource } from '@application/presenters/ViewModelSource';
import { useCallback } from 'react';
import { Fact, InfoCard } from '../components/InfoCard';
import styles from '../components/InfoCard.module.css';
import { SourceLine } from '../components/SourceLine';
import { useViewModel } from '../hooks/useViewModel';
import { formatDecimal, formatInteger, formatPrecise, formatShare } from '../i18n/format';
import { t } from '../i18n/t';

export interface FoodCardProps {
  readonly card: ViewModelSource<FoodViewModel>;
  readonly controller: FoodController;
  /** Plans a squad to fetch the piece; omitted where there are no squads. */
  readonly onFetch?: (id: number) => void;
}

/**
 * The card of a piece of food the player clicked (M5-02e, ADR-0091): what it is, what is left
 * of it as the ants carry it off a bite at a time, and how long it keeps. Esc or the close mark
 * closes it; it closes by itself once the piece is gone.
 */
export function FoodCard({ card: source, controller, onFetch }: FoodCardProps) {
  const { card } = useViewModel(source);
  const close = useCallback(() => controller.close(), [controller]);
  if (!card) return null;
  const { id, kind, amounts, simple, fetchable } = card;
  return (
    <InfoCard
      label={t('nature.food.label')}
      testId="food-card"
      data={{ 'data-kind': kind }}
      title={t(`nature.food.name.${kind}`)}
      onClose={close}
    >
      <p className={styles.about}>{t(`nature.food.${simple ? 'kid' : 'about'}.${kind}`)}</p>
      <SourceLine gives={amounts.filter((a) => a.wholeMg > 0).map((a) => a.nutrient)} />
      <dl className={styles.facts}>
        {amounts.map((amount) => (
          <Amount key={amount.nutrient} amount={amount} />
        ))}
        <Keeping freshHours={card.freshHours} goneHours={card.goneHours} />
      </dl>
      {card.spoiled && <p className={styles.state}>{t('nature.food.spoiled')}</p>}
      {card.rotting && (
        <p className={styles.state} data-testid="food-rotting">
          {t(simple ? 'nature.food.rottingKid' : 'nature.food.rotting')}
        </p>
      )}
      {card.waitsFor !== null && (
        <p className={styles.state} data-testid="food-store-full">
          {t('nature.food.storeFull', { nutrient: t(`squads.nutrient.${card.waitsFor}`) })}
        </p>
      )}
      {onFetch && fetchable && (
        <button
          type="button"
          className={styles.action}
          title={t('nature.food.sendHint')}
          data-testid="food-fetch"
          onClick={() => onFetch(id)}
        >
          {t('nature.food.send')}
        </button>
      )}
    </InfoCard>
  );
}

/** A nutrient: left of all it held, and a bar that shrinks as the ants carry it off. */
function Amount({ amount }: { readonly amount: FoodAmount }) {
  const { nutrient, leftMg, wholeMg, fine } = amount;
  const show = fine ? formatPrecise : formatDecimal;
  return (
    <Fact
      name={t(`nature.food.${nutrient}`)}
      value={t('nature.food.amount', {
        ...{ left: show(leftMg), whole: show(wholeMg) },
        share: formatShare(amount.share),
      })}
      share={wholeMg > 0 ? leftMg / wholeMg : 0}
      hint={t('nature.food.amountHint')}
      testId={`food-${nutrient}`}
      data={{ 'data-left': leftMg }}
    />
  );
}

/** How long it stays fresh, and when it is gone. */
function Keeping(props: { readonly freshHours: number | null; readonly goneHours: number }) {
  const { freshHours, goneHours } = props;
  return (
    <>
      {freshHours !== null && (
        <Fact
          name={t('nature.food.fresh')}
          value={
            freshHours > 0
              ? t('nature.food.freshFor', { hours: formatInteger(freshHours) })
              : t('nature.food.freshSoon')
          }
        />
      )}
      <Fact
        name={t('nature.food.gone')}
        value={
          goneHours > 0
            ? t('nature.food.goneIn', { hours: formatInteger(goneHours) })
            : t('nature.food.goneSoon')
        }
      />
    </>
  );
}
