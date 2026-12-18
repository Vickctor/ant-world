import type { UpgradeNode, UpgradesViewModel } from '@application/presenters/UpgradesPresenter';
import { useState } from 'react';
import { formatInteger } from '../../i18n/format';
import { t } from '../../i18n/t';
import styles from './UpgradesSheet.module.css';
import { missingTexts, priceText, stateText } from './upgradeTexts';

export interface UpgradeDetailsProps {
  readonly item: UpgradeNode;
  readonly model: UpgradesViewModel;
  readonly onStart: () => void;
  readonly onClose: () => void;
}

/**
 * One upgrade of the tree in full (M5-04, ADR-0094), beside the columns: what it does, its
 * level, the next level's price, what it still misses, and beginning the next level.
 */
export function UpgradeDetails({ item, model, onStart, onClose }: UpgradeDetailsProps) {
  const [more, setMore] = useState(false);
  const id = item.id;
  const missing = missingTexts(item, model);
  const nextLevel = item.level + 1;
  const canStart = item.state === 'open' && missing.length === 0;
  return (
    <aside className={styles.details} data-state={item.state} data-testid="upgrade-details">
      <div className={styles.top}>
        <h3 className={styles.title}>{t(`upgrades.item.${id}.name`)}</h3>
        <button type="button" className={styles.link} onClick={onClose}>
          {t('upgrades.close')}
        </button>
      </div>
      <p className={styles.state} data-testid={`upgrade-${id}-state`}>
        {t('upgrades.level', {
          level: formatInteger(item.level),
          levels: formatInteger(item.levels),
        })}
        {' · '}
        {stateText(item)}
      </p>
      <p className={styles.short}>{t(`upgrades.item.${id}.short`)}</p>
      {more && (
        <>
          <p className={styles.more}>{t(`upgrades.item.${id}.more`)}</p>
          <p className={styles.source}>
            {t('upgrades.source', { source: t(`upgrades.item.${id}.source`) })}
          </p>
        </>
      )}
      <button type="button" className={styles.link} onClick={() => setMore(!more)}>
        {more ? t('upgrades.less') : t('upgrades.more')}
      </button>
      {item.state !== 'done' && item.state !== 'building' && (
        <p className={styles.cost}>
          <strong>{t('upgrades.nextLevel', { level: formatInteger(nextLevel) })}:</strong>{' '}
          {priceText(item)}
        </p>
      )}
      {item.state === 'done' && item.openLevels < item.levels && (
        <p className={styles.note}>
          {t('upgrades.rareLater', { level: formatInteger(item.openLevels + 1) })}
        </p>
      )}
      <Missing texts={missing} />
      {canStart && (
        <button
          type="button"
          className={styles.start}
          onClick={onStart}
          data-testid={`upgrade-${id}-start`}
        >
          {item.level === 0
            ? t('upgrades.start')
            : t('upgrades.startLevel', { level: formatInteger(nextLevel) })}
        </button>
      )}
    </aside>
  );
}

function Missing({ texts }: { texts: readonly string[] }) {
  if (texts.length === 0) return null;
  return (
    <div className={styles.missing} data-testid="upgrade-missing">
      <p className={styles.missingTitle}>{t('upgrades.missing.title')}</p>
      <ul>
        {texts.map((text) => (
          <li key={text}>{text}</li>
        ))}
      </ul>
    </div>
  );
}
