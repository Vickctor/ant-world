import type { TrailController } from '@application/controllers/TrailController';
import type { TrailCard, TrailsViewModel } from '@application/presenters/TrailPresenter';
import type { ViewModelSource } from '@application/presenters/ViewModelSource';
import { useCallback } from 'react';
import { useKey } from '../hooks/useKey';
import { useViewModel } from '../hooks/useViewModel';
import { formatInteger } from '../i18n/format';
import { t } from '../i18n/t';
import styles from './SquadPanel.module.css';

export interface TrailSectionProps {
  readonly trails: ViewModelSource<TrailsViewModel>;
  readonly controller: TrailController;
  /** A trail is drawn in the garden: the view turns there. */
  readonly onArm: () => void;
}

/**
 * The player's pheromone trails (MS-06, ADR-0070), under the squads: a card for each with its
 * strength, the drawing tool, and the news of the last one.
 */
export function TrailSection({ trails, controller, onArm }: TrailSectionProps) {
  const model = useViewModel(trails);
  const { available, full, armed } = model;
  const arm = useCallback(() => {
    onArm();
    controller.arm();
  }, [controller, onArm]);
  const putAway = useCallback(() => controller.putAway(), [controller]);
  useKey('u', armed ? putAway : available && !full ? arm : null);
  useKey('Escape', armed ? putAway : null);
  if (!available) return null;
  return (
    <>
      {model.trails.map((trail) => (
        <Card key={trail.slot} trail={trail} onClear={() => controller.clear(trail.slot)} />
      ))}
      <News model={model} />
      {armed ? (
        <div className={styles.card} data-testid="trail-armed">
          <p className={styles.line}>{t('trails.armed')}</p>
          {!model.free && <p className={styles.warning}>{t('trails.none')}</p>}
          <button
            type="button"
            className={styles.plain}
            data-testid="trail-cancel"
            onClick={putAway}
          >
            {t('trails.cancel')}
          </button>
        </div>
      ) : (
        <button
          type="button"
          className={styles.open}
          title={t(full ? 'trails.full' : 'trails.openHint')}
          disabled={full}
          data-testid="trail-open"
          onClick={arm}
        >
          {t('trails.open')}
        </button>
      )}
    </>
  );
}

const nameOf = (slot: number) => t('trails.name', { slot: formatInteger(slot) });

/** A trail: where it leads, and how strong it is. */
function Card({ trail, onClear }: { trail: TrailCard; onClear: () => void }) {
  const { slot, target, state, percent } = trail;
  const name = nameOf(slot);
  const laid = state !== 'waiting' && state !== 'laying';
  return (
    <div
      className={`${styles.squad} ${styles.trail}`}
      data-testid={`trail-${slot}`}
      data-state={state}
      data-target={target}
    >
      <div className={styles.select}>
        <span className={styles.title}>{name}</span>
        <span>{t(`trails.to.${target}`)}</span>
        <span className={styles.doing}>
          {t(`trails.state.${state}`, { percent: formatInteger(percent) })}
        </span>
        {laid && (
          <meter
            className={styles.strength}
            min={0}
            max={100}
            value={percent}
            aria-label={t('trails.strength')}
          />
        )}
      </div>
      <button
        type="button"
        className={styles.disband}
        aria-label={`${name}: ${t('trails.clear')}`}
        data-testid={`trail-clear-${slot}`}
        onClick={onClear}
      >
        {t('trails.clear')}
      </button>
    </div>
  );
}

function News({ model: { news, rejection } }: { model: TrailsViewModel }) {
  if (rejection !== null) {
    return (
      <p className={styles.card} role="status" data-testid="trail-rejected">
        {t('trails.rejected', { reason: t(`rejection.${rejection}`) })}
      </p>
    );
  }
  if (news === null || news.kind === 'cleared') return null;
  return (
    <p className={styles.card} role="status" data-testid="trail-news" data-kind={news.kind}>
      {t(`trails.news.${news.kind}`, { name: nameOf(news.slot) })}
    </p>
  );
}
