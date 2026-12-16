import type { SquadController } from '@application/controllers/SquadController';
import type {
  EndedSquad,
  SquadCard,
  SquadsViewModel,
} from '@application/presenters/SquadPresenter';
import type { ViewModelSource } from '@application/presenters/ViewModelSource';
import { useCallback } from 'react';
import { useKey } from '../hooks/useKey';
import { useViewModel } from '../hooks/useViewModel';
import { formatInteger } from '../i18n/format';
import { t } from '../i18n/t';
import styles from './SquadPanel.module.css';

export interface SquadPanelProps {
  readonly squads: ViewModelSource<SquadsViewModel>;
  readonly controller: SquadController;
  /** A squad's place is in the garden: the view turns there. */
  readonly onArm: () => void;
}

/**
 * The player's squads (MS-05b, ADR-0064), above the view switch: a card for each, which takes
 * command of it; the plan of a new one with the number of ants; and how the last one ended.
 */
export function SquadPanel({ squads, controller, onArm }: SquadPanelProps) {
  const model = useViewModel(squads);
  const planning = model.armed || model.planned !== null;
  const commanding = model.squads.some((squad) => squad.selected);
  const canForm = model.available && !model.full;
  const arm = useCallback(() => {
    onArm();
    controller.arm();
  }, [controller, onArm]);
  const putAway = useCallback(() => controller.putAway(), [controller]);
  useKey('g', planning ? putAway : canForm ? arm : null);
  useKey('Escape', planning || commanding ? putAway : null);
  if (!model.available) return null;
  const select = (slot: number, selected: boolean) => {
    if (!selected) onArm();
    controller.select(selected ? null : slot);
  };
  return (
    <section className={styles.panel} aria-label={t('squads.label')} data-testid="squad-panel">
      {model.squads.map((squad) => (
        <Card
          key={squad.slot}
          squad={squad}
          onSelect={() => select(squad.slot, squad.selected)}
          onDisband={() => controller.disband(squad.slot)}
        />
      ))}
      <News model={model} />
      {model.armed && (
        <div className={styles.card}>
          <p className={styles.line}>{t('squads.armed')}</p>
          <Cancel onCancel={putAway} />
        </div>
      )}
      {model.planned !== null && <Plan model={model} controller={controller} onCancel={putAway} />}
      {!planning && (
        <button
          type="button"
          className={styles.open}
          title={t(model.full ? 'squads.full' : 'squads.openHint')}
          disabled={model.full}
          data-testid="squad-open"
          onClick={arm}
        >
          {t('squads.open')}
        </button>
      )}
    </section>
  );
}

const nameOf = (slot: number) => t('squads.name', { slot: formatInteger(slot) });

/** A squad: its colour, number, ants and errand; a click takes command of it or lets go. */
function Card(props: { squad: SquadCard; onSelect: () => void; onDisband: () => void }) {
  const { squad, onSelect, onDisband } = props;
  const name = nameOf(squad.slot);
  return (
    <div
      className={styles.squad}
      data-slot={squad.slot}
      data-selected={squad.selected}
      data-testid={`squad-${squad.slot}`}
      data-ants={squad.ants}
      data-doing={squad.doing}
    >
      <button
        type="button"
        className={styles.select}
        aria-pressed={squad.selected}
        title={squad.selected ? t('squads.letGo') : t('squads.select', { name })}
        data-testid={`squad-select-${squad.slot}`}
        onClick={onSelect}
      >
        <span className={styles.title}>{name}</span>
        <span>
          {t('squads.size', {
            count: formatInteger(squad.ants),
            target: t(`squads.food.${squad.target}`),
          })}
        </span>
        <span className={styles.doing}>
          {t(`squads.doing.${squad.doing}`, {
            arrived: formatInteger(squad.arrived),
            loads: formatInteger(squad.loads),
          })}
        </span>
        {squad.selected && <span className={styles.order}>{t('squads.selected')}</span>}
      </button>
      <button
        type="button"
        className={styles.disband}
        aria-label={`${name}: ${t('squads.disband')}`}
        data-testid={`squad-disband-${squad.slot}`}
        onClick={onDisband}
      >
        {t('squads.disband')}
      </button>
    </div>
  );
}

/** A refused order, or how the last squad ended. */
function News({ model: { rejection, ended } }: { model: SquadsViewModel }) {
  if (rejection !== null) {
    return (
      <p className={styles.card} role="status" data-testid="squad-rejected">
        {t('squads.rejected', { reason: t(`rejection.${rejection}`) })}
      </p>
    );
  }
  return ended && <Ended ended={ended} />;
}

function Ended({ ended: { slot, reason, loads } }: { ended: EndedSquad }) {
  return (
    <p className={styles.card} role="status" data-testid="squad-ended" data-reason={reason}>
      {t(`squads.ended.${reason}`, { name: nameOf(slot) })}{' '}
      {loads > 0 && t('squads.endedLoads', { loads: formatInteger(loads) })}
    </p>
  );
}

/** The plan: what for, how many of the free ants, and the send button. */
function Plan(props: {
  model: SquadsViewModel;
  controller: SquadController;
  onCancel: () => void;
}) {
  const { model, controller, onCancel } = props;
  const { planned, free, count, full } = model;
  if (planned === null) return null;
  return (
    <div className={styles.card} data-testid="squad-plan" data-target={planned}>
      <h2 className={styles.title}>
        {t('squads.target', { target: t(`squads.food.${planned}`) })}
      </h2>
      <p className={styles.line}>
        {t(planned === 'place' ? 'squads.aboutPlace' : 'squads.aboutFood')}
      </p>
      {full && <p className={styles.warning}>{t('squads.full')}</p>}
      {!full && free === 0 && <p className={styles.warning}>{t('squads.none')}</p>}
      {!full && free > 0 && (
        <Count free={free} count={count} onCount={(n) => controller.setCount(n)} />
      )}
      <div className={styles.actions}>
        <button
          type="button"
          className={styles.send}
          disabled={free === 0 || full}
          data-testid="squad-form"
          onClick={() => controller.form(count)}
        >
          {t('squads.form')}
        </button>
        <Cancel onCancel={onCancel} />
      </div>
    </div>
  );
}

function Count(props: { free: number; count: number; onCount: (count: number) => void }) {
  const { free, count, onCount } = props;
  const text = t('squads.count', { count: formatInteger(count) });
  return (
    <>
      <div className={styles.count}>
        <button
          type="button"
          className={styles.arrow}
          aria-label={t('squads.fewer')}
          disabled={count <= 1}
          data-testid="squad-fewer"
          onClick={() => onCount(count - 1)}
        >
          ‹
        </button>
        <output data-testid="squad-count">{text}</output>
        <button
          type="button"
          className={styles.arrow}
          aria-label={t('squads.more')}
          disabled={count >= free}
          data-testid="squad-more"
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
        aria-label={t('squads.label')}
        aria-valuetext={text}
        data-testid="squad-slider"
        onChange={(event) => onCount(Number(event.target.value))}
      />
      <p className={styles.hint}>{t('squads.free', { free: formatInteger(free) })}</p>
    </>
  );
}

function Cancel({ onCancel }: { onCancel: () => void }) {
  return (
    <button type="button" className={styles.plain} data-testid="squad-cancel" onClick={onCancel}>
      {t('squads.cancel')}
    </button>
  );
}
