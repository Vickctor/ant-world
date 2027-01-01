import type { DebugController } from '@application/controllers/DebugController';
import { t } from '@ui/i18n/t';
import { Choice, Group } from './debugParts';

/** The winged ants (M6), to try them without waiting for a spring: half grown, then grown. */
export function FlightGroup({ controller }: { controller: Pick<DebugController, 'raiseAlates'> }) {
  return (
    <Group title={t('flight.label')}>
      <Choice label={t('debug.alates')}>
        <button type="button" data-testid="debug-alates" onClick={() => controller.raiseAlates()}>
          {t('debug.alatesButton')}
        </button>
      </Choice>
    </Group>
  );
}
