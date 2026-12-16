import type {
  AlarmNews,
  AlarmPresenter,
  AlarmViewModel,
} from '@application/presenters/AlarmPresenter';
import type { ViewModelSource } from '@application/presenters/ViewModelSource';
import { useCallback } from 'react';
import { useKey } from '../hooks/useKey';
import { useViewModel } from '../hooks/useViewModel';
import { formatInteger } from '../i18n/format';
import { t } from '../i18n/t';
import styles from './SquadPanel.module.css';

export interface AlarmSectionProps {
  readonly alarm: ViewModelSource<AlarmViewModel> & Pick<AlarmPresenter, 'toggle'>;
  /** Turns to the spider in the garden. */
  readonly onShow: (id: number) => void;
}

/**
 * The spider's warning and the „Mindenki haza” alarm (MS-11, ADR-0067), above the squads: the
 * button is always there, the warning while a spider is in the garden.
 */
export function AlarmSection({ alarm, onShow }: AlarmSectionProps) {
  const model = useViewModel(alarm);
  const toggle = useCallback(() => alarm.toggle(), [alarm]);
  useKey('h', model.available ? toggle : null);
  if (!model.available) return null;
  const { minutesLeft, spiderId, news } = model;
  const on = minutesLeft !== null;
  return (
    <>
      {spiderId !== null && !model.fleeing && (
        <Warning model={model} onShow={() => onShow(spiderId)} />
      )}
      {news && (
        <p className={styles.card} role="status" data-testid="alarm-news" data-kind={news.kind}>
          {newsText(news)}
        </p>
      )}
      {on && (
        <p className={styles.card} role="status" data-testid="alarm-on">
          {t('alarm.on', { minutes: formatInteger(minutesLeft) })}
        </p>
      )}
      <button
        type="button"
        className={styles.open}
        aria-pressed={on}
        title={t(on ? 'alarm.offHint' : 'alarm.homeHint')}
        data-testid="alarm-toggle"
        onClick={toggle}
      >
        {t(on ? 'alarm.off' : 'alarm.home')}
      </button>
    </>
  );
}

function Warning({ model, onShow }: { model: AlarmViewModel; onShow: () => void }) {
  const { caught, kills, minutesLeft } = model;
  return (
    <div className={styles.card} role="alert" data-testid="spider-warning" data-caught={caught}>
      <p className={styles.warning}>{t('alarm.spider.here')}</p>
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
    </div>
  );
}

function newsText({ kind, count }: AlarmNews): string {
  return kind === 'over'
    ? t('alarm.over')
    : t(`alarm.left.${kind}`, { count: formatInteger(count) });
}
