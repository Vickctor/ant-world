import type { AlarmNews, AlarmViewModel } from '@application/presenters/AlarmPresenter';
import type { ViewModelSource } from '@application/presenters/ViewModelSource';
import { useViewModel } from '../hooks/useViewModel';
import { formatInteger } from '../i18n/format';
import { t } from '../i18n/t';
import { EventStrip } from './actions/EventStrip';
import styles from './SquadPanel.module.css';

export interface AlarmSectionProps {
  readonly alarm: ViewModelSource<AlarmViewModel>;
  /** Turns to the spider in the garden. */
  readonly onShow: (id: number) => void;
}

/**
 * The spider's warning and the „Mindenki haza” alarm (MS-11, ADR-0067) as events in the top
 * right corner; the button itself is on the actions sheet.
 */
export function AlarmSection({ alarm, onShow }: AlarmSectionProps) {
  const model = useViewModel(alarm);
  if (!model.available) return null;
  const { minutesLeft, spiderId, news } = model;
  return (
    <>
      {spiderId !== null && !model.fleeing && (
        <Warning model={model} onShow={() => onShow(spiderId)} />
      )}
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

function Warning({ model, onShow }: { model: AlarmViewModel; onShow: () => void }) {
  const { caught, kills, minutesLeft } = model;
  return (
    <EventStrip
      summary={t('alarm.spider.here')}
      tone="alert"
      testId="spider-warning"
      data={{ 'data-caught': caught }}
    >
      {caught > 0 && (
        <p className={styles.line}>
          {t(kills ? 'alarm.spider.caught' : 'alarm.spider.scared', {
            count: formatInteger(caught),
          })}
        </p>
      )}
      {minutesLeft === null && <p className={styles.line}>{t('alarm.spider.advice')}</p>}
      <div className={styles.actions}>
        <button type="button" className={styles.plain} data-testid="spider-show" onClick={onShow}>
          {t('alarm.spider.show')}
        </button>
      </div>
    </EventStrip>
  );
}

function newsText({ kind, count }: AlarmNews): string {
  return kind === 'over'
    ? t('alarm.over')
    : t(`alarm.left.${kind}`, { count: formatInteger(count) });
}
