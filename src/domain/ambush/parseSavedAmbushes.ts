import {
  finite,
  nonNegativeInteger,
  positiveInteger,
  record,
  SaveFormatError,
} from '../sim/saveFields';
import { AMBUSH_KINDS, type AmbushKind, type SavedAmbush, type SavedAmbushWatch } from './Ambush';

const WHERE = 'world.ambushes';

/** Those that lie in wait (schema 78, MV-04). */
export function parseAmbushes(raw: unknown): SavedAmbushWatch | null {
  if (raw === null) return null;
  const watch = record(raw, WHERE);
  if (!Array.isArray(watch.list)) throw new SaveFormatError(`${WHERE}.list`, 'must be a list');
  return {
    nextId: positiveInteger(watch.nextId, `${WHERE}.nextId`),
    seenTo: watch.seenTo === null ? null : finite(watch.seenTo, `${WHERE}.seenTo`),
    nextAt: parseNext(watch.nextAt),
    list: watch.list.map(parseAmbush),
  };
}

function parseNext(raw: unknown): SavedAmbushWatch['nextAt'] {
  const saved = record(raw, `${WHERE}.nextAt`);
  const next: Partial<Record<AmbushKind, number>> = {};
  for (const kind of AMBUSH_KINDS) {
    if (saved[kind] !== undefined) next[kind] = finite(saved[kind], `${WHERE}.nextAt.${kind}`);
  }
  return next;
}

function parseAmbush(raw: unknown, k: number): SavedAmbush {
  const at = (key: string) => `${WHERE}.list[${k}].${key}`;
  const saved = record(raw, `${WHERE}.list[${k}]`);
  const number = (key: string) => finite(saved[key], at(key));
  const kind = AMBUSH_KINDS.find((known) => known === saved.kind);
  if (!kind) throw new SaveFormatError(at('kind'), 'is not known');
  if (typeof saved.known !== 'boolean') throw new SaveFormatError(at('known'), 'must be a boolean');
  return {
    ...{ id: positiveInteger(saved.id, at('id')), kind, known: saved.known },
    ...{ x: number('x'), z: number('z'), since: number('since'), until: number('until') },
    ...{ readyAt: number('readyAt'), brokenUntil: number('brokenUntil') },
    tries: nonNegativeInteger(saved.tries, at('tries')),
    caught: nonNegativeInteger(saved.caught, at('caught')),
  };
}
