import type {
  PointSource,
  UpgradeNode,
  UpgradesViewModel,
} from '@application/presenters/UpgradesPresenter';
import type { UpgradeId, UpgradeTree } from '@domain/projects/Upgrade';
import type { ReactNode } from 'react';
import { formatInteger } from '../../i18n/format';
import { t } from '../../i18n/t';
import styles from './UpgradesNow.module.css';

type PickUpgrade = (id: UpgradeId, tree: UpgradeTree) => void;

/**
 * Over the tree (M8-27): what can be begun this moment, or why nothing can, and beside it every
 * way to get upgrade points, with how far the open missions are.
 */
export function UpgradesNow(props: {
  model: UpgradesViewModel;
  onPick: PickUpgrade;
  /** The colony's next growth level: it takes points too. */
  children?: ReactNode;
}) {
  const { model, onPick } = props;
  return (
    <div className={styles.now}>
      <section className={styles.part} data-testid="upgrades-now">
        <h3 className={styles.heading}>{t('upgrades.now.title')}</h3>
        <Startable model={model} onPick={onPick} />
      </section>
      <section className={styles.part} data-testid="upgrades-earn">
        <h3 className={styles.heading}>{t('upgrades.earn.title')}</h3>
        <PointSources model={model} />
      </section>
      {props.children}
    </div>
  );
}

function Startable({ model, onPick }: { model: UpgradesViewModel; onPick: PickUpgrade }) {
  const all = model.columns.flatMap(({ tree, nodes }) => nodes.map((node) => ({ tree, node })));
  const ready = all.filter(({ node }) => node.startable);
  if (ready.length === 0) return <p className={styles.note}>{whyNone(all.map((a) => a.node))}</p>;
  return (
    <ul className={styles.chips}>
      {ready.map(({ tree, node }) => (
        <li key={node.id}>
          <button
            type="button"
            className={styles.pick}
            data-testid={`upgrades-now-${node.id}`}
            onClick={() => onPick(node.id, tree)}
          >
            {t(`upgrades.item.${node.id}.name`)}{' '}
            <span className={styles.price}>
              {t('upgrades.pointCost', { count: formatInteger(node.next.points) })}
            </span>
          </button>
        </li>
      ))}
    </ul>
  );
}

/** Why no upgrade can be begun: one is being made, the points are short, or the rest is. */
function whyNone(nodes: readonly UpgradeNode[]): string {
  const made = nodes.find(({ state }) => state === 'building');
  if (made) {
    return t('upgrades.now.making', {
      name: t(`upgrades.item.${made.id}.name`),
      percent: formatInteger(Math.floor(made.progress * 100)),
    });
  }
  const open = nodes.filter(({ state }) => state === 'open');
  if (open.length === 0 || open.some(({ affordable }) => affordable)) {
    return t('upgrades.now.nothing');
  }
  const least = Math.min(...open.map(({ next }) => next.points));
  return t('upgrades.now.noPoints', { count: formatInteger(least) });
}

function PointSources({ model }: { model: UpgradesViewModel }) {
  const { pointMissions, pointSources, observationsLeft } = model;
  return (
    <ul className={styles.sources}>
      {pointMissions.map(({ id, count, goal, reward }) => (
        <Source
          key={id}
          points={reward.give === 'points' ? reward.points : 0}
          text={t('upgrades.earn.mission', {
            name: t(`missions.name.${id}`),
            count: formatInteger(count),
            goal: formatInteger(goal),
          })}
        />
      ))}
      {pointMissions.length === 0 && <li>{t('upgrades.earn.noMission')}</li>}
      {pointSources.map(({ id, points }) => (
        <Source key={id} points={points} text={sourceText(id, observationsLeft)} />
      ))}
    </ul>
  );
}

function sourceText(id: PointSource['id'], left: number): string {
  if (id === 'observation') return t('upgrades.earn.observation', { left: formatInteger(left) });
  return t(`upgrades.earn.${id}`);
}

function Source({ points, text }: { points: number; text: string }) {
  return (
    <li>
      <strong className={styles.gain}>
        {t('upgrades.earn.gain', { points: formatInteger(points) })}
      </strong>{' '}
      {text}
    </li>
  );
}
