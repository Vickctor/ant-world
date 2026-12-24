import { finite, finiteInteger, list, nonNegativeInteger, record } from '../sim/saveFields';
import type { SavedWorks } from './Earthworks';

/** The earthworks (schema 73, M8-03; the second entrance from schema 74); null in a save without a colony. */
export function parseWorks(raw: unknown): SavedWorks | null {
  if (raw === null) return null;
  const path = 'world.works';
  const works = record(raw, path);
  const { rampart, robbedDay, secondEntrance } = works;
  return {
    rampart: rampart === null ? null : nonNegativeInteger(rampart, `${path}.rampart`),
    depots: list(works.depots, `${path}.depots`).map((item, k) => {
      const at = (key: string) => `${path}.depots[${k}].${key}`;
      const depot = record(item, `${path}.depots[${k}]`);
      return {
        slot: nonNegativeInteger(depot.slot, at('slot')),
        x: finite(depot.x, at('x')),
        z: finite(depot.z, at('z')),
        pellets: nonNegativeInteger(depot.pellets, at('pellets')),
      };
    }),
    robbedDay: robbedDay === null ? null : finiteInteger(robbedDay, `${path}.robbedDay`),
    secondEntrance:
      secondEntrance === null ? null : nonNegativeInteger(secondEntrance, `${path}.secondEntrance`),
  };
}
