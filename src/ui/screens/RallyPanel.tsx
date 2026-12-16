import type { RallyController } from '@application/controllers/RallyController';
import type { RallyViewModel } from '@application/presenters/RallyPresenter';
import type { ViewModelSource } from '@application/presenters/ViewModelSource';
import { useCallback } from 'react';
import { useKey } from '../hooks/useKey';
import { useViewModel } from '../hooks/useViewModel';
import { formatInteger } from '../i18n/format';
import { t } from '../i18n/t';
import styles from './RallyPanel.module.css';

export interface RallyPanelProps {
  readonly rally: ViewModelSource<RallyViewModel>;
  readonly controller: RallyController;
  /** The rally's place is in the garden: the view turns there. */
  readonly onArm: () => void;
}

/**
 * The player's rally (MS-05, ADR-0063), above the view switch: the button that begins one, the
 * plan with the number of ants, the running rally with its recall, and how it ended.
 */
export function RallyPanel({ rally, controller, onArm }: RallyPanelProps) {
  const model = useViewModel(rally);
  const planning = model.armed || model.planned !== null;
  const arm = useCallback(() => {
    onArm();
    controller.arm();
  }, [controller, onArm]);
  const cancel = useCallback(() => controller.cancel(), [controller]);
  useKey('g', model.available ? (planning ? cancel : arm) : null);
  useKey('Escape', planning ? cancel : null);
  if (!model.available) return null;
  return (
    <section className={styles.panel} aria-label={t('rally.label')} data-testid="rally-panel">
      {model.armed && (
        <div className={styles.card}>
          <p className={styles.line}>{t('rally.armed')}</p>
          <Cancel onCancel={cancel} />
        </div>
      )}
      {model.planned !== null && <Plan model={model} controller={controller} onCancel={cancel} />}
      {!planning &&
        (model.running !== null || model.ended !== null || model.rejection !== null) && (
          <Running model={model} onRecall={() => controller.recall()} />
        )}
      {!planning && (
        <button
          type="button"
          className={styles.open}
          title={t('rally.openHint')}
          data-testid="rally-open"
          onClick={arm}
        >
          {t('rally.open')}
        </button>
      )}
    </section>
  );
}

/** The plan: what for, how many of the free ants, and the send button. */
function Plan(props: { model: RallyViewModel; controller: RallyController; onCancel: () => void }) {
  const { model, controller, onCancel } = props;
  const { planned, free, count, sheltering } = model;
  if (planned === null) return null;
  return (
    <div className={styles.card} data-testid="rally-plan" data-target={planned}>
      <h2 className={styles.title}>{t('rally.target', { target: t(`rally.food.${planned}`) })}</h2>
      <p className={styles.line}>
        {t(planned === 'place' ? 'rally.aboutPlace' : 'rally.aboutFood')}
      </p>
      {free === 0 ? (
        <p className={styles.warning}>{t('rally.none')}</p>
      ) : (
        <Count free={free} count={count} onCount={(n) => controller.setCount(n)} />
      )}
      {sheltering && <p className={styles.warning}>{t('rally.sheltering')}</p>}
      <div className={styles.actions}>
        <button
          type="button"
          className={styles.send}
          disabled={free === 0 || sheltering}
          data-testid="rally-send"
          onClick={() => controller.send(count)}
        >
          {t(model.running === null ? 'rally.send' : 'rally.replace')}
        </button>
        <Cancel onCancel={onCancel} />
      </div>
    </div>
  );
}

function Count(props: { free: number; count: number; onCount: (count: number) => void }) {
  const { free, count, onCount } = props;
  const text = t('rally.count', { count: formatInteger(count) });
  return (
    <>
      <div className={styles.count}>
        <button
          type="button"
          className={styles.arrow}
          aria-label={t('rally.fewer')}
          disabled={count <= 1}
          data-testid="rally-fewer"
          onClick={() => onCount(count - 1)}
        >
          ‹
        </button>
        <output data-testid="rally-count">{text}</output>
        <button
          type="button"
          className={styles.arrow}
          aria-label={t('rally.more')}
          disabled={count >= free}
          data-testid="rally-more"
          onClick={() => onCount(count + 1)}
        >
          ›
        </button>
      </div>
      <input
        type="range"
        className={styles.slider}
        min={1}
        max={free}
        value={count}
        aria-label={t('rally.label')}
        aria-valuetext={text}
        data-testid="rally-slider"
        onChange={(event) => onCount(Number(event.target.value))}
      />
      <p className={styles.hint}>{t('rally.free', { free: formatInteger(free) })}</p>
    </>
  );
}

/** The rally that runs, or how the last one ended or was refused. */
function Running({ model, onRecall }: { model: RallyViewModel; onRecall: () => void }) {
  const { running, ended, rejection } = model;
  if (rejection !== null) {
    return (
      <p className={styles.card} role="status" data-testid="rally-rejected">
        {t('rally.rejected', { reason: t(`rejection.${rejection}`) })}
      </p>
    );
  }
  if (running === null) {
    return ended === null ? null : (
      <p className={styles.card} role="status" data-testid="rally-ended" data-reason={ended}>
        {t(`rally.ended.${ended}`)}{' '}
        {model.endedLoads > 0 && t('rally.endedLoads', { loads: formatInteger(model.endedLoads) })}
      </p>
    );
  }
  return (
    <div className={styles.card} data-testid="rally-running" data-ants={model.ants}>
      <h2 className={styles.title}>
        {t('rally.running', {
          count: formatInteger(model.ants),
          target: t(`rally.food.${running}`),
        })}
      </h2>
      <p className={styles.line}>
        {t('rally.left', { minutes: formatInteger(model.minutesLeft) })}
        {model.loads > 0 && ` · ${t('rally.loads', { loads: formatInteger(model.loads) })}`}
      </p>
      <button type="button" className={styles.plain} data-testid="rally-recall" onClick={onRecall}>
        {t('rally.recall')}
      </button>
    </div>
  );
}

function Cancel({ onCancel }: { onCancel: () => void }) {
  return (
    <button type="button" className={styles.plain} data-testid="rally-cancel" onClick={onCancel}>
      {t('rally.cancel')}
    </button>
  );
}
