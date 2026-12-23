import type { LossesDebugViewModel } from '@application/presenters/LossesDebugPresenter';
import type { ViewModelSource } from '@application/presenters/ViewModelSource';
import type { LackInfo } from '@application/SimulationPort';
import { MORTALITY_BALANCE } from '@content/balance/mortality';
import { useViewModel } from '@ui/hooks/useViewModel';
import { formatInteger, formatPrecise } from '@ui/i18n/format';
import { t } from '@ui/i18n/t';
import { Choice, Group, Value } from './debugParts';

export interface LossesGroupProps {
  readonly view: ViewModelSource<LossesDebugViewModel>;
  readonly onEmptyStores: () => void;
  readonly onLoseQueen: () => void;
  /** Wears ant `antId` by `days` of work outside. */
  readonly onAge: (antId: number, days: number) => void;
}

/**
 * Hunger, thirst and the dead (M2-03): the colony's mode, how long it has gone without food
 * and water against its patience, how slow the ants walk, how strong the queen is, and the
 * bodies. The stores can be emptied and the picked ant aged, to watch what follows.
 */
export function LossesGroup({ view, onEmptyStores, onLoseQueen, onAge }: LossesGroupProps) {
  const { difficulty, losses, selected } = useViewModel(view);
  if (!losses) return null;
  const queen = losses.queenCondition;
  return (
    <Group title={t('debug.losses')}>
      <Value label={t('debug.lossesMode')} testId="debug-difficulty">
        {t(`difficulty.name.${difficulty}`)}
      </Value>
      <Clock label={t('debug.lossesHunger')} testId="debug-hunger" lack={losses.hunger} />
      <Clock label={t('debug.lossesThirst')} testId="debug-thirst" lack={losses.thirst} />
      <Value label={t('debug.lossesPace')} testId="debug-pace" raw={losses.pace}>
        {t('units.percent', { value: formatInteger(losses.pace * 100) })}
      </Value>
      <Value label={t('debug.lossesQueen')} testId="debug-queen-condition" raw={queen ?? -1}>
        {queen === null
          ? t('debug.lossesNoQueen')
          : t('units.percent', { value: formatInteger(queen * 100) })}
      </Value>
      <Value label={t('debug.lossesBodies')} testId="debug-bodies" raw={losses.bodies}>
        {t('debug.lossesBodiesValue', {
          bodies: formatInteger(losses.bodies),
          nest: formatInteger(losses.bodiesInNest),
          remembered: formatInteger(losses.remembered),
        })}
      </Value>
      <Choice label={t('debug.loseQueen')}>
        <button type="button" data-testid="debug-lose-queen" onClick={onLoseQueen}>
          {t('debug.loseQueenButton')}
        </button>
      </Choice>
      <Choice label={t('debug.emptyStores')}>
        <button type="button" data-testid="debug-empty-stores" onClick={onEmptyStores}>
          {t('debug.emptyStoresButton')}
        </button>
      </Choice>
      <Choice label={selected === null ? t('debug.ageSelectedNone') : t('debug.ageSelected')}>
        {MORTALITY_BALANCE.debug.ageDays.map((days) => (
          <button
            key={days}
            type="button"
            disabled={selected === null}
            data-testid={`debug-age-${days}`}
            onClick={() => selected !== null && onAge(selected, days)}
          >
            {t('debug.ageButton', { days: formatInteger(days) })}
          </button>
        ))}
      </Choice>
    </Group>
  );
}

/** How long without, against the patience, in biological days. */
function Clock(props: { label: string; testId: string; lack: LackInfo }) {
  const { days, graceDays } = props.lack;
  return (
    <Value label={props.label} testId={props.testId} raw={days}>
      {t('debug.lossesClock', { days: formatPrecise(days), grace: formatPrecise(graceDays) })}
    </Value>
  );
}
