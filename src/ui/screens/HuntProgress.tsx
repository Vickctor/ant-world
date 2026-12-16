import {
  HUNT_STAGES,
  type HuntStage,
  type SquadCard,
} from '@application/presenters/SquadPresenter';
import { formatInteger } from '../i18n/format';
import { t } from '../i18n/t';
import styles from './HuntProgress.module.css';

/** How a squad's hunt is going: its stage, the insect's strength and the ants lost (ADR-0072). */
export function HuntProgress(props: { readonly squad: SquadCard; readonly stage: HuntStage }) {
  const { squad, stage } = props;
  const now = HUNT_STAGES.indexOf(stage);
  return (
    <span className={styles.progress} data-testid={`squad-stage-${squad.slot}`} data-stage={stage}>
      <span className={styles.stages}>
        {HUNT_STAGES.map((one, k) => (
          <span
            key={one}
            className={styles.stage}
            data-at={k < now ? 'past' : k > now ? '' : 'now'}
          >
            {t(`squads.stage.${one}`)}
          </span>
        ))}
      </span>
      {squad.strength !== null && (
        <span className={styles.strength}>
          {t('squads.strength')}
          <meter min={0} max={100} value={squad.strength} aria-label={t('squads.strength')} />
        </span>
      )}
      {squad.strength !== null && squad.lost > 0 && (
        <span className={styles.lost}>
          {t('squads.lost', { count: formatInteger(squad.lost) })}
        </span>
      )}
    </span>
  );
}
