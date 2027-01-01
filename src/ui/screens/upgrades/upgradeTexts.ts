import type { UpgradeNode, UpgradesViewModel } from '@application/presenters/UpgradesPresenter';
import type { UpgradeInfo } from '@application/queries/upgradeAnswers';
import { formatDecimal, formatInteger } from '../../i18n/format';
import { t } from '../../i18n/t';

/**
 * What the card says of where `item` stands: that it can be begun only when it really can, and
 * else the first thing it is short of (M8-27). One under a parent not made yet is just locked:
 * the tree's line leads to the parent.
 */
export function stateText(item: UpgradeNode, model: UpgradesViewModel): string {
  if (item.state === 'building') {
    return t('upgrades.state.building', {
      percent: formatInteger(Math.floor(item.progress * 100)),
    });
  }
  if (item.state === 'done' || item.startable) return t(`upgrades.state.${item.state}`);
  if (item.state === 'locked' && !item.parentDone) return t('upgrades.state.locked');
  if (item.state === 'locked' && item.gate.kind === 'passage') return t('upgrades.state.passage');
  const [first] = missingTexts(item, model);
  if (first === undefined) return t(`upgrades.state.${item.state}`);
  return first.charAt(0).toLocaleUpperCase('hu') + first.slice(1);
}

/** The next level's price: points, material (or the soil it is made of) and work. */
export function priceText(item: UpgradeInfo): string {
  const { next } = item;
  const points = t('upgrades.pointCost', { count: formatInteger(next.points) });
  if (next.by !== 'surplus') return `${points} · ${t(`upgrades.soil.${next.by}`)}`;
  const parts = [points];
  // Only what it takes: most need sugar or protein, not both.
  if (next.sugarMg > 0) parts.push(t('upgrades.sugarCost', { mg: formatDecimal(next.sugarMg) }));
  if (next.proteinMg > 0) {
    parts.push(t('upgrades.proteinCost', { mg: formatDecimal(next.proteinMg) }));
  }
  for (const { kind, mg } of next.rare) {
    const material = t(`squads.food.${kind}`);
    parts.push(t('upgrades.rareCost', { mg: formatDecimal(mg), material }));
  }
  parts.push(t('upgrades.work', { days: formatDecimal(next.workerDays) }));
  return parts.join(' · ');
}

/** How a card looks: as its state, but `short` while an open one misses points or materials. */
export function lookOf(item: UpgradeNode): UpgradeNode['state'] | 'short' {
  return item.state === 'open' && !item.startable ? 'short' : item.state;
}

/** What `item` still misses before its next level can begin; empty when nothing. */
export function missingTexts(item: UpgradeNode, model: UpgradesViewModel): string[] {
  const out: string[] = [];
  if (item.level === 0) {
    if (!item.parentDone && item.parent !== null) {
      out.push(t('upgrades.missing.parent', { name: t(`upgrades.item.${item.parent}.name`) }));
    }
    if (!item.gateOpen) out.push(gateText(item, model));
  }
  if (!item.affordable && item.state !== 'done') {
    const missing = item.next.points - model.points;
    out.push(t('upgrades.missing.points', { missing: formatInteger(missing) }));
  }
  if (item.state !== 'done') out.push(...missingRare(item, model));
  return out;
}

/** The rare materials still to be brought to the treasury for the next level (M5-05b). */
function missingRare(item: UpgradeNode, model: UpgradesViewModel): string[] {
  if (item.state === 'building') return [];
  const out: string[] = [];
  for (const { kind, mg } of item.next.rare) {
    const missing = mg - (model.materials[kind] ?? 0);
    if (missing <= 0) continue;
    const material = t(`squads.food.${kind}`);
    // Rounded up, so a sliver short never reads as "0 more".
    out.push(
      t('upgrades.missing.rare', {
        missing: formatDecimal(Math.ceil(missing * 10) / 10),
        material,
      }),
    );
  }
  return out;
}

function gateText(item: UpgradeInfo, model: UpgradesViewModel): string {
  const gate = item.gate;
  switch (gate.kind) {
    case 'stamp':
      return t('upgrades.missing.stamp', { stamp: t(`stamps.name.${gate.stamp}`) });
    case 'rainSealed':
      return t('upgrades.missing.rainSealed');
    case 'workers':
      return t('upgrades.missing.workers', {
        count: formatInteger(gate.count),
        missing: formatInteger(Math.max(0, gate.count - model.workers)),
      });
    case 'passage':
      return t('upgrades.missing.passage');
    case 'season':
      return t('upgrades.missing.season', { season: t(`upgrades.season.${gate.season}`) });
  }
}
