import {
  finite,
  finiteInteger,
  nonNegativeInteger,
  positiveInteger,
  record,
  SaveFormatError,
} from '../sim/saveFields';
import type { SavedWeb, SavedWebWatch } from './WebWatch';

/** The web spider (schema 59, M7-06). */
export function parseWebs(raw: unknown): SavedWebWatch | null {
  if (raw === null) return null;
  const webs = record(raw, 'world.webs');
  return {
    nextDay: webs.nextDay === null ? null : finiteInteger(webs.nextDay, 'world.webs.nextDay'),
    nextId: positiveInteger(webs.nextId, 'world.webs.nextId'),
    web: parseWeb(webs.web),
  };
}

function parseWeb(raw: unknown): SavedWeb | null {
  if (raw === null) return null;
  const web = record(raw, 'world.webs.web');
  const at = (key: string) => `world.webs.web.${key}`;
  const number = (key: string) => finite(web[key], at(key));
  const radiusMm = number('radiusMm');
  if (radiusMm <= 0) throw new SaveFormatError(at('radiusMm'), 'must be positive');
  const torn = number('torn');
  if (torn < 0 || torn > 1) throw new SaveFormatError(at('torn'), 'must be between 0 and 1');
  return {
    id: positiveInteger(web.id, at('id')),
    x: number('x'),
    z: number('z'),
    radiusMm,
    since: number('since'),
    hungryAt: number('hungryAt'),
    caught: nonNegativeInteger(web.caught, at('caught')),
    torn,
  };
}
