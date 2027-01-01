import type {
  FlightCard,
  FlightViewModel,
  FlightNews as News,
} from '@application/presenters/FlightPresenter';
import { useViewModel } from '../hooks/useViewModel';
import { formatInteger } from '../i18n/format';
import { t } from '../i18n/t';
import { EventStrip } from './actions/EventStrip';
import { EventCard } from './EventCard';
import { type FlightProps, verdict } from './queen/FlightSection';

export interface FlightNewsProps extends FlightProps {
  /** In kid mode nobody is lost: they turn back. */
  readonly gentle: boolean;
}

/** The nuptial flight among the news (M6): a good day, the flight itself, and its small news. */
export function FlightNews({ flight, gentle }: FlightNewsProps) {
  const { card, news } = useViewModel<FlightViewModel>(flight);
  return (
    <>
      {card && (
        <EventCard
          label={t('flight.label')}
          lines={cardLines(card, gentle)}
          answers={card.answers.map((id) => ({
            id,
            text: t(`flight.${id}`),
            hint: t(`flight.${id}Hint`),
          }))}
          waitHint={t('flight.waitHint')}
          testId="flight"
          onAnswer={(answer) => flight.answer(answer)}
          onWait={card.kind === 'ready' ? () => flight.dismiss() : null}
        />
      )}
      {news && <EventStrip summary={newsText(news)} testId="flight-news" />}
    </>
  );
}

function cardLines({ course, signs }: FlightCard, gentle: boolean): string[] {
  if (!course) return [t('flight.ready', { verdict: verdict(signs) })];
  const { ground, away, lost, guarded } = course;
  return [
    t('flight.course.title'),
    t(gentle ? 'flight.course.queensKid' : 'flight.course.queens', {
      ground: formatInteger(ground),
      away: formatInteger(away),
      lost: formatInteger(lost),
    }),
    guarded > 0
      ? t('flight.course.guarded', { percent: formatInteger(guarded) })
      : t('flight.course.unguarded'),
  ];
}

function newsText(news: News): string {
  if (news.kind === 'gone') return t('flight.news.gone', { count: formatInteger(news.count) });
  return t(`flight.news.${news.kind}`, {
    queens: formatInteger(news.queens),
    males: formatInteger(news.males),
  });
}
