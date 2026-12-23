import { finite, finiteInteger, list, nonNegativeInteger, oneOf, record } from '../sim/saveFields';
import { type SavedWild, WILD_IDS } from './Wilds';

/** The special areas (schema 60, M7-07); one the save does not name is still unknown. */
export function parseWilds(raw: unknown): SavedWild[] | null {
  if (raw === null) return null;
  return list(raw, 'world.wilds').map((item, k) => {
    const place = record(item, `world.wilds[${k}]`);
    const at = (key: string) => `world.wilds[${k}].${key}`;
    const time = (key: string) => (place[key] === null ? null : finite(place[key], at(key)));
    return {
      id: oneOf(place.id, WILD_IDS, at('id')),
      foundAt: time('foundAt'),
      openedAt: time('openedAt'),
      foodSlot: finiteInteger(place.foodSlot, at('foodSlot')),
      perilAt: finite(place.perilAt, at('perilAt')),
      day: finiteInteger(place.day, at('day')),
      lostToday: nonNegativeInteger(place.lostToday, at('lostToday')),
      lostAway: nonNegativeInteger(place.lostAway, at('lostAway')),
    };
  });
}
