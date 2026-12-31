import type { BeastsInfo } from '@application/beastInfo';
import type { DebugController } from '@application/controllers/DebugController';
import { AMBUSH_KINDS } from '@domain/ambush/Ambush';
import { t } from '@ui/i18n/t';
import { Choice, Group, Value } from './debugParts';

/** How near the camera goes: the aphids sit high on their stalk. */
const LOOK_MM = { ambush: 110, ladybird: 460 } as const;

/** What the debug panel needs of the forest's beasts (MV-04). */
export interface BeastDebug {
  readonly read: () => BeastsInfo | null;
  readonly lookAt: (x: number, z: number, nearMm: number) => void;
}

/** The forest's beasts (MV-04): one comes now, and the camera goes to it. */
export function BeastGroup(props: {
  beasts: BeastDebug;
  controller: Pick<DebugController, 'callAmbush' | 'callLadybird'>;
}) {
  const { beasts, controller } = props;
  const info = beasts.read();
  const tries = info?.ambushes.reduce((sum, one) => sum + one.tries, 0) ?? 0;
  const caught = info?.ambushes.reduce((sum, one) => sum + one.caught, 0) ?? 0;
  return (
    <Group title={t('debug.beasts')}>
      <Value label={t('debug.beastsTries')} testId="debug-beast-tries" raw={tries}>
        {t('debug.beastsCaught', { tries: String(tries), caught: String(caught) })}
      </Value>
      <Choice label={t('debug.beastsCall')}>
        {AMBUSH_KINDS.map((kind) => (
          <button
            key={kind}
            type="button"
            data-testid={`debug-${kind}`}
            onClick={() => controller.callAmbush(kind)}
          >
            {t(`beasts.ambush.${kind}.label`)}
          </button>
        ))}
        <button
          type="button"
          data-testid="debug-ladybird"
          onClick={() => controller.callLadybird()}
        >
          {t('nature.things.ladybird.name')}
        </button>
      </Choice>
      <Choice label={t('debug.beastsLook')}>
        {info?.ambushes.map(({ id, kind, x, z }) => (
          <button
            key={id}
            type="button"
            data-testid={`debug-show-${kind}`}
            onClick={() => beasts.lookAt(x, z, LOOK_MM.ambush)}
          >
            {t(`beasts.ambush.${kind}.label`)}
          </button>
        ))}
        {info?.ladybird && (
          <button
            type="button"
            data-testid="debug-show-ladybird"
            onClick={() =>
              info.ladybird && beasts.lookAt(info.ladybird.x, info.ladybird.z, LOOK_MM.ladybird)
            }
          >
            {t('nature.things.ladybird.name')}
          </button>
        )}
      </Choice>
    </Group>
  );
}
