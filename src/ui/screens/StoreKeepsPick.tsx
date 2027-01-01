import type { ChamberController } from '@application/controllers/ChamberController';
import type { ChamberCardModel } from '@application/presenters/ChamberPresenter';
import type { StoreKeeps } from '@domain/world/Zone';
import styles from '../components/InfoCard.module.css';
import { t } from '../i18n/t';

const KEEPS = ['mixed', 'sugar', 'protein'] as const satisfies readonly StoreKeeps[];

/** What the player has this store chamber keep (M8-25b): both foods, or only one. */
export function StoreKeepsPick(props: {
  readonly card: ChamberCardModel;
  readonly controller: ChamberController;
}) {
  const { card, controller } = props;
  const { plan, food } = card;
  if (!plan || !food) return null;
  /** The food choosing `keeps` would give up, if only this chamber has it. */
  const lastOf = (keeps: StoreKeeps) => plan.last.find((one) => keeps !== 'mixed' && one !== keeps);
  return (
    <fieldset className={styles.choice} data-testid="chamber-card-keeps">
      <legend>{t('chamber.keeps.label')}</legend>
      {KEEPS.map((keeps) => {
        const last = plan.keeps === keeps ? undefined : lastOf(keeps);
        return (
          <button
            key={keeps}
            type="button"
            className={styles.pick}
            aria-pressed={plan.keeps === keeps}
            disabled={last !== undefined}
            title={last ? t(`chamber.keeps.last.${last}`) : t('chamber.keeps.hint')}
            data-testid={`chamber-card-keeps-${keeps}`}
            onClick={() => controller.setKeeps(keeps)}
          >
            {t(`chamber.keeps.${keeps}`)}
          </button>
        );
      })}
    </fieldset>
  );
}
