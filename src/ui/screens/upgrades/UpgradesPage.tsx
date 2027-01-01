import type {
  UpgradeColumn,
  UpgradeNode,
  UpgradesPresenter,
  UpgradesViewModel,
} from '@application/presenters/UpgradesPresenter';
import type { ViewModelSource } from '@application/presenters/ViewModelSource';
import type { UpgradeId, UpgradeTree } from '@domain/projects/Upgrade';
import { useState } from 'react';
import { useEscape } from '../../hooks/useEscape';
import { useViewModel } from '../../hooks/useViewModel';
import { formatDecimal, formatInteger } from '../../i18n/format';
import { t } from '../../i18n/t';
import { GrowthCard, type GrowthProps } from '../GrowthCard';
import { UpgradeDetails } from './UpgradeDetails';
import { UpgradesNow } from './UpgradesNow';
import styles from './UpgradesPage.module.css';
import { lookOf, stateText } from './upgradeTexts';

export interface UpgradesPageProps {
  readonly upgrades: ViewModelSource<UpgradesViewModel> & Pick<UpgradesPresenter, 'start'>;
}

/**
 * The upgrade tree (M2-08, ADR-0049; the tree M5-04, ADR-0094), a whole page under the top bar
 * (ADR-0105): the points and the surplus on top, a tab for the colony's and one for the ants'
 * tree (M5-04b, ADR-0128), the branches as columns, the picked upgrade's details in the dark column to the right, and the way back to the forest.
 */
export function UpgradesPage({
  upgrades,
  growth,
  onClose,
}: UpgradesPageProps & {
  growth?: GrowthProps['growth'] | undefined;
  onClose: () => void;
}) {
  const model = useViewModel(upgrades);
  const [picked, setPicked] = useState<UpgradeId | null>(null);
  const [chosen, setChosen] = useState<UpgradeTree | null>(null);
  useEscape(onClose);
  if (!model.ready) return null;
  // It opens on the tree something is being made in, and stays there when that is done.
  const making = model.columns.find(({ nodes }) => nodes.some(isBuilding));
  if (chosen === null && making) setChosen(making.tree);
  const tree = chosen ?? making?.tree ?? 'colony';
  const columns = model.columns.filter((column) => column.tree === tree);
  const nodes = columns.flatMap((column) => column.nodes);
  const building = making?.nodes.find(isBuilding);
  const shown = shownOf(nodes, picked);
  const starving =
    building?.next.by === 'surplus' && model.surplusSugarMg <= 0 && model.surplusProteinMg <= 0;
  return (
    <section className={styles.page} aria-label={t('upgrades.label')} data-testid="upgrades">
      <div className={styles.main}>
        <Header model={model} starving={starving} />
        <UpgradesNow
          model={model}
          onPick={(id, of) => {
            setChosen(of);
            setPicked(id);
          }}
        >
          {growth && <GrowthCard growth={growth} />}
        </UpgradesNow>
        <TreeTabs tree={tree} columns={model.columns} onChoose={setChosen} />
        <div
          className={styles.tree}
          style={{ '--columns': columns.length } as React.CSSProperties}
          id="upgrade-tree"
          role="tabpanel"
          aria-labelledby={`upgrade-tab-${tree}`}
        >
          {columns.map((column) => (
            <Column
              key={column.branch}
              column={column}
              model={model}
              picked={shown?.id ?? null}
              onPick={(id) => setPicked(id)}
            />
          ))}
        </div>
      </div>
      <div className={styles.side}>
        {shown && (
          <UpgradeDetails
            item={shown}
            model={model}
            onStart={() => upgrades.start(shown.id)}
            onClose={onClose}
          />
        )}
        <button
          type="button"
          className={styles.back}
          data-testid="upgrades-close"
          onClick={onClose}
        >
          {t('layout.pages.backToForest')}
        </button>
      </div>
    </section>
  );
}

/** The upgrade in the dark column: the picked one, else the one that matters most now. */
function shownOf(nodes: readonly UpgradeNode[], picked: UpgradeId | null): UpgradeNode | null {
  return (
    nodes.find((node) => node.id === picked) ??
    nodes.find(isBuilding) ??
    nodes.find((node) => node.startable) ??
    nodes.find((node) => node.state === 'open') ??
    null
  );
}

const isBuilding = (node: UpgradeNode) => node.state === 'building';

const TREES: readonly UpgradeTree[] = ['colony', 'ants'];

