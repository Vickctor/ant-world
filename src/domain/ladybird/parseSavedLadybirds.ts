import {
  finite,
  finiteInteger,
  nonNegativeInteger,
  positiveInteger,
  record,
} from '../sim/saveFields';
import type { SavedLadybird, SavedLadybirdWatch } from './LadybirdWatch';

const WHERE = 'world.ladybirds';

/** The grown ladybirds (schema 78, MV-04). */
export function parseLadybirds(raw: unknown): SavedLadybirdWatch | null {
  if (raw === null) return null;
  const watch = record(raw, WHERE);
  return {
    slot: watch.slot === null ? null : finiteInteger(watch.slot, `${WHERE}.slot`),
    nextId: positiveInteger(watch.nextId, `${WHERE}.nextId`),
    guest: watch.guest === null ? null : parseGuest(watch.guest),
  };
}

function parseGuest(raw: unknown): SavedLadybird {
  const guest = record(raw, `${WHERE}.guest`);
  const at = (key: string) => `${WHERE}.guest.${key}`;
  const whole = (key: string) => nonNegativeInteger(guest[key], at(key));
  return {
    id: positiveInteger(guest.id, at('id')),
    ...{ plant: whole('plant'), bites: whole('bites'), eaten: whole('eaten') },
    ...{ from: finite(guest.from, at('from')), until: finite(guest.until, at('until')) },
  };
}
