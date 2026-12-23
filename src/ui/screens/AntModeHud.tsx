import type { AntModeController } from '@application/controllers/AntModeController';
import type { AntModeViewModel } from '@application/presenters/AntModePresenter';
import type { ViewModelSource } from '@application/presenters/ViewModelSource';
import { type ReactNode, useEffect, useRef } from 'react';
import { useViewModel } from '../hooks/useViewModel';
import { formatInteger } from '../i18n/format';
import { t } from '../i18n/t';
import styles from './AntModeHud.module.css';

export interface AntModeProps {
  readonly presenter: ViewModelSource<AntModeViewModel>;
  readonly controller: AntModeController;
}

/**
 * What is over the scene while the player is in an ant (M9-02): which way the nest is, what she
 * carries, the danger, and for a moment the keys. How the ride ended is told after it.
 */
export function AntModeHud({ presenter, controller }: AntModeProps) {
  const mode = useViewModel(presenter);
  if (mode.ended) {
    return (
      <p className={styles.ended} role="status" data-testid="ant-mode-ended">
        {t(`antMode.ended.${mode.ended}`, { name: mode.name })}
      </p>
    );
  }
  if (!mode.active) return null;
  return (
    <section className={styles.hud} aria-label={t('antMode.label')} data-testid="ant-mode">
      <HomeArrow controller={controller} inside={mode.inside} />
      {mode.danger && (
        <p className={styles.danger} role="alert">
          {t(`antMode.danger.${mode.danger}`)}
        </p>
      )}
      {mode.waiting && <p className={styles.waiting}>{t('antMode.waiting')}</p>}
      <div className={styles.low}>
        {mode.load && <p className={styles.line}>{t(`antCard.carrying.${mode.load}`)}</p>}
        {mode.keys && <Keys />}
      </div>
    </section>
  );
}

/** Points to the nest, or in it to the way out, from where she looks; follows her head by itself, not through React. */
function HomeArrow(props: { readonly controller: AntModeController; readonly inside: boolean }) {
  const { controller, inside } = props;
  const arrow = useRef<HTMLSpanElement>(null);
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
      text.current.textContent = t(inside ? 'antMode.out' : 'antMode.nest', {
        cm: formatInteger(cm),
      });
    };
    follow();
    return () => cancelAnimationFrame(frame);
  }, [controller, inside]);
  return (
    <div className={styles.nest}>
      <span ref={arrow} className={styles.arrow} aria-hidden="true">
        ▲
      </span>
      <span ref={text} />
    </div>
  );
}

function Keys() {
  return (
    <p className={styles.line}>
      <Key name="WASD">{t('antMode.keys.walk')}</Key>
      <span>{t('antMode.keys.look')}</span>
      <Key name="Shift">{t('antMode.keys.run')}</Key>
      <span>{t('antMode.keys.behind')}</span>
      <Key name="Esc">{t('antMode.keys.leave')}</Key>
    </p>
  );
}

function Key(props: { readonly name: string; readonly children: ReactNode }) {
  return (
    <span>
      <kbd className={styles.key}>{props.name}</kbd> {props.children}
    </span>
  );
}
