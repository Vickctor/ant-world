import type { DebugViewModel as View } from '@application/presenters/DebugPresenter';
import {
  formatClockTime,
  formatDecimal,
  formatDuration,
  formatHash,
  formatInteger,
  formatMs,
} from '@ui/i18n/format';
import { t } from '@ui/i18n/t';
import { Group, Value } from './debugParts';

/** The clocks: the steps, the moving, biological and garden time, and the garden's food. */
export function ClocksGroup({ vm }: { vm: View }) {
  return (
    <Group title={t('debug.clocks')}>
      <Value label={t('debug.tick')} testId="debug-tick" raw={vm.tick}>
        {formatInteger(vm.tick)}
      </Value>
      <Value label={t('debug.simTime')} testId="debug-sim-ms" raw={vm.simMs}>
        {formatDuration(vm.simMs)}
      </Value>
      <Value label={t('debug.bioTime')} testId="debug-bio-ms" raw={vm.bioMs}>
        {formatDuration(vm.bioMs)} (×{formatInteger(vm.bioScale)})
      </Value>
      <Value label={t('debug.worldTime')} testId="debug-world-ms" raw={vm.worldMs}>
        {vm.worldAheadMs > 0
          ? t('debug.worldAhead', {
              time: formatClockTime(vm.worldMs),
              ahead: formatDuration(vm.worldAheadMs),
            })
          : formatClockTime(vm.worldMs)}
      </Value>
      {vm.food && (
        <Value label={t('debug.food')} testId="debug-food" raw={vm.food.count}>
          {t('debug.foodCount', {
            count: formatInteger(vm.food.count),
            spoiled: formatInteger(vm.food.spoiled),
          })}
        </Value>
      )}
    </Group>
  );
}

/** The frames and what the simulation costs in them. */
export function PerformanceGroup({ vm }: { vm: View }) {
  return (
    <Group title={t('debug.performance')}>
      <Value label={t('debug.fps')}>{formatDecimal(vm.fps)}</Value>
      <Value label={t('debug.frame')}>{formatMs(vm.frameMs)}</Value>
      <Value label={t('debug.simCost')} testId="debug-sim-work">
        {formatMs(vm.simCostMs)}
      </Value>
      <Value label={t('debug.simCostMax')}>{formatMs(vm.simCostMaxMs)}</Value>
      <Value label={t('debug.steps')}>{formatDecimal(vm.stepsPerFrame)}</Value>
    </Group>
  );
}

/** The seed, the state's hash, the gaps and clock jumps, and the last refused command. */
export function StateGroup({ vm }: { vm: View }) {
  return (
    <Group title={t('debug.state')}>
      <Value label={t('debug.seed')}>{vm.seed}</Value>
      <Value label={t('debug.hash')} testId="debug-hash">
        {formatHash(vm.stateHash)}
      </Value>
      <Value label={t('debug.gaps')} testId="debug-gaps" raw={vm.gapCount}>
        {vm.gapCount > 0
          ? `${formatInteger(vm.gapCount)} · ${formatDuration(vm.lastGapMs)}`
          : t('debug.none')}
      </Value>
      <Value label={t('debug.clockBack')} testId="debug-clock-back" raw={vm.clockBackCount}>
        {vm.clockBackCount > 0
          ? `${formatInteger(vm.clockBackCount)} · ${formatDuration(vm.lastClockBackMs)}`
          : t('debug.none')}
      </Value>
      <Value label={t('debug.clockAhead')} testId="debug-clock-ahead" raw={vm.clockOffsetMs}>
        {vm.clockOffsetMs > 0 ? formatDuration(vm.clockOffsetMs) : t('debug.none')}
      </Value>
      <Value label={t('debug.lastRejection')}>
        {vm.lastRejection ? t(`rejection.${vm.lastRejection}`) : t('debug.none')}
      </Value>
    </Group>
  );
}
