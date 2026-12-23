import type { EntranceNews, EntranceViewModel } from '@application/presenters/EntrancePresenter';
import type { ViewModelSource } from '@application/presenters/ViewModelSource';
import { useViewModel } from '../hooks/useViewModel';
import { formatInteger } from '../i18n/format';
import { t } from '../i18n/t';
import { EventStrip } from './actions/EventStrip';
import { rescueText } from './RescueSection';

export interface EntranceSectionProps {
  readonly entrance: ViewModelSource<EntranceViewModel>;
}

/**
 * The nest entrance (MS-07, ADR-0073) as events in the top right corner: rain running in, what
 * became of it, while it is shut, and the rescue of the young (MS-07b). Its buttons are on the
 * actions sheet.
 */
export function EntranceSection({ entrance }: EntranceSectionProps) {
  const model = useViewModel(entrance);
  if (!model.available) return null;
  const { phase, news, flooding, burst, rescue } = model;
  return (
    <>
      {flooding && (
        <EventStrip
          summary={t(burst ? 'storm.pouringIn' : 'entrance.flooding')}
          tone="alert"
          testId="entrance-flooding"
          data={{ 'data-burst': burst }}
        />
      )}
      {news && (
        <EventStrip
          summary={newsText(news)}
          testId="entrance-news"
          data={{ 'data-kind': news.kind }}
        />
      )}
      {phase !== 'open' && (
        <EventStrip
          summary={stateText(model)}
          testId="entrance-state"
          data={{ 'data-phase': phase }}
        />
      )}
      {rescue && <EventStrip summary={rescueText(model)} testId="rescue-state" />}
    </>
  );
}

function stateText({ phase, minutesLeft, filled, byColony }: EntranceViewModel): string {
  const minutes = minutesLeft === null ? '' : formatInteger(minutesLeft);
  if (byColony && phase === 'sealed') return t('entrance.state.sealedByColony');
  if (phase === 'closing') {
    return minutesLeft === null
      ? t('entrance.state.gathering')
      : t('entrance.state.filling', { percent: formatInteger(filled), minutes });
  }
  if (phase === 'opening') return t('entrance.state.opening', { minutes });
  return minutesLeft === null
    ? t('entrance.state.sealedRain')
    : t('entrance.state.sealed', { minutes });
}

function newsText({ kind, count }: EntranceNews): string {
  return t(`entrance.news.${kind}`, { count: formatInteger(count) });
}
