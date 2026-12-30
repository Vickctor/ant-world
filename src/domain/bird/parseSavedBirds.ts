import { finite, finiteInteger, nonNegativeInteger, record } from '../sim/saveFields';
import type { SavedBirdWatch } from './BirdWatch';

/** The birds' visits (schema 77, MV-02). */
export function parseBirds(raw: unknown): SavedBirdWatch | null {
  if (raw === null) return null;
  const birds = record(raw, 'world.birds');
  return {
    seenTo: birds.seenTo === null ? null : finite(birds.seenTo, 'world.birds.seenTo'),
    visit: birds.visit === null ? null : finiteInteger(birds.visit, 'world.birds.visit'),
    caught: nonNegativeInteger(birds.caught, 'world.birds.caught'),
  };
}
