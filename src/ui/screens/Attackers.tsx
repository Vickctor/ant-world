import type { Attacker } from '@application/presenters/PreyPresenter';
import type { PreyKind } from '@domain/prey/PreyBalance';
import { formatInteger } from '../i18n/format';
import { oddsSentence } from '../i18n/oddsSentence';
import { t } from '../i18n/t';
import styles from './Attackers.module.css';

/** The player's squads on an insect's card, each with its chances and its attack (ADR-0072). */
export function Attackers(props: {
  readonly attackers: readonly Attacker[];
  readonly kind: PreyKind;
  readonly onAttack: (slot: number) => void;
}) {
  const { attackers, kind, onAttack } = props;
  return (
    <ul className={styles.list} aria-label={t('prey.attackers')}>
      {attackers.map(({ slot, ants, odds, hunting }) => {
        const number = formatInteger(slot);
        return (
          <li key={slot} className={styles.squad} data-slot={slot}>
            <span className={styles.about}>
              {t('prey.odds.squad', { slot: number, count: formatInteger(ants) })}
              <strong className={styles.odds} data-odds={odds}>
                {oddsSentence(kind, odds)}
              </strong>
            </span>
            {hunting ? (
              <span className={styles.hunting}>{t('prey.odds.hunting')}</span>
            ) : (
              <button
                type="button"
                className={styles.attack}
                title={t('prey.attackHint', { slot: number })}
                aria-label={`${t('squads.name', { slot: number })}: ${t('prey.attack')}`}
                data-testid={`prey-attack-${slot}`}
                onClick={() => onAttack(slot)}
              >
                {t('prey.attack')}
              </button>
            )}
          </li>
        );
      })}
    </ul>
  );
}
