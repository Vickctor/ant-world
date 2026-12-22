import { formatDecimal, formatInteger } from '@ui/i18n/format';
import { t } from '@ui/i18n/t';
import { useEffect, useState } from 'react';
import type { FrameCost } from '../scene/GamePicture';
import { Group, Value } from './debugParts';

const READ_EVERY_MS = 500;

/** What the 3D view draws in a frame (MR-01). */
export function PictureGroup({ read }: { read: () => FrameCost }) {
  const [cost, setCost] = useState<FrameCost | null>(null);
  useEffect(() => {
    const timer = setInterval(() => setCost(read()), READ_EVERY_MS);
    return () => clearInterval(timer);
  }, [read]);
  if (!cost) return null;
  return (
    <Group title={t('debug.picture')}>
      <Value label={t('debug.triangles')} testId="debug-triangles" raw={cost.triangles}>
        {formatInteger(cost.triangles)}
      </Value>
      <Value label={t('debug.drawCalls')} testId="debug-draw-calls" raw={cost.drawCalls}>
        {formatInteger(cost.drawCalls)}
      </Value>
      <Value label={t('debug.textures')} testId="debug-textures" raw={cost.textureMb}>
        {t('debug.megabytes', { value: formatDecimal(cost.textureMb) })}
      </Value>
    </Group>
  );
}
