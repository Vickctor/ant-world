import type { SquadController } from '@application/controllers/SquadController';
import type { LeaderCandidate, SquadCard } from '@application/presenters/SquadPresenter';
import { formatInteger } from '../i18n/format';
import { t } from '../i18n/t';
import styles from './SquadPanel.module.css';

/**
 * Who leads the squad (M10-04, ADR-0135): one of the player's favourites, or nobody; nothing
 * to choose without a favourite.
 */
export function SquadLeader(props: {
  readonly squad: SquadCard;
  readonly candidates: readonly LeaderCandidate[];
  readonly controller: SquadController;
}) {
  const { squad, candidates, controller } = props;
  if (candidates.length === 0) return null;
  return (
    <>
      <label className={styles.line} title={t('squads.leader.hint')}>
        {t('squads.leader.label')}{' '}
        <select
          value={squad.leaderId ?? ''}
          data-testid={`squad-leader-${squad.slot}`}
          onChange={(event) => controller.lead(squad.slot, event.target.value)}
        >
          <option value="">{t('squads.leader.none')}</option>
          {candidates.map((ant) => (
            <option key={ant.id} value={ant.id}>
              {ant.name}
            </option>
          ))}
        </select>
      </label>
      {squad.leaderId !== null && (
        <p className={styles.line}>
          {t('squads.leader.led', { count: formatInteger(squad.leaderLed) })}
        </p>
      )}
    </>
  );
}
