import type { DebugViewModel as View } from '@application/presenters/DebugPresenter';
import { BROOD_BALANCE } from '@content/balance/brood';
import type { BroodStage } from '@domain/colony/Brood';
import { formatDecimal, formatInteger, formatPrecise } from '@ui/i18n/format';
import { t } from '@ui/i18n/t';
import { Choice, Group, Value } from './debugParts';

/** The young and the queen's laying (M2-01); eggs or pupae can be added to watch them hatch. */
export function BroodGroup(props: {
  brood: NonNullable<View['brood']>;
  onAdd: (stage: BroodStage) => void;
}) {
  const { brood } = props;
  return (
    <Group title={t('debug.brood')}>
      <Value
        label={t('debug.broodNow')}
        testId="debug-brood"
        raw={brood.eggs + brood.larvae + brood.pupae}
      >
        {t('debug.broodValue', {
          eggs: formatInteger(brood.eggs),
          larvae: formatInteger(brood.larvae),
          pupae: formatInteger(brood.pupae),
        })}
      </Value>
      <Value label={t('debug.broodAnts')} testId="debug-brood-ants" raw={brood.ants}>
        {t('debug.broodAntsValue', {
          used: formatInteger(brood.ants + brood.eggs + brood.larvae + brood.pupae),
          room: formatInteger(brood.room),
        })}
      </Value>
      <Value label={t('debug.laying')} testId="debug-laying" raw={brood.perDay}>
        {t('debug.layingValue', { perDay: formatDecimal(brood.perDay) })}
      </Value>
      <Value label={t('debug.layingFactors')} testId="debug-laying-factors">
        {layingFactors(brood)}
      </Value>
      <BroodCare brood={brood} />
      <AddBrood onAdd={props.onAdd} />
    </Group>
  );
}

/** How warm and fed the young are, who nurses them (M2-02), and where each stage lies. */
function BroodCare({ brood }: { brood: NonNullable<View['brood']> }) {
  return (
    <>
      <Value label={t('debug.broodGrowth')} testId="debug-brood-growth">
        {t('debug.broodGrowthValue', {
          warmth: formatPrecise(brood.warmth),
          fed: formatInteger(brood.fed * 100),
        })}
      </Value>
      <Value label={t('debug.nurses')} testId="debug-nurses" raw={brood.nurses}>
        {t('debug.nursesValue', {
          nurses: formatInteger(brood.nurses),
          wanted: formatInteger(brood.nursesWanted),
          care: formatInteger(brood.care * 100),
        })}
      </Value>
      <Value label={t('debug.broodChambers')} testId="debug-brood-chambers">
        {broodChambers(brood)}
      </Value>
    </>
  );
}

function AddBrood(props: { onAdd: (stage: BroodStage) => void }) {
  return (
    <Choice label={t('debug.addBrood')}>
      {(['egg', 'larva', 'pupa'] as const).map((stage) => (
        <button
          key={stage}
          type="button"
          data-testid={`debug-add-${stage}`}
          onClick={() => props.onAdd(stage)}
        >
          {t(`debug.addBroodStage.${stage}`, { count: formatInteger(BROOD_BALANCE.debugAdd) })}
        </button>
      ))}
    </Choice>
  );
}

function layingFactors(brood: NonNullable<View['brood']>): string {
  return brood.factors
    .map((f) =>
      t('debug.layingFactor', {
        name: t(`debug.layingFactorName.${f.key}`),
        value: f.key === 'size' ? formatDecimal(f.value) : formatPrecise(f.value),
      }),
    )
    .join(' · ');
}

function broodChambers(brood: NonNullable<View['brood']>): string {
  return brood.chambers
    .map((chamber) =>
      t('debug.broodChamber', {
        depth: formatInteger(chamber.depthMm),
        moisture: chamber.moisture === null ? '–' : formatPrecise(chamber.moisture),
        sites:
          chamber.sites.length > 0
            ? chamber.sites.map((stage) => t(`debug.broodSite.${stage}`)).join(', ')
            : t('debug.broodSiteNone'),
        young: formatInteger(chamber.young),
      }),
    )
    .join(' | ');
}
