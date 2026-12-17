import type { SquadController } from '@application/controllers/SquadController';
import type { HuntNews } from '@application/huntInfo';
import type {
  EndedSquad,
  SquadCard,
  SquadsViewModel,
  SquadTarget,
} from '@application/presenters/SquadPresenter';
import type { ViewModelSource } from '@application/presenters/ViewModelSource';
import type { HuntOdds } from '@domain/hunt/HuntBalance';
import { useCallback } from 'react';
import { useKey } from '../hooks/useKey';
import { useViewModel } from '../hooks/useViewModel';
import { formatInteger } from '../i18n/format';
import { t } from '../i18n/t';
import { AlarmSection, type AlarmSectionProps } from './AlarmSection';
import { EntranceSection, type EntranceSectionProps } from './EntranceSection';
import { HuntProgress } from './HuntProgress';
import { PostSection, type PostSectionProps } from './PostSection';
import styles from './SquadPanel.module.css';
import { TrailSection, type TrailSectionProps } from './TrailSection';

export interface SquadPanelProps {
  readonly squads: ViewModelSource<SquadsViewModel>;
  readonly controller: SquadController;
  /** A squad's place is in the garden: the view turns there. */
  readonly onArm: () => void;
  /** The spider's news and the alarm (MS-11). */
  readonly alarm: AlarmSectionProps['alarm'];
  /** The nest entrance (MS-07). */
  readonly entrance: EntranceSectionProps['entrance'];
  readonly onShowSpider: (id: number) => void;
  /** The guard posts (MS-10). */
  readonly posts: Omit<PostSectionProps, 'onArm'>;
  /** The pheromone trails (MS-06). */
  readonly trails: Omit<TrailSectionProps, 'onArm'>;
}

/**
 * The player's squads (MS-05b, ADR-0064), above the view switch: a card for each, which takes
 * command of it; the plan of a new one with the number of ants; and how the last one ended.
 */
export function SquadPanel(props: SquadPanelProps) {
  const { squads, controller, onArm } = props;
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
      <AlarmSection alarm={props.alarm} onShow={props.onShowSpider} />
      <EntranceSection entrance={props.entrance} />
      <PostSection {...props.posts} onArm={onArm} />
      <TrailSection {...props.trails} onArm={onArm} />
      {model.squads.map((squad) => (
        <Card
          key={squad.slot}
          squad={squad}
          onSelect={() => select(squad.slot, squad.selected)}
          onDisband={() => controller.disband(squad.slot)}
        />
      ))}
      <News model={model} />
      {model.resting > 0 && (
        <p className={styles.card} data-testid="squad-resting">
          {model.resting === 1
            ? t('squads.resting.one')
            : t('squads.resting.many', { count: formatInteger(model.resting) })}
        </p>
      )}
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

const oddsText = (odds: HuntOdds) => t('squads.odds.label', { odds: t(`squads.odds.${odds}`) });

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
        {squad.odds !== null && <span className={styles.doing}>{oddsText(squad.odds)}</span>}
        {squad.stage !== null && <HuntProgress squad={squad} stage={squad.stage} />}
        {squad.selected && squad.doing !== 'fighting' && (
          <span className={styles.order}>{t('squads.selected')}</span>
        )}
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
function News({ model: { rejection, ended, hunt } }: { model: SquadsViewModel }) {
  if (rejection !== null) {
    return (
      <p className={styles.card} role="status" data-testid="squad-rejected">
        {t('squads.rejected', { reason: t(`rejection.${rejection}`) })}
      </p>
    );
  }
  return (
    <>
      {hunt && <Hunt hunt={hunt} />}
      {ended && <Ended ended={ended} />}
    </>
  );
}

/** How a hunt ended, and what it cost (MS-09). */
function Hunt({ hunt: { slot, prey, outcome, lost } }: { hunt: HuntNews }) {
  const spider = prey === 'spider' && outcome === 'drivenOff';
  return (
    <p className={styles.card} role="status" data-testid="squad-hunt" data-outcome={outcome}>
      {t(spider ? 'squads.hunt.drivenOffSpider' : `squads.hunt.${outcome}`, {
        name: nameOf(slot),
        prey: prey === null ? '' : t(`squads.food.${prey}`),
      })}{' '}
      {lost > 0 ? t('squads.hunt.lost', { count: formatInteger(lost) }) : t('squads.hunt.noneLost')}
    </p>
  );
}

function Ended({ ended: { slot, reason, loads } }: { ended: EndedSquad }) {
  return (
    <p className={styles.card} role="status" data-testid="squad-ended" data-reason={reason}>
      {t(`squads.ended.${reason}`, { name: nameOf(slot) })}{' '}
      {loads > 0 && t('squads.endedLoads', { loads: formatInteger(loads) })}
    </p>
  );
}

/** What the squad will do at its target. */
function aboutKey(planned: SquadTarget, hunting: boolean) {
  if (planned === 'place') return 'squads.aboutPlace';
  if (planned === 'larva') return 'squads.aboutLarva';
  if (planned === 'spider') return 'squads.aboutSpider';
  return hunting ? 'squads.aboutHunt' : 'squads.aboutFood';
}

/** The plan: what for, how many of the free ants, and the send button. */
function Plan(props: {
  model: SquadsViewModel;
  controller: SquadController;
  onCancel: () => void;
}) {
  const { model, controller, onCancel } = props;
  const { planned, odds, free, count, full } = model;
  if (planned === null) return null;
  return (
    <div className={styles.card} data-testid="squad-plan" data-target={planned}>
      <h2 className={styles.title}>
        {t('squads.target', { target: t(`squads.food.${planned}`) })}
      </h2>
      <p className={styles.line}>{t(aboutKey(planned, odds !== null))}</p>
      {full && <p className={styles.warning}>{t('squads.full')}</p>}
      {!full && free === 0 && <p className={styles.warning}>{t('squads.none')}</p>}
      {!full && free > 0 && (
        <Count
          free={free}
          guards={model.guards}
          count={count}
          onCount={(n) => controller.setCount(n)}
        />
      )}
      {!full && free > 0 && odds !== null && (
        <p className={styles.odds} data-testid="squad-odds" data-odds={odds}>
          {oddsText(odds)}
        </p>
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

function Count(props: {
  free: number;
  guards: number;
  count: number;
  onCount: (count: number) => void;
}) {
  const { free, guards, count, onCount } = props;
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
      <p className={styles.hint}>
        {t('squads.free', { free: formatInteger(free - guards) })}
        {guards > 0 && ` ${t('squads.guards', { guards: formatInteger(guards) })}`}
      </p>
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
