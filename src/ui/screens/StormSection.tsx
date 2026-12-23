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
import { EventCard } from './EventCard';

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
        <EventCard
          label={t('storm.label')}
          lines={[
            t('storm.coming'),
            t('storm.left', { time: formatRoughDuration(card.minutesLeft) }),
          ]}
          answers={card.answers.map((id) => ({
            id,
            text: t(`storm.answer.${id}`),
            hint: t(`storm.answerHint.${id}`),
          }))}
          waitHint={t('storm.waitHint')}
          testId="storm"
          minutes={card.minutesLeft}
          onAnswer={(answer) => storm.answer(answer)}
          onWait={() => storm.dismiss()}
        />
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
