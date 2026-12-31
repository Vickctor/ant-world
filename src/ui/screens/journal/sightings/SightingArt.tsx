import type { SightingId } from '@domain/progress/Sighting';
import type { ReactNode } from 'react';
import { ANIMAL_PICTURES } from '../../sighting/SightingPicture';
import styles from './Sightings.module.css';
import { SCENE_ART } from './sceneArt';
import { SMALL_ART } from './smallArt';

const ART: Readonly<Record<SightingId, ReactNode>> = {
  ...ANIMAL_PICTURES,
  ...SMALL_ART,
  ...SCENE_ART,
};

/** Its drawing; of one not seen yet only the shadow. A scene is twice as wide. */
export function SightingArt({ id, seen }: { readonly id: SightingId; readonly seen: boolean }) {
  return (
    <svg
      viewBox={id in SCENE_ART ? '0 0 80 40' : '0 0 40 40'}
      className={seen ? styles.art : styles.shadow}
      aria-hidden="true"
      focusable="false"
    >
      {ART[id]}
    </svg>
  );
}
