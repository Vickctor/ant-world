import type { PreyController } from '@application/controllers/PreyController';
import type { PreyViewModel } from '@application/presenters/PreyPresenter';
import type { ViewModelSource } from '@application/presenters/ViewModelSource';
import type { PreyKind } from '@domain/prey/PreyBalance';
import { useCallback } from 'react';
import { FoeJaws } from '../components/FoeJaws';
import { Fact, InfoCard } from '../components/InfoCard';
import styles from '../components/InfoCard.module.css';
import { SourceLine } from '../components/SourceLine';
import { useViewModel } from '../hooks/useViewModel';
import { formatInteger } from '../i18n/format';
import { t } from '../i18n/t';
import { Attackers } from './Attackers';
import attackStyles from './Attackers.module.css';

export interface PreyCardProps {
  readonly card: ViewModelSource<PreyViewModel>;
  readonly controller: PreyController;
  /** Plans a squad to hunt the insect (MS-09); omitted where there are no squads. */
  readonly onHunt?: (id: number) => void;
  /** Sends the player's squad `slot` against the insect. */
  readonly onAttack?: (slot: number, id: number) => void;
}

/**
 * The card of a living insect of the garden (MS-08, ADR-0065), opened by a click on it: what it
 * is, what it is doing, how long it stays. Esc or the close mark closes it. Looks like a
 * chamber's card.
 */
export function PreyCard({ card: source, controller, onHunt, onAttack }: PreyCardProps) {
  const { card, attackers } = useViewModel(source);
  const close = useCallback(() => controller.close(), [controller]);
  if (!card) return null;
  const { id, kind, rank, doing, leavesInHours } = card;
  return (
    <InfoCard
      label={t('prey.label')}
      testId="prey-card"
      data={{ 'data-kind': kind }}
      title={t(`prey.name.${kind}`)}
      onClose={close}
    >
      <p className={styles.about}>{t(`prey.about.${kind}`)}</p>
      <SourceLine gives={PREY_GIVES} />
      <dl className={styles.facts}>
        <Fact
          name={t('prey.foe')}
          value={
            <span data-testid="prey-card-rank" data-rank={rank}>
              <FoeJaws rank={rank} /> {t(`prey.rank.${rank}`)}
            </span>
          }
        />
        <Fact
          name={t('prey.now')}
          value={<span data-testid="prey-card-doing">{t(`prey.doing.${doing}`)}</span>}
        />
        <Fact
          name={t('prey.leaves')}
          value={
            leavesInHours === 0
              ? t('prey.soon')
              : t('prey.hours', { hours: formatInteger(leavesInHours) })
          }
        />
      </dl>
      <p className={styles.state}>{t(`prey.fact.${kind}`)}</p>
      {onAttack && attackers.length > 0 && (
        <Attackers attackers={attackers} kind={kind} onAttack={(slot) => onAttack(slot, id)} />
      )}
      {onHunt && (
        <button
          type="button"
          className={attackers.length > 0 ? attackStyles.other : styles.action}
          title={t('prey.huntHint')}
          data-testid="prey-hunt"
          onClick={() => onHunt(id)}
        >
          {t(huntLabel(kind, attackers.length > 0))}
        </button>
      )}
    </InfoCard>
  );
}

/** Every insect brought home is protein (MS-09). */
const PREY_GIVES = ['protein'] as const;

/** The button of a new squad: the only way to attack while there is none. */
function huntLabel(kind: PreyKind, others: boolean) {
  if (others) return 'prey.newSquad';
  return kind === 'spider' ? 'prey.fightOff' : 'prey.hunt';
}
