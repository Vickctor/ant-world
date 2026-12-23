import type {
  StormNews,
  StormPresenter,
  StormViewModel,
} from '@application/presenters/StormPresenter';
import type { ViewModelSource } from '@application/presenters/ViewModelSource';
import { useViewModel } from '../hooks/useViewModel';
import { formatInteger, formatRoughDuration } from '../i18n/format';
import { t } from '../i18n/t';
import { EventStrip } from './actions/EventStrip';
import styles from './DecisionNoteCard.module.css';

export interface StormSectionProps {
  readonly storm: ViewModelSource<StormViewModel> & Pick<StormPresenter, 'answer' | 'dismiss'>;
}

/**
 * The cloudburst (M5-03a, ADR-0127) in the top right corner: the card with the decision while
 * it is on its way, and what it cost afterwards (`EntranceSection` warns while it pours in).
 */
export function StormSection({ storm }: StormSectionProps) {
  const { card, news } = useViewModel(storm);
  return (
    <>
      {card && (
        <fieldset
          className={`${styles.note} ${styles.lasting}`}
          aria-label={t('storm.label')}
          data-testid="storm-card"
          data-minutes={card.minutesLeft}
        >
          <p className={styles.question} role="alert">
            {t('storm.coming')}
          </p>
          <p className={styles.question}>
            {t('storm.left', { time: formatRoughDuration(card.minutesLeft) })}
          </p>
          <div className={styles.options}>
            {card.answers.map((answer) => (
              <button
                key={answer}
                type="button"
                className={styles.option}
                title={t(`storm.answerHint.${answer}`)}
                onClick={() => storm.answer(answer)}
                data-testid={`storm-${answer}`}
              >
                {t(`storm.answer.${answer}`)}
              </button>
            ))}
            <button
              type="button"
              className={styles.keep}
              title={t('storm.waitHint')}
              onClick={() => storm.dismiss()}
              data-testid="storm-wait"
            >
              {t('storm.wait')}
            </button>
          </div>
        </fieldset>
      )}
      {news && (
        <EventStrip
          summary={newsText(news)}
          tone={news.flooded ? 'alert' : 'status'}
          testId="storm-news"
          data={{ 'data-flooded': news.flooded }}
        />
      )}
    </>
  );
}

function newsText({ flooded, ants, brood, sugarMg, proteinMg }: StormNews): string {
  if (!flooded) return t('storm.news.dry');
  const lost: string[] = [];
  if (ants > 0) lost.push(t('storm.news.ants', { count: formatInteger(ants) }));
  if (brood > 0) lost.push(t('storm.news.brood', { count: formatInteger(brood) }));
  const food = sugarMg + proteinMg;
  if (food >= 0.5) lost.push(t('storm.news.food', { mg: formatInteger(food) }));
  if (lost.length === 0) return t('storm.news.wet');
  return t('storm.news.flooded', { lost: lost.join(', ') });
}
