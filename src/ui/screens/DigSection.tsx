import type { DigController } from '@application/controllers/DigController';
import type { DigViewModel } from '@application/presenters/DigPresenter';
import type { ViewModelSource } from '@application/presenters/ViewModelSource';
import { useEffect } from 'react';
import { useViewModel } from '../hooks/useViewModel';
import { formatInteger } from '../i18n/format';
import { t } from '../i18n/t';
import styles from './ColonyPanel.module.css';

export interface DigSectionProps {
  readonly panel: ViewModelSource<DigViewModel>;
  readonly controller: DigController;
  /** Arming the tool shows the nest slice, where the marks are drawn. */
  readonly onArm: () => void;
  /** The dig share is 0%: nobody digs what is marked. */
  readonly idle: boolean;
}

/**
 * The colony panel's digging (M3-01, ADR-0053): the tool that marks a place of the slice to
 * dig by a drag, the marks in the order they are dug with how far each is, and the soil
 * carried out. Esc puts the tool away.
 */
export function DigSection({ panel, controller, onArm, idle }: DigSectionProps) {
  const model = useViewModel(panel);
  const { armed } = model;
  useEffect(() => {
    if (!armed) return;
    const onKey = (event: KeyboardEvent) => {
      if (event.key !== 'Escape') return;
      event.preventDefault();
      controller.arm(false);
    };
    window.addEventListener('keydown', onKey, true);
    return () => window.removeEventListener('keydown', onKey, true);
  }, [armed, controller]);
  if (!model.available) return null;
  const arm = () => {
    if (armed) {
      controller.arm(false);
      return;
    }
    controller.arm(true);
    onArm();
  };
  return (
    <section data-testid="dig-section">
      <h2 className={styles.heading}>{t('directives.digMarks.heading')}</h2>
      <div className={styles.tools}>
        <button
          type="button"
          className={styles.tool}
          data-kind="dig"
          aria-pressed={armed}
          data-testid="dig-tool"
          disabled={!armed && model.marks.length >= model.maxMarks}
          onClick={arm}
        >
          {t('directives.digMarks.tool')}
        </button>
      </div>
      {armed && (
        <p className={styles.armed} role="status">
          {t('directives.digMarks.toolHint')}{' '}
          <button type="button" className={styles.link} onClick={() => controller.arm(false)}>
            {t('directives.cancel')}
          </button>
        </p>
      )}
      {model.rejection && (
        <p className={styles.rejected} role="status" data-testid="dig-rejection">
          {t('directives.rejected', { reason: t(`rejection.${model.rejection}`) })}
        </p>
      )}
      {idle && model.marks.length > 0 && (
        <p className={styles.hint}>{t('directives.digMarks.noShare')}</p>
      )}
      <DigList model={model} controller={controller} />
    </section>
  );
}

function DigList({ model, controller }: { model: DigViewModel; controller: DigController }) {
  if (model.marks.length === 0) {
    return <p className={styles.hint}>{t('directives.digMarks.noMarks')}</p>;
  }
  return (
    <>
      <ol className={styles.marks} data-testid="dig-marks">
        {model.marks.map((mark) => (
          <li key={mark.id} className={styles.mark} data-kind="dig">
            <span>
              {t(mark.order === 1 ? 'directives.digMarks.now' : 'directives.digMarks.waiting', {
                order: formatInteger(mark.order),
                percent: formatInteger(mark.percentDug),
              })}
            </span>
            <button
              type="button"
              className={styles.link}
              title={t('directives.clearHint')}
              onClick={() => controller.clear(mark.id)}
            >
              {t('directives.clear')}
            </button>
          </li>
        ))}
      </ol>
      {model.pellets > 0 && (
        <p className={styles.hint} data-testid="dig-mound">
          {t('directives.digMarks.mound', {
            pellets: formatInteger(model.pellets),
            volume: formatInteger(model.moundMm3),
          })}
        </p>
      )}
    </>
  );
}
