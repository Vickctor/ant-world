import type {
  FeastNews,
  FeastPresenter,
  FeastViewModel,
} from '@application/presenters/FeastPresenter';
import type { ViewModelSource } from '@application/presenters/ViewModelSource';
import { useViewModel } from '../hooks/useViewModel';
import { formatInteger } from '../i18n/format';
import { type MessageKey, t } from '../i18n/t';
import { EventStrip } from './actions/EventStrip';
import { EventCard } from './EventCard';

export interface FeastSectionProps {
  readonly feast: ViewModelSource<FeastViewModel> & Pick<FeastPresenter, 'answer' | 'dismiss'>;
}

/** The great feast (M5-03b, ADR-0129): the card with the decision, and how it ended. */
export function FeastSection({ feast }: FeastSectionProps) {
  const { card, news } = useViewModel(feast);
  return (
    <>
      {card && (
        <EventCard
          label={t('feast.label')}
          lines={[t(`feast.fallen.${card.kind}` as MessageKey), t('feast.spider')]}
          answers={card.answers.map((id) => ({
            id,
            text: t(`feast.answer.${id}`),
            hint: t(`feast.answerHint.${id}`),
          }))}
          waitHint={t('feast.waitHint')}
          testId="feast"
          onAnswer={(answer) => feast.answer(answer)}
          onWait={() => feast.dismiss()}
        />
      )}
      {news && (
        <EventStrip
          summary={newsText(news)}
          testId="feast-news"
          data={{ 'data-eaten': news.eaten }}
        />
      )}
    </>
  );
}

function newsText({ eaten, takenMg }: FeastNews): string {
  if (takenMg < 0.5) return t('feast.news.none');
  return t(eaten ? 'feast.news.eaten' : 'feast.news.left', { mg: formatInteger(takenMg) });
}
