import { formatDecimal, formatInteger } from '@ui/i18n/format';
import { t } from '@ui/i18n/t';
import { useEffect, useState } from 'react';
import type { AntEye } from '../scene/AntEye';
import { ANT_EYE_SPOTS } from '../scene/antEyeSpots';
import { Choice, Group, Value } from './debugParts';

const READ_EVERY_MS = 250;

/** The camera at an ant's eye (M9-01): where to put it, and what it is set to. */
export function AntEyeGroup({ eye }: { eye: () => AntEye | null }) {
  const [lens, setLens] = useState({ behindMm: 0, fovDeg: 0 });
  useEffect(() => {
    const timer = setInterval(() => {
      const rig = eye()?.rig;
      if (rig) setLens({ behindMm: rig.behindMm, fovDeg: rig.fovDeg });
    }, READ_EVERY_MS);
    return () => clearInterval(timer);
  }, [eye]);
  return (
    <Group title={t('debug.antEye')}>
      <Choice label={t('debug.antEyePlace')}>
        {ANT_EYE_SPOTS.map((spot) => (
          <button
            key={spot}
            type="button"
            data-testid={`debug-eye-${spot}`}
            onClick={(event) => {
              event.currentTarget.blur();
              eye()?.openAt(spot);
            }}
          >
            {t(`debug.antEyeSpot.${spot}`)}
          </button>
        ))}
      </Choice>
      <Value label={t('debug.antEyeBehind')}>
        {t('debug.millimetres', { value: formatDecimal(lens.behindMm) })}
      </Value>
      <Value label={t('debug.antEyeFov')}>
        {t('debug.degrees', { value: formatInteger(lens.fovDeg) })}
      </Value>
    </Group>
  );
}
