import type { ReturnPresenter, ReturnViewModel } from '@application/presenters/ReturnPresenter';
import type { ViewModelSource } from '@application/presenters/ViewModelSource';
import type { Answer, AnswerId, Situation } from '@application/returns/situations';
import { useViewModel } from '../hooks/useViewModel';
import { formatInteger } from '../i18n/format';
import { t } from '../i18n/t';
import type { ChamberSuggestionCardProps } from './ChamberSuggestionCard';
import styles from './ReturnDecisions.module.css';

export interface ReturnProps {
  readonly returns: ViewModelSource<ReturnViewModel> & Pick<ReturnPresenter, 'answer'>;
  /** The chamber tool, for the answers that dig: the player picks the place. */
  readonly dig?: Pick<ChamberSuggestionCardProps, 'controller' | 'onArm'> | undefined;
}

/** The chamber an answer has the player mark. */
const CHAMBER_OF: Partial<Record<AnswerId, 'brood' | 'store'>> = {
  digBrood: 'brood',
  digStore: 'store',
};

/** What waits for a decision after an absence (MJ-03): each situation, its answers and prices. */
export function ReturnDecisions({ returns, dig }: ReturnProps) {
  const { waiting } = useViewModel(returns);
  if (waiting.length === 0) return null;
  const choose = (situation: Situation, answer: Answer) => {
    returns.answer(situation.id, answer.id);
    const chamber = CHAMBER_OF[answer.id];
    if (!chamber || !dig) return;
    dig.controller.arm(chamber);
    dig.onArm();
  };
  const heading = t('returns.heading', { count: formatInteger(waiting.length) });
  return (
    <section className={styles.card} aria-label={heading} data-testid="returns">
      <h2 className={styles.heading}>{heading}</h2>
      {waiting.map((situation) => (
        <Decision
          key={situation.id}
          situation={situation}
          onChoose={(answer) => choose(situation, answer)}
        />
      ))}
    </section>
  );
}

function Decision(props: { situation: Situation; onChoose: (answer: Answer) => void }) {
  const { id, amount, answers } = props.situation;
  return (
    <div className={styles.situation} data-testid={`return-${id}`}>
      <p className={styles.what}>
        {t(`returns.situation.${id}`, { amount: formatInteger(amount) })}
      </p>
      {answers.map((answer) => {
        const numbers = { amount: formatInteger(answer.amount) };
        return (
          <button
            key={answer.id}
            type="button"
            className={styles.answer}
            onClick={() => props.onChoose(answer)}
            data-testid={`return-${id}-${answer.id}`}
          >
            <strong>{t(`returns.answer.${answer.id}`, numbers)}</strong>
            <span className={styles.price}>{t(`returns.price.${answer.id}`, numbers)}</span>
          </button>
        );
      })}
    </div>
  );
}
