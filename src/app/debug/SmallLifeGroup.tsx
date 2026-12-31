import type { SightingController } from '@application/controllers/SightingController';
import { t } from '@ui/i18n/t';
import { useState } from 'react';
import { CRITTERS } from '../scene/forest/life/critterKinds';
import { Choice, Group } from './debugParts';

/** The forest's small animals (MV-03): the camera goes to one that is about now. */
export function SmallLifeGroup({ sighting }: { sighting: SightingController }) {
  const [none, setNone] = useState(false);
  return (
    <Group title={t('debug.smallLife')}>
      <Choice label={none ? t('debug.smallLifeNone') : t('debug.smallLife')}>
        {CRITTERS.map((kind) => (
          <button
            key={kind}
            type="button"
            data-testid={`debug-small-${kind}`}
            onClick={() => setNone(!sighting.lookForSmall(kind))}
          >
            {t(`nature.things.${kind}.name`)}
          </button>
        ))}
      </Choice>
    </Group>
  );
}