/** The two trees, each with how many of its upgrades can be begun now. */
function TreeTabs(props: {
  tree: UpgradeTree;
  columns: readonly UpgradeColumn[];
  onChoose: (tree: UpgradeTree) => void;
}) {
  const ready = (tree: UpgradeTree) =>
    props.columns
      .filter((column) => column.tree === tree)
      .reduce((sum, { nodes }) => sum + nodes.filter((node) => node.startable).length, 0);
  return (
    <div className={styles.tabs} role="tablist" aria-label={t('upgrades.trees')}>
      {TREES.map((tree) => (
        <button
          key={tree}
          type="button"
          role="tab"
          id={`upgrade-tab-${tree}`}
          className={styles.tab}
          aria-selected={tree === props.tree}
          aria-controls="upgrade-tree"
          onClick={() => props.onChoose(tree)}
          data-testid={`upgrade-tab-${tree}`}
        >
          {t(`upgrades.tree.${tree}`)}
          {ready(tree) > 0 && <span className={styles.ready}>{formatInteger(ready(tree))}</span>}
        </button>
      ))}
    </div>
  );
}

function Header({ model, starving }: { model: UpgradesViewModel; starving: boolean }) {
  return (
    <>
      <h2 className={styles.pageTitle}>{t('upgrades.title')}</h2>
      <p
        className={styles.surplus}
        title={t('upgrades.surplusHint')}
        data-testid="upgrades-surplus"
      >
        {t('upgrades.surplus', {
          sugar: formatDecimal(model.surplusSugarMg),
          protein: formatDecimal(model.surplusProteinMg),
        })}
        <span
          className={styles.points}
          title={t('upgrades.pointsHint')}
          data-testid="upgrades-points"
        >
          {t('upgrades.points', { points: formatInteger(model.points) })}
        </span>
      </p>
      {starving && (
        <p className={styles.note} role="status">
          {t('upgrades.starving')}
        </p>
      )}
      <p className={styles.hint}>{t('upgrades.intro')}</p>
    </>
  );
}

function Column(props: {
  column: UpgradeColumn;
  model: UpgradesViewModel;
  picked: UpgradeId | null;
  onPick: (id: UpgradeId) => void;
}) {
  const { column } = props;
  return (
    <section className={styles.column} data-testid={`upgrade-branch-${column.branch}`}>
      <h3 className={styles.heading}>{t(`upgrades.branch.${column.branch}`)}</h3>
      <ul className={styles.nodes}>
        {column.nodes.map((node) => (
          <Node
            key={node.id}
            node={node}
            state={stateText(node, props.model)}
            picked={node.id === props.picked}
            onPick={() => props.onPick(node.id)}
          />
        ))}
      </ul>
    </section>
  );
}

function Node({
  node,
  state,
  picked,
  onPick,
}: {
  node: UpgradeNode;
  state: string;
  picked: boolean;
  onPick: () => void;
}) {
  return (
    <li
      className={styles.node}
      style={{ '--depth': node.depth } as React.CSSProperties}
      data-depth={node.depth}
    >
      <button
        type="button"
        className={styles.card}
        data-state={lookOf(node)}
        data-picked={picked || undefined}
        aria-pressed={picked}
        onClick={onPick}
        data-testid={`upgrade-${node.id}`}
      >
        <span className={styles.name}>{t(`upgrades.item.${node.id}.name`)}</span>
        <span className={styles.meta}>
          <Levels node={node} />
          <span className={styles.stateWord}>{state}</span>
        </span>
        {node.state === 'building' && (
          <span className={styles.bar} aria-hidden="true">
            <span className={styles.fill} style={{ width: `${node.progress * 100}%` }} />
          </span>
        )}
      </button>
    </li>
  );
}

/** One dot per level: made, open to make, or waiting for later steps. */
export function Levels({ node }: { node: UpgradeNode }) {
  const dots: { level: number; kind: string }[] = [];
  for (let level = 1; level <= node.levels; level++) {
    let kind = 'later';
    if (level <= node.level) kind = 'made';
    else if (level <= node.openLevels) kind = 'open';
    dots.push({ level, kind });
  }
  return (
    <span
      className={styles.levels}
      role="img"
      aria-label={t('upgrades.level', {
        level: formatInteger(node.level),
        levels: formatInteger(node.levels),
      })}
      data-testid={`upgrade-${node.id}-level`}
      data-level={node.level}
    >
      {dots.map(({ level, kind }) => (
        <span key={level} className={styles.dot} data-kind={kind} />
      ))}
    </span>
  );
}
