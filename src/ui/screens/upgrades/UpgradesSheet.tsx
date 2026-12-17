import type {
  UpgradeAreaRow,
  UpgradesPresenter,
  UpgradesViewModel,
} from '@application/presenters/UpgradesPresenter';
import type { ViewModelSource } from '@application/presenters/ViewModelSource';
import type { UpgradeInfo } from '@application/queries/upgradeAnswers';
import { useState } from 'react';
import { BottomSheet } from '../../components/BottomSheet';
import { useViewModel } from '../../hooks/useViewModel';
import { formatDecimal, formatInteger } from '../../i18n/format';
import { t } from '../../i18n/t';
import styles from './UpgradesSheet.module.css';

export interface UpgradesSheetProps {
  readonly upgrades: ViewModelSource<UpgradesViewModel> &
    Pick<UpgradesPresenter, 'start' | 'spend'>;
}

/**
 * The upgrades (M2-08, ADR-0049): a sheet that opens from the bottom, beside the work split
 * and the field journal. The surplus on top, then the four areas with their upgrades.
 */
export function UpgradesSheet({ upgrades }: UpgradesSheetProps) {
  const model = useViewModel(upgrades);
  const [open, setOpen] = useState(false);
  if (!model.ready) return null;
  const building = model.areas.flatMap((row) => row.items).find((i) => i.state === 'building');
  const starving =
    building?.by === 'surplus' && model.surplusSugarMg <= 0 && model.surplusProteinMg <= 0;
  return (
    <BottomSheet
      title={t('upgrades.title')}
      open={open}
      onToggle={() => setOpen(!open)}
      hint={t('upgrades.openHint')}
      marked={model.building !== null}
      width="narrow"
      label={t('upgrades.label')}
      tabTestId="upgrades-sheet"
    >
      <div className={styles.panel} data-testid="upgrades">
        <p
          className={styles.surplus}
          title={t('upgrades.surplusHint')}
          data-testid="upgrades-surplus"
        >
          {t('upgrades.surplus', {
            sugar: formatDecimal(model.surplusSugarMg),
            protein: formatDecimal(model.surplusProteinMg),
          })}
        </p>
        {model.points > 0 && (
          <Points
            points={model.points}
            canSpend={model.canSpend}
            onSpend={() => upgrades.spend()}
          />
        )}
        {starving && (
          <p className={styles.note} role="status">
            {t('upgrades.starving')}
          </p>
        )}
        <p className={styles.hint}>{t('upgrades.intro')}</p>
        {model.areas.map((row) => (
          <Area key={row.area} row={row} onStart={(id) => upgrades.start(id)} />
        ))}
      </div>
    </BottomSheet>
  );
}

/** The missions' points (MS-22a), and putting one into the upgrade under way. */
function Points(props: { points: number; canSpend: boolean; onSpend: () => void }) {
  return (
    <div className={styles.actions}>
      <span title={t('upgrades.pointsHint')} data-testid="upgrades-points">
        {t('upgrades.points', { points: formatInteger(props.points) })}
      </span>
      <button
        type="button"
        className={styles.start}
        disabled={!props.canSpend}
        title={t('upgrades.pointsHint')}
        onClick={props.onSpend}
        data-testid="upgrades-spend"
      >
        {t('upgrades.spend')}
      </button>
    </div>
  );
}

function Area({ row, onStart }: { row: UpgradeAreaRow; onStart: (id: UpgradeInfo['id']) => void }) {
  const area = row.area;
  return (
    <section className={styles.area}>
      <h3 className={styles.heading}>{t(`upgrades.area.${area}`)}</h3>
      <ul className={styles.items}>
        {row.items.map((item) => (
          <Upgrade key={item.id} item={item} onStart={() => onStart(item.id)} />
        ))}
      </ul>
    </section>
  );
}

function Upgrade({ item, onStart }: { item: UpgradeInfo; onStart: () => void }) {
  const [more, setMore] = useState(false);
  const id = item.id;
  return (
    <li className={styles.item} data-state={item.state} data-testid={`upgrade-${id}`}>
      <div className={styles.top}>
        <span className={styles.name}>{t(`upgrades.item.${id}.name`)}</span>
        <span className={styles.state} data-testid={`upgrade-${id}-state`}>
          {stateText(item)}
        </span>
      </div>
      {item.state === 'building' && (
        <div className={styles.bar} aria-hidden="true">
          <div className={styles.fill} style={{ width: `${item.progress * 100}%` }} />
        </div>
      )}
      <p className={styles.short}>{t(`upgrades.item.${id}.short`)}</p>
      {more && (
        <>
          <p className={styles.more}>{t(`upgrades.item.${id}.more`)}</p>
          <p className={styles.source}>
            {t('upgrades.source', { source: t(`upgrades.item.${id}.source`) })}
          </p>
        </>
      )}
      <div className={styles.actions}>
        {item.state !== 'done' && (
          <span className={styles.cost}>
            {item.by === 'surplus'
              ? t('upgrades.cost', {
                  sugar: formatDecimal(item.sugarMg),
                  protein: formatDecimal(item.proteinMg),
                })
              : t(`upgrades.soil.${item.by}`)}
          </span>
        )}
        <button type="button" className={styles.link} onClick={() => setMore(!more)}>
          {more ? t('upgrades.less') : t('upgrades.more')}
        </button>
        {item.state === 'open' && (
          <button
            type="button"
            className={styles.start}
            onClick={onStart}
            data-testid={`upgrade-${id}-start`}
          >
            {t('upgrades.start')}
          </button>
        )}
      </div>
    </li>
  );
}

function stateText(item: UpgradeInfo): string {
  switch (item.state) {
    case 'locked':
      return item.gate === 'rainSealed'
        ? t('upgrades.state.lockedRainSealed')
        : t('upgrades.state.locked', { stamp: t(`stamps.name.${item.gate}`) });
    case 'building':
      return t('upgrades.state.building', {
        percent: formatInteger(Math.floor(item.progress * 100)),
      });
    default:
      return t(`upgrades.state.${item.state}`);
  }
}
