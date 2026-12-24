import type { ChainGoal, ChainInfo } from '@application/queries/chainAnswers';
import { formatInteger } from '../../i18n/format';
import { t } from '../../i18n/t';
import styles from './MissionsTab.module.css';

/** The great missions (M10-07, ADR-0137): the colony's way, its next goals and their rewards. */
export function ChainGoals({ chain }: { readonly chain: ChainInfo }) {
  if (chain.total === 0) return null;
  const numbers = { count: formatInteger(chain.done), goal: formatInteger(chain.total) };
  return (
    <>
      <h2 className={styles.title}>{t('chain.title')}</h2>
      <p className={styles.hint}>
        {chain.open.length === 0 ? t('chain.all') : t('chain.done', numbers)}
      </p>
      <ul className={styles.list}>
        {chain.open.map((goal) => (
          <Goal key={goal.id} goal={goal} />
        ))}
      </ul>
    </>
  );
}

function Goal({ goal }: { readonly goal: ChainGoal }) {
  const numbers = { count: formatInteger(goal.count), goal: formatInteger(goal.goal) };
  return (
    <li className={styles.place} data-testid={`chain-${goal.id}`}>
      <p className={styles.name}>{t(`chain.name.${goal.id}`)}</p>
      <p className={styles.how}>{t(`chain.how.${goal.id}`)}</p>
      {goal.goal > 1 && <p className={styles.how}>{t('missions.progress.count', numbers)}</p>}
      <p className={styles.reward}>{rewardText(goal)}</p>
    </li>
  );
}

function rewardText({ reward }: ChainGoal): string {
  if ('unlock' in reward) {
    return t('chain.reward.unlock', { upgrade: t(`upgrades.item.${reward.unlock}.name`) });
  }
  const parts = [];
  if (reward.sugar) parts.push(t('chain.reward.sugar', { mg: formatInteger(reward.sugar) }));
  if (reward.protein) parts.push(t('chain.reward.protein', { mg: formatInteger(reward.protein) }));
  return t('chain.reward.food', { food: parts.join(', ') });
}
