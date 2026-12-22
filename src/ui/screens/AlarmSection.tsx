import type {
  AlarmNews as AlarmNote,
  AlarmViewModel,
} from '@application/presenters/AlarmPresenter';
import type { ViewModelSource } from '@application/presenters/ViewModelSource';
import { useViewModel } from '../hooks/useViewModel';
import { formatInteger } from '../i18n/format';
import { t } from '../i18n/t';
import { EventStrip } from './actions/EventStrip';

export interface AlarmSectionProps {
  readonly alarm: ViewModelSource<AlarmViewModel>;
}

/**
 * The alarm's news in the top right corner (MS-11, ADR-0067; ADR-0105): how the spider left,
 * and how long „Mindenki haza” lasts. The spider's warning is the banner on top (`AlarmBanner`),
 * the button is among the console's commands.
 */
export function AlarmNews({ alarm }: AlarmSectionProps) {
  const model = useViewModel(alarm);
  if (!model.available) return null;
  const { minutesLeft, news } = model;
  return (
    <>
      {news && (
        <EventStrip
          summary={newsText(news)}
          testId="alarm-news"
          data={{ 'data-kind': news.kind }}
        />
      )}
      {minutesLeft !== null && (
        <EventStrip
          summary={t('alarm.on', { minutes: formatInteger(minutesLeft) })}
          testId="alarm-on"
        />
      )}
    </>
  );
}

function newsText({ kind, count }: AlarmNote): string {
  return kind === 'over'
    ? t('alarm.over')
    : t(`alarm.left.${kind}`, { count: formatInteger(count) });
}
