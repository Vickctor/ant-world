import type { DirectivesViewModel } from '@application/presenters/DirectivesPresenter';
import type { UpgradeNode } from '@application/presenters/UpgradesPresenter';
import type { ViewModelSource } from '@application/presenters/ViewModelSource';
import type { UpgradeId } from '@domain/projects/Upgrade';
import { useState } from 'react';
import { useEscape } from '../../hooks/useEscape';
import { useViewModel } from '../../hooks/useViewModel';
import { t } from '../../i18n/t';
import { DigSection, type DigSectionProps } from '../DigSection';
import { UpgradeDetails } from '../upgrades/UpgradeDetails';
import { Levels, type UpgradesPageProps } from '../upgrades/UpgradesPage';
import upgradeStyles from '../upgrades/UpgradesPage.module.css';
import { stateText } from '../upgrades/upgradeTexts';
import { type WildsProps, WildsSection } from '../WildsSection';
import { WorksCards, type WorksProps } from '../WorksSection';
import styles from './BuildingsSheet.module.css';

/** The tree's upgrades that are something built (ADR-0102): the same upgrade as in the tree. */
const STRUCTURES: readonly UpgradeId[] = [
  'aphidBarn',
  'sunChamber',
  'deepChamber',
  'wasteChamber',
  'humidChamber',
  'roomierChambers',
  'treasury',
  'logPassage',
  'slopePassage',
  'hollowPassage',
];

/** What the colony builds in later steps (M8), shown locked till then. */
const COMING = ['secondEntrance'] as const;

export interface BuildingsSheetProps {
  /** Digging the marked chambers (M3-01, M3-02); omitted where nothing is dug. */
  readonly dig?: Omit<DigSectionProps, 'idle'>;
  /** The split, for whether anyone digs. */
  readonly directives?: ViewModelSource<DirectivesViewModel>;
  /** The upgrades the built things are (M5-04). */
  readonly upgrades?: UpgradesPageProps['upgrades'];
  /** The forest's special areas (M7-07). */
  readonly wilds?: WildsProps['wilds'];
  /** The rampart and the depots (M8-03). */
  readonly works?: WorksProps & { readonly onArm: () => void };
}

/**
 * Everything the colony builds, on one card at the left (M5-02h, ADR-0102; ADR-0105): the
 * chambers to mark and the soil carried out, the upgrades that are built things (the barn, the
 * special chambers), each the same upgrade as in the tree and begun from here too, and the M8
 * works still locked.
 */
export function BuildingsSheet({
  dig,
  directives,
  upgrades,
  wilds,
  works,
  onClose,
}: BuildingsSheetProps & { readonly onClose: () => void }) {
  useEscape(onClose);
  return (
    <section className={styles.sheet} aria-label={t('buildings.label')}>
      <header className={styles.top}>
        <h2 className={styles.title}>{t('buildings.title')}</h2>
        <button
          type="button"
          className={styles.close}
          data-testid="buildings-close"
          onClick={onClose}
        >
          {t('layout.pages.close')}
        </button>
      </header>
      <div className={styles.panel} data-testid="buildings-sheet">
        <p className={styles.hint}>{t('buildings.intro')}</p>
        {dig && <Chambers dig={dig} directives={directives} />}
        {upgrades && <Structures upgrades={upgrades} />}
        {wilds && <WildsSection wilds={wilds} />}
        <Earthworks works={works} onClose={onClose} />
        <Coming />
      </div>
    </section>
  );
}

function Chambers({
  dig,
  directives,
}: {
  dig: Omit<DigSectionProps, 'idle'>;
  directives?: ViewModelSource<DirectivesViewModel>;
}) {
  return directives ? (
    <ChambersWithSplit dig={dig} directives={directives} />
  ) : (
    <DigSection {...dig} idle={false} />
  );
}

function ChambersWithSplit({
  dig,
  directives,
}: {
  dig: Omit<DigSectionProps, 'idle'>;
  directives: ViewModelSource<DirectivesViewModel>;
}) {
  const model = useViewModel(directives);
  return <DigSection {...dig} idle={model.shares?.dig === 0} />;
}

/** The built upgrades: a card each, a click opens its details with its start. */
function Structures({ upgrades }: { upgrades: NonNullable<BuildingsSheetProps['upgrades']> }) {
  const model = useViewModel(upgrades);
  const [picked, setPicked] = useState<UpgradeId | null>(null);
  if (!model.ready) return null;
  const nodes = model.columns.flatMap((column) => column.nodes);
  const shown = STRUCTURES.map((id) => nodes.find((node) => node.id === id)).filter(
    (node): node is UpgradeNode => node !== undefined,
  );
  return (
    <section data-testid="buildings-structures">
      <h2 className={styles.heading}>{t('buildings.structures')}</h2>
      <p className={styles.hint}>{t('buildings.structuresHint')}</p>
      <ul className={styles.cards}>
        {shown.map((node) => (
          <li key={node.id}>
            <button
              type="button"
              className={`${upgradeStyles.card} ${styles.card}`}
              data-state={node.state}
              data-picked={node.id === picked || undefined}
              aria-pressed={node.id === picked}
              title={stateText(node)}
              data-testid={`building-${node.id}`}
              onClick={() => setPicked(node.id === picked ? null : node.id)}
            >
              <span className={upgradeStyles.name}>{t(`upgrades.item.${node.id}.name`)}</span>
              <Levels node={node} />
              <span className={styles.state}>{stateText(node)}</span>
            </button>
            {node.id === picked && (
              <div className={styles.details}>
                <UpgradeDetails
                  item={node}
                  model={model}
                  onStart={() => upgrades.start(node.id)}
                  onClose={() => setPicked(null)}
                />
              </div>
            )}
          </li>
        ))}
      </ul>
    </section>
  );
}

/** What the diggers build of the mound's soil in the garden (M8). */
function Earthworks({
  works,
  onClose,
}: Pick<BuildingsSheetProps, 'works'> & { onClose: () => void }) {
  return (
    <section data-testid="buildings-earthworks">
      <h2 className={styles.heading}>{t('buildings.earthworks')}</h2>
      <p className={styles.hint}>{t('buildings.earthworksHint')}</p>
      <ul className={styles.cards}>
        <li className={styles.work} data-testid="building-coveredTrail">
          <span className={upgradeStyles.name}>{t('buildings.coveredTrail.name')}</span>
          <span className={styles.state}>{t('buildings.coveredTrail.about')}</span>
        </li>
        {works && (
          <WorksCards
            {...works}
            onArm={() => {
              works.onArm();
              onClose();
            }}
          />
        )}
      </ul>
    </section>
  );
}

/** The works of a later milestone (M8): named, locked. */
function Coming() {
  return (
    <section data-testid="buildings-coming">
      <h2 className={styles.heading}>{t('buildings.coming')}</h2>
      <ul className={styles.cards}>
        {COMING.map((id) => (
          <li key={id} className={styles.locked} data-testid={`building-${id}`}>
            <span className={upgradeStyles.name}>{t(`buildings.later.${id}.name`)}</span>
            <span className={styles.state}>{t(`buildings.later.${id}.about`)}</span>
          </li>
        ))}
      </ul>
    </section>
  );
}
