import type { FoodController } from '@application/controllers/FoodController';
import type { FoodAmount, FoodViewModel } from '@application/presenters/FoodPresenter';
import type { ViewModelSource } from '@application/presenters/ViewModelSource';
import { useCallback } from 'react';
import { SourceLine } from '../components/SourceLine';
import { useKey } from '../hooks/useKey';
import { useViewModel } from '../hooks/useViewModel';
import { formatDecimal, formatInteger, formatPrecise, formatShare } from '../i18n/format';
import { t } from '../i18n/t';
import styles from './ChamberCard.module.css';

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
  useKey('Escape', card ? close : null);
  if (!card) return null;
  const { id, kind, amounts, kid, fetchable } = card;
  return (
    <section
      className={styles.card}
      aria-label={t('nature.food.label')}
      data-testid="food-card"
      data-kind={kind}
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
      <h2 className={styles.name}>{t(`nature.food.name.${kind}`)}</h2>
      <p className={styles.about}>{t(`nature.food.${kid ? 'kid' : 'about'}.${kind}`)}</p>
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
          {t(kid ? 'nature.food.rottingKid' : 'nature.food.rotting')}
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
    </section>
  );
}

/** A nutrient: left of all it held, and a bar that shrinks as the ants carry it off. */
function Amount({ amount }: { readonly amount: FoodAmount }) {
  const { nutrient, leftMg, wholeMg, fine } = amount;
  const show = fine ? formatPrecise : formatDecimal;
  const share = wholeMg > 0 ? Math.min(1, leftMg / wholeMg) : 0;
  return (
    <div className={styles.fact} data-testid={`food-${nutrient}`} data-left={leftMg}>
      <dt>{t(`nature.food.${nutrient}`)}</dt>
      <dd title={t('nature.food.amountHint')}>
        {t('nature.food.amount', {
          ...{ left: show(leftMg), whole: show(wholeMg) },
          share: formatShare(amount.share),
        })}
      </dd>
      <span className={styles.bar} aria-hidden="true">
        <span style={{ width: `${Math.round(share * 100)}%` }} />
      </span>
    </div>
  );
}

/** How long it stays fresh, and when it is gone. */
function Keeping(props: { readonly freshHours: number | null; readonly goneHours: number }) {
  const { freshHours, goneHours } = props;
  const hours = (n: number) => formatInteger(n);
  return (
    <>
      {freshHours !== null && (
        <div className={styles.fact}>
          <dt>{t('nature.food.fresh')}</dt>
          <dd>
            {freshHours > 0
              ? t('nature.food.freshFor', { hours: hours(freshHours) })
              : t('nature.food.freshSoon')}
          </dd>
        </div>
      )}
      <div className={styles.fact}>
        <dt>{t('nature.food.gone')}</dt>
        <dd>
          {goneHours > 0
            ? t('nature.food.goneIn', { hours: hours(goneHours) })
            : t('nature.food.goneSoon')}
        </dd>
      </div>
    </>
  );
}
