import type { MissionPlace, MissionsViewModel } from '@application/presenters/MissionsPresenter';
import type { ViewModelSource } from '@application/presenters/ViewModelSource';
import type { OpenMission } from '@application/queries/missionAnswers';
import { useEffect, useRef, useState } from 'react';
import { useViewModel } from '../../hooks/useViewModel';
import { formatDate, formatHour, formatInteger } from '../../i18n/format';
import { t } from '../../i18n/t';
import { ChainGoals } from './ChainGoals';
import styles from './MissionsTab.module.css';

export interface MissionsTabProps {
  readonly missions: ViewModelSource<MissionsViewModel>;
  /** The player read the page: the done missions are not new any more. */
  readonly onSee: () => void;
  readonly onSwap: (slot: number) => void;
}

/** The goals that are timed: their progress is in garden minutes. */
const TIMED: ReadonlySet<string> = new Set(['twoSquads', 'longGuard', 'guardAphids']);

/**
 * The field journal's missions (MS-22a, ADR-0068): the three goals, how far each is and what it
 * gives, then the latest done ones. Those new when the page opened stay marked while it is open.
 */
export function MissionsTab({ missions, onSee, onSwap }: MissionsTabProps) {
  const vm = useViewModel(missions);
  const [fresh] = useState(
    () => new Set(vm.recent.filter((done) => done.fresh).map((done) => done.worldMs)),
  );
  const see = useRef(onSee);
  see.current = onSee;
  useEffect(() => {
    if (vm.unseen > 0) see.current();
  }, [vm.unseen]);
  return (
    <div className={styles.tab} data-testid="journal-missions">
      <ChainGoals chain={vm.chain} />
      <h2 className={styles.title}>{t('missions.title')}</h2>
      <p className={styles.hint}>{t('missions.intro')}</p>
      <ul className={styles.list}>
        {vm.places.map((place) => (
          <Place key={place.slot} place={place} swapMin={vm.swapMin} onSwap={onSwap} />
        ))}
      </ul>
      {vm.refusal && (
        <p className={styles.hint} role="status">
          {t(`missions.refusal.${vm.refusal}`)}
        </p>
      )}
      <p className={styles.points} data-testid="mission-points">
        {vm.points > 0
          ? t('missions.points.some', { points: formatInteger(vm.points) })
          : t('missions.points.none')}
      </p>
      <h2 className={styles.title}>{t('missions.done')}</h2>
      <p className={styles.hint}>
        {vm.done === 0
          ? t('missions.none')
          : t('missions.doneCount', { count: formatInteger(vm.done) })}
      </p>
      <ul className={styles.list}>
        {vm.recent.map((done) => (
          <li key={done.worldMs + done.id} className={styles.doneRow} data-testid="mission-done">
            <span>
              {t(`missions.name.${done.id}`)}
              {(done.fresh || fresh.has(done.worldMs)) && (
                <span className={styles.fresh}>{t('missions.fresh')}</span>
              )}
            </span>
            <span className={styles.when}>
              {`${formatDate(done.worldMs)}, ${formatHour(done.worldMs)}`}
            </span>
          </li>
        ))}
      </ul>
    </div>
  );
}

/** One place: its goal, or when the next one comes. */
function Place(props: { place: MissionPlace; swapMin: number; onSwap: (slot: number) => void }) {
  const { place, swapMin, onSwap } = props;
  const { kind, open } = place;
  if (!open) {
    return (
      <li className={styles.waiting} data-testid={`mission-${kind}`} data-mission="">
        <span className={styles.kind}>{t(`missions.kind.${kind}`)}</span>
        {place.waitMin > 0
          ? t('missions.waits', { minutes: formatInteger(place.waitMin) })
          : t('missions.empty')}
      </li>
    );
  }
  const later = swapMin > 0;
  return (
    <li className={styles.place} data-testid={`mission-${kind}`} data-mission={open.id}>
      <div className={styles.head}>
        <span className={styles.kind}>{t(`missions.kind.${kind}`)}</span>
        <button
          type="button"
          className={styles.swap}
          disabled={later}
          title={
            later
              ? t('missions.swapLater', { minutes: formatInteger(swapMin) })
              : t('missions.swapHint')
          }
          onClick={() => onSwap(place.slot)}
          data-testid={`mission-${kind}-swap`}
        >
          {t('missions.swap')}
        </button>
      </div>
      <p className={styles.name}>{t(`missions.name.${open.id}`)}</p>
      <p className={styles.how}>{t(`missions.how.${open.id}`)}</p>
      <Progress open={open} />
      <p className={styles.reward}>{rewardText(open)}</p>
    </li>
  );
}

/** How far a goal of more than one step is. */
function Progress({ open }: { open: OpenMission }) {
  if (open.goal <= 1) return null;
  const numbers = { count: formatInteger(open.count), goal: formatInteger(open.goal) };
  return (
    <div className={styles.progress}>
      <div className={styles.bar} aria-hidden="true">
        <div className={styles.fill} style={{ width: `${(open.count / open.goal) * 100}%` }} />
      </div>
      <span>
        {TIMED.has(open.id)
          ? t('missions.progress.minutes', numbers)
          : t('missions.progress.count', numbers)}
      </span>
    </div>
  );
}

function rewardText({ reward }: OpenMission): string {
  if (reward.give === 'points') {
    return t('missions.reward.points', { points: formatInteger(reward.points) });
  }
  return t('missions.reward.food', { food: t(`squads.food.${reward.food}`) });
}
