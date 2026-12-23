import type { AntModeController } from '@application/controllers/AntModeController';
import type { AntModeViewModel } from '@application/presenters/AntModePresenter';
import { useEffect, useRef } from 'react';
import { formatInteger } from '../../i18n/format';
import { t } from '../../i18n/t';
import styles from './AntGuide.module.css';
import { AntMap, type AntMapProps } from './AntMap';

const KEYS = [
  ['WASD', 'walk'],
  ['Shift', 'run'],
  ['E', 'act'],
  ['Q', 'smell'],
  ['R', 'trail'],
  ['Esc', 'leave'],
] as const;

/** Bottom left while the player is in an ant (M9-07): her map, and the keys beside it. */
export function AntGuide(props: {
  readonly controller: AntModeController;
  readonly map: AntMapProps | undefined;
  readonly inNest: boolean;
}) {
  const { controller, map, inNest } = props;
  return (
    <div className={styles.guide}>
      {map && <AntMap {...map} controller={controller} inNest={inNest} />}
      <dl className={styles.keys} data-testid="ant-mode-keys">
        {KEYS.map(([key, does]) => (
          <div key={key}>
            <dt>
              <kbd>{key}</kbd>
            </dt>
            <dd>{t(`antMode.keys.${does}`)}</dd>
          </div>
        ))}
        <div>
          <dt>{t('antMode.keys.left')}</dt>
          <dd>{t('antMode.keys.bite')}</dd>
        </div>
        <div>
          <dt>{t('antMode.keys.right')}</dt>
          <dd>{t('antMode.keys.feel')}</dd>
        </div>
        <div>
          <dt>{t('antMode.keys.mouse')}</dt>
          <dd>{t('antMode.keys.look')}</dd>
        </div>
        <div>
          <dt>{t('antMode.keys.wheel')}</dt>
          <dd>{t('antMode.keys.behind')}</dd>
        </div>
      </dl>
    </div>
  );
}

/** A big arrow to her goal, lying as on the ground before her: up is straight ahead. */
export function GoalArrow(props: {
  readonly controller: AntModeController;
  readonly goal: AntModeViewModel['goal'];
}) {
  const { controller, goal } = props;
  const arrow = useRef<SVGSVGElement>(null);
  const text = useRef<HTMLSpanElement>(null);
  useEffect(() => {
    let frame = 0;
    let shown = -1;
    const follow = () => {
      frame = requestAnimationFrame(follow);
      if (arrow.current) arrow.current.style.rotate = `${controller.homeBearing.toFixed(3)}rad`;
      const cm = Math.round(controller.homeMm / 10);
      if (cm === shown || !text.current) return;
      shown = cm;
      text.current.textContent = t(`antMode.${goal}`, { cm: formatInteger(cm) });
    };
    follow();
    return () => cancelAnimationFrame(frame);
  }, [controller, goal]);
  return (
    <div className={styles.goal} data-testid="ant-mode-goal">
      <div className={styles.dial}>
        <svg ref={arrow} viewBox="-32 -32 64 64" aria-hidden="true">
          <path d="M0 -28 L20 -4 H8.5 V26 H-8.5 V-4 H-20 Z" />
        </svg>
      </div>
      <span ref={text} />
    </div>
  );
}
