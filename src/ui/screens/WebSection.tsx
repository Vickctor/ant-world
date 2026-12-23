import type { ViewModelSource } from '@application/presenters/ViewModelSource';
import type { WebNews, WebPresenter, WebViewModel } from '@application/presenters/WebPresenter';
import { useViewModel } from '../hooks/useViewModel';
import { formatInteger } from '../i18n/format';
import { t } from '../i18n/t';
import { EventStrip } from './actions/EventStrip';
import { EventCard } from './EventCard';

export interface WebSectionProps {
  readonly web: ViewModelSource<WebViewModel> & Pick<WebPresenter, 'answer' | 'dismiss'>;
}

/** The web spider (M7-06, ADR-0130): the card with the decision, the tearing, and its end. */
export function WebSection({ web }: WebSectionProps) {
  const { card, tearing, news } = useViewModel(web);
  const caught = card?.caught ?? 0;
  const more = caught > 0 ? [t('web.caught', { count: formatInteger(caught) })] : [];
  return (
    <>
      {card && (
        <EventCard
          label={t('web.label')}
          lines={[t('web.spun'), t('web.danger'), ...more]}
          answers={card.answers.map((id) => ({
            id,
            text: t(`web.answer.${id}`),
            hint: t(`web.answerHint.${id}`),
          }))}
          waitHint={t('web.waitHint')}
          testId="web"
          onAnswer={(answer) => web.answer(answer)}
          onWait={() => web.dismiss()}
        />
      )}
      {tearing !== null && (
        <EventStrip
          summary={t('web.tearing', { percent: formatInteger(tearing) })}
          testId="web-tearing"
        />
      )}
      {news && (
        <EventStrip summary={newsText(news)} testId="web-news" data={{ 'data-torn': news.torn }} />
      )}
    </>
  );
}

function newsText({ torn, caught, killed }: WebNews): string {
  if (torn) return t('web.news.torn');
  if (caught === 0) return t('web.news.left');
  return t(killed ? 'web.news.caught' : 'web.news.scared', { count: formatInteger(caught) });
}
