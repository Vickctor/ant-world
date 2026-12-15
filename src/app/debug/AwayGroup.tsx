import type { AwayDebugController } from '@application/controllers/AwayDebugController';
import {
  AWAY_DEBUG_EVENTS,
  type AwayDebugViewModel,
} from '@application/presenters/AwayDebugPresenter';
import type { ViewModelSource } from '@application/presenters/ViewModelSource';
import { AWAY_BALANCE } from '@content/balance/away';
import { useViewModel } from '@ui/hooks/useViewModel';
import { formatDuration, formatInteger, formatMs, formatRoughDuration } from '@ui/i18n/format';
import { t } from '@ui/i18n/t';
import { Choice, Group, Value } from './debugParts';

/** The absences (M2-05): jump forward in time, and what the last catch-up did. */
export function AwayGroup(props: {
  view: ViewModelSource<AwayDebugViewModel>;
  controller: AwayDebugController;
}) {
  const vm = useViewModel(props.view);
  const { last } = vm;
  return (
    <Group title={t('debug.away.title')}>
      <Choice label={t('debug.away.jump')}>
        {AWAY_BALANCE.debugJumpMinutes.map((minutes) => (
          <button
            key={minutes}
            type="button"
            data-testid={`debug-away-jump-${minutes}`}
            onClick={() => props.controller.jump(minutes)}
          >
            {formatRoughDuration(minutes)}
          </button>
        ))}
      </Choice>
      <Value label={t('debug.away.gaps')} testId="debug-away-gaps" raw={vm.gaps}>
        {formatInteger(vm.gaps)}
      </Value>
      <Value label={t('debug.away.discarded')}>
        {formatDuration(vm.discardedMs)} / {formatMs(vm.droppedMs)}
      </Value>
      {last && (
        <>
          <Value label={t('debug.away.last')} testId="debug-away-span" raw={last.spanMs}>
            {t(`debug.away.mode.${last.mode}`, { span: formatDuration(last.spanMs) })}
          </Value>
          <Value label={t('debug.away.rested')} testId="debug-away-rested" raw={last.restedMs}>
            {formatDuration(last.restedMs)}
          </Value>
          <Value label={t('debug.away.steps')} testId="debug-away-steps" raw={last.steps}>
            {t('debug.away.stepsOf', {
              steps: formatInteger(last.steps),
              step: formatDuration(last.stepMs),
            })}
          </Value>
          <Value label={t('debug.away.cost')} testId="debug-away-cost" raw={last.workMs}>
            {t('debug.away.costIn', { ms: formatMs(last.workMs), slices: last.slices })}
          </Value>
          {AWAY_DEBUG_EVENTS.map((type) => (
            <Value key={type} label={t(`debug.away.event.${type}`)}>
              {formatInteger(vm.events[type])}
            </Value>
          ))}
        </>
      )}
    </Group>
  );
}
