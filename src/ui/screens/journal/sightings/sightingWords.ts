import type { SightingId, WATCHED_ANIMALS, WATCHED_SCENES } from '@domain/progress/Sighting';
import { HU_SIGHTINGS } from '../../../i18n/huSightings';
import { t } from '../../../i18n/t';

type Scene = (typeof WATCHED_SCENES)[number];
type Animal = (typeof WATCHED_ANIMALS)[number];

export interface SightingWords {
  readonly name: string;
  /** What it is, or what happened. */
  readonly text: string;
  readonly fact: string;
  readonly source: string;
}

function isScene(id: Scene | Animal): id is Scene {
  return id in HU_SIGHTINGS.scene;
}

/** What the journal says of one: a scene's own words, an animal's from its card. */
export function sightingWords(id: SightingId, simple: boolean): SightingWords {
  if (isScene(id)) {
    const own = `sightings.scene.${id}` as const;
    return {
      ...{ name: t(`${own}.name`), text: t(`${own}.text`) },
      ...{ fact: t(`${own}.fact`), source: t(`${own}.source`) },
    };
  }
  const card = `nature.things.${id}` as const;
  return {
    ...{ name: t(`${card}.name`), text: t(simple ? `${card}.kid` : `${card}.short`) },
    ...{ fact: t(`${card}.long`), source: t(`${card}.source`) },
  };
}
