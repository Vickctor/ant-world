import { LOOP_SPEEDS } from '@application/loop/loopTiming';
import type { SpeedPresenter, SpeedViewModel } from '@application/presenters/SpeedPresenter';
import type { ViewModelSource } from '@application/presenters/ViewModelSource';
import { useCallback } from 'react';
import { useKey } from '../hooks/useKey';
import { useViewModel } from '../hooks/useViewModel';
import { formatDate, formatHour } from '../i18n/format';
import { t } from '../i18n/t';
import styles from './SpeedControl.module.css';

export interface SpeedControlProps {
  readonly speed: ViewModelSource<SpeedViewModel> &
    Pick<SpeedPresenter, 'togglePause' | 'setSpeed'>;
}

/** The garden's clock, pause and the game's speeds in the top bar (MS-01, ADR-0105). */
export function SpeedControl({ speed: source }: SpeedControlProps) {
  const { paused, speed, slowed, gardenMs } = useViewModel(source);
  const toggle = useCallback(() => source.togglePause(), [source]);
  useKey(' ', toggle);
  useKey(
    '1',
    useCallback(() => source.setSpeed(LOOP_SPEEDS[0]), [source]),
  );
  useKey(
    '2',
    useCallback(() => source.setSpeed(LOOP_SPEEDS[1]), [source]),
  );
  useKey(
    '3',
    useCallback(() => source.setSpeed(LOOP_SPEEDS[2]), [source]),
  );
  return (
    <section className={styles.row} aria-label={t('time.label')} data-testid="speed-control">
      {gardenMs > 0 && (
        <span
          className={styles.clock}
          title={t('time.gardenHint', { date: formatDate(gardenMs), time: formatHour(gardenMs) })}
          data-testid="garden-clock"
        >
          {formatHour(gardenMs)}
        </span>
      )}
      <section className={styles.speeds} aria-label={t('time.label')}>
        <button
          type="button"
          className={styles.button}
          aria-label={t('time.pause')}
          aria-pressed={paused}
          title={t('time.pauseHint')}
          onClick={toggle}
          data-testid="speed-pause"
        >
          II
        </button>
        {LOOP_SPEEDS.map((choice, k) => (
          <button
            key={choice}
            type="button"
            className={styles.button}
            aria-pressed={!paused && speed === choice}
            title={t('time.speedHint', { speed: String(choice), key: String(k + 1) })}
            onClick={() => source.setSpeed(choice)}
            data-testid={`speed-${choice}`}
          >
            {t('time.speed', { speed: String(choice) })}
          </button>
        ))}
      </section>
      {slowed && (
        <p className={styles.slowed} role="status" data-testid="speed-slowed" data-reason={slowed}>
          {t('time.slowed', { reason: t(`time.reason.${slowed}`) })}
        </p>
      )}
    </section>
  );
}
