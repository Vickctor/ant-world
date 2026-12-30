import type { AlarmPresenter, AlarmViewModel } from '@application/presenters/AlarmPresenter';
import type { SpeedViewModel } from '@application/presenters/SpeedPresenter';
import type { ViewModelSource } from '@application/presenters/ViewModelSource';
import type { ReactNode } from 'react';
import { useViewModel } from '../hooks/useViewModel';
import { formatInteger } from '../i18n/format';
import { t } from '../i18n/t';
import styles from './AlarmBanner.module.css';

const NO_SPEED: ViewModelSource<SpeedViewModel | null> = {
  subscribe: () => () => {},
  getSnapshot: () => null,
};

type Alarm = ViewModelSource<AlarmViewModel> &
  Pick<AlarmPresenter, 'dismissWarning' | 'dismissBird' | 'toggle'>;

export interface AlarmBannerProps {
  readonly alarm: Alarm;
  /** Turns to the spider in the garden. */
  readonly onShow: (id: number) => void;
  /** Turns to the bird on the clearing (MV-02). */
  readonly onShowBird: () => void;
  /** Whether the game has just slowed down for the danger. */
  readonly speed?: ViewModelSource<SpeedViewModel>;
}

/**
 * The warning at the top middle (MS-11; ADR-0105): the hungry bird, which is here for a minute
 * only (MV-02), or else the spider. It says who it hunts, how many it caught and that the game
 * slowed to 1×, and a button turns the camera to it. It goes away once the player has seen it or
 * closed it.
 */
export function AlarmBanner({ alarm, onShow, onShowBird, speed }: AlarmBannerProps) {
  const model = useViewModel(alarm);
  const slowed = useViewModel(speed ?? NO_SPEED)?.slowed ?? null;
  if (model.bird) return <BirdWarning {...{ alarm, model, slowed, onShowBird }} />;
  const { spiderId, caught, kills, minutesLeft } = model;
  if (spiderId === null || !model.warning) return null;
  const lines = [t('layout.alarm.sub')];
  if (caught > 0) {
    const key = kills ? 'alarm.spider.caught' : 'alarm.spider.scared';
    lines.push(t(key, { count: formatInteger(caught) }));
  } else if (minutesLeft === null) {
    lines.push(t('alarm.spider.advice'));
  }
  if (slowed === 'spider') lines.push(t('layout.alarm.slowed'));
  return (
    <Warning
      of="spider"
      title={t('layout.alarm.title')}
      lines={lines}
      caught={caught}
      onClose={() => alarm.dismissWarning()}
    >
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
    </Warning>
  );
}

/** There is little time before it lands, so the alarm is on the warning itself. */
function BirdWarning(props: {
  alarm: Alarm;
  model: AlarmViewModel;
  slowed: SpeedViewModel['slowed'];
  onShowBird: () => void;
}) {
  const { alarm, model, slowed } = props;
  const called = model.minutesLeft !== null;
  const lines = [t(model.bird?.landed ? 'alarm.bird.landed' : 'alarm.bird.above')];
  if (!called) lines.push(t('alarm.bird.advice'));
  if (slowed === 'bird') lines.push(t('layout.alarm.slowed'));
  return (
    <Warning
      of="bird"
      title={t('alarm.bird.title')}
      lines={lines}
      onClose={() => alarm.dismissBird()}
    >
      {!called && (
        <button
          type="button"
          className={styles.show}
          data-testid="bird-alarm"
          onClick={() => alarm.toggle()}
        >
          {t('alarm.bird.call')}
        </button>
      )}
      <button
        type="button"
        className={styles.show}
        data-testid="bird-show"
        onClick={props.onShowBird}
      >
        {t('layout.alarm.show')}
      </button>
    </Warning>
  );
}

function Warning(props: {
  of: 'spider' | 'bird';
  title: string;
  lines: readonly string[];
  caught?: number;
  onClose: () => void;
  children: ReactNode;
}) {
  return (
    <section
      className={styles.banner}
      role="alert"
      aria-label={t('alarm.label')}
      data-testid={`${props.of}-warning`}
      data-caught={props.caught}
    >
      <span className={styles.text}>
        <b className={styles.title}>{props.title}</b>
        <span>{props.lines.join(' ')}</span>
      </span>
      {props.children}
      <button
        type="button"
        className={styles.close}
        data-testid={`${props.of}-dismiss`}
        aria-label={t('layout.alarm.close')}
        onClick={props.onClose}
      >
        ×
      </button>
    </section>
  );
}
