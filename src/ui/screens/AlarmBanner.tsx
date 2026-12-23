import type { AlarmPresenter, AlarmViewModel } from '@application/presenters/AlarmPresenter';
import type { SpeedViewModel } from '@application/presenters/SpeedPresenter';
import type { ViewModelSource } from '@application/presenters/ViewModelSource';
import { useViewModel } from '../hooks/useViewModel';
import { formatInteger } from '../i18n/format';
import { t } from '../i18n/t';
import styles from './AlarmBanner.module.css';

const NO_SPEED: ViewModelSource<SpeedViewModel | null> = {
  subscribe: () => () => {},
  getSnapshot: () => null,
};

export interface AlarmBannerProps {
  readonly alarm: ViewModelSource<AlarmViewModel> & Pick<AlarmPresenter, 'dismissWarning'>;
  /** Turns to the spider in the garden. */
  readonly onShow: (id: number) => void;
  /** Whether the game has just slowed down for the spider. */
  readonly speed?: ViewModelSource<SpeedViewModel>;
}

/**
 * The spider's warning, the banner at the top middle (MS-11; ADR-0105): who it hunts, how many
 * it caught, that the game slowed to 1×, and a button that turns the camera to it. It goes away
 * once the player has seen the spider or closed it.
 */
export function AlarmBanner({ alarm, onShow, speed }: AlarmBannerProps) {
  const model = useViewModel(alarm);
  const pace = useViewModel(speed ?? NO_SPEED);
  const { spiderId, caught, kills, minutesLeft } = model;
  if (spiderId === null || !model.warning) return null;
  const lines = [t('layout.alarm.sub')];
  if (caught > 0) {
    const key = kills ? 'alarm.spider.caught' : 'alarm.spider.scared';
    lines.push(t(key, { count: formatInteger(caught) }));
  } else if (minutesLeft === null) {
    lines.push(t('alarm.spider.advice'));
  }
  if (pace?.slowed === 'spider') lines.push(t('layout.alarm.slowed'));
  return (
    <section
      className={styles.banner}
      role="alert"
      aria-label={t('alarm.label')}
      data-testid="spider-warning"
      data-caught={caught}
    >
      <span className={styles.text}>
        <b className={styles.title}>{t('layout.alarm.title')}</b>
        <span>{lines.join(' ')}</span>
      </span>
      <button
        type="button"
        className={styles.show}
        data-testid="spider-show"
        onClick={() => {
          alarm.dismissWarning();
          onShow(spiderId);
        }}
      >
        {t('layout.alarm.show')}
      </button>
      <button
        type="button"
        className={styles.close}
        data-testid="spider-dismiss"
        aria-label={t('layout.alarm.close')}
        onClick={() => alarm.dismissWarning()}
      >
        ×
      </button>
    </section>
  );
}
