import type {
  UpgradeColumn,
  UpgradeNode,
  UpgradesPresenter,
  UpgradesViewModel,
} from '@application/presenters/UpgradesPresenter';
import type { ViewModelSource } from '@application/presenters/ViewModelSource';
import type { UpgradeId } from '@domain/projects/Upgrade';
import { useState } from 'react';
import { BottomSheet } from '../../components/BottomSheet';
import { useViewModel } from '../../hooks/useViewModel';
import { formatDecimal, formatInteger } from '../../i18n/format';
import { t } from '../../i18n/t';
import { UpgradeDetails } from './UpgradeDetails';
import styles from './UpgradesSheet.module.css';
import { stateText } from './upgradeTexts';

export interface UpgradesSheetProps {
  readonly upgrades: ViewModelSource<UpgradesViewModel> & Pick<UpgradesPresenter, 'start'>;
}

/**
 * The upgrade tree (M2-08, ADR-0049; the tree M5-04, ADR-0094): a sheet that opens from the
 * bottom, beside the work split and the field journal. The surplus and the points on top, then
 * the five branches as columns, each growing downwards; a click opens an upgrade's details to
 * the right.
 */
export function UpgradesSheet({ upgrades }: UpgradesSheetProps) {
  const model = useViewModel(upgrades);
  const [open, setOpen] = useState(false);
  const [picked, setPicked] = useState<UpgradeId | null>(null);
  if (!model.ready) return null;
  const nodes = model.columns.flatMap((column) => column.nodes);
  const building = nodes.find((node) => node.state === 'building');
  const shown = nodes.find((node) => node.id === picked) ?? null;
  const starving =
    building?.next.by === 'surplus' && model.surplusSugarMg <= 0 && model.surplusProteinMg <= 0;
  return (
    <BottomSheet
      title={t('upgrades.title')}
      open={open}
      onToggle={() => setOpen(!open)}
      hint={t('upgrades.openHint')}
      marked={model.building !== null}
      width="tree"
      label={t('upgrades.label')}
      tabTestId="upgrades-sheet"
    >
      <div className={styles.panel} data-testid="upgrades">
        <Header model={model} starving={starving} />
        <div className={styles.body}>
          <div className={styles.tree}>
            {model.columns.map((column) => (
              <Column
                key={column.branch}
                column={column}
                picked={picked}
                onPick={(id) => setPicked(id === picked ? null : id)}
              />
            ))}
          </div>
          {shown && (
            <UpgradeDetails
              item={shown}
              model={model}
              onStart={() => upgrades.start(shown.id)}
              onClose={() => setPicked(null)}
            />
          )}
        </div>
      </div>
    </BottomSheet>
  );
}

function Header({ model, starving }: { model: UpgradesViewModel; starving: boolean }) {
  return (
    <>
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
  picked,
  onPick,
}: {
  node: UpgradeNode;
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
        data-state={node.state}
        data-picked={picked || undefined}
        aria-pressed={picked}
        title={stateText(node)}
        onClick={onPick}
        data-testid={`upgrade-${node.id}`}
      >
        <span className={styles.name}>{t(`upgrades.item.${node.id}.name`)}</span>
        <Levels node={node} />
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
