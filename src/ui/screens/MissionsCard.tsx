import type { MissionsViewModel } from '@application/presenters/MissionsPresenter';
import type { ViewModelSource } from '@application/presenters/ViewModelSource';
import type { OpenMission } from '@application/queries/missionAnswers';
import { useViewModel } from '../hooks/useViewModel';
import { formatInteger } from '../i18n/format';
import { t } from '../i18n/t';
import styles from './MissionsCard.module.css';

export interface MissionsCardProps {
  readonly missions: ViewModelSource<MissionsViewModel>;
  /** Opens the journal at the missions (MS-22a): swapping and the done ones are there. */
  readonly onOpen: () => void;
}

/**
 * The open missions in the top left corner (ADR-0105): each goal in a line with how far it is,
 * a thin bar under it; the heading opens the journal's page of them.
 */
export function MissionsCard({ missions, onOpen }: MissionsCardProps) {
  const vm = useViewModel(missions);
  const open = vm.places.flatMap((place) => (place.open ? [place.open] : []));
  if (open.length === 0) return null;
  return (
    <section
      className={styles.card}
      aria-label={t('layout.missions.title')}
      data-testid="missions-card"
    >
      <h2 className={styles.title}>
        <button
          type="button"
          className={styles.open}
          title={t('layout.missions.open')}
          data-news={vm.unseen > 0 || undefined}
          onClick={onOpen}
        >
          {t('layout.missions.title')}
        </button>
      </h2>
      {open.map((mission) => (
        <div
          key={mission.id}
          className={styles.mission}
          data-mission={mission.id}
          data-paused={mission.running === false || undefined}
          title={hintOf(mission)}
        >
          <span className={styles.line}>
            <span>{t(`missions.name.${mission.id}`)}</span>
            <b>{progressText(mission)}</b>
          </span>
          <span className={styles.bar} aria-hidden="true">
            <span
              className={styles.fill}
              style={{
                width: `${Math.min(100, (mission.count / Math.max(1, mission.goal)) * 100)}%`,
              }}
            />
          </span>
        </div>
      ))}
    </section>
  );
}

/** How to go about it, and whether a timed one's time runs now. */
function hintOf({ id, running }: OpenMission): string {
  const how = t(`missions.how.${id}`);
  if (running === null) return how;
  const state = t(running ? 'missions.progress.running' : 'missions.progress.paused');
  return `${how} (${state})`;
}

function progressText(mission: OpenMission): string {
  const numbers = { count: formatInteger(mission.count), goal: formatInteger(mission.goal) };
  return mission.running !== null
    ? t('layout.missions.minutes', numbers)
    : t('layout.missions.count', numbers);
}
