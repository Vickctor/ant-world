import type { SimulationPort } from '@application/SimulationPort';
import { SHARE_KINDS, type ShareKind } from '@domain/labor/WorkKind';

type Crew = Record<Exclude<ShareKind, 'reserve'>, number>;

/** The meters as the player reads them. */
function metersOf(port: SimulationPort) {
  const needs = port.query({ type: 'Needs' });
  return { sugar: needs?.sugar.level ?? 100, protein: needs?.protein.level ?? 100 };
}

/** The game calls a meter low under this (`NEEDS_BALANCE.lowBelow`); the player acts a bit sooner. */
const LOW = 45;

/**
 * The split an attentive player keeps, shares of all the workers: the game's own one, and when a
 * meter is low, the diggers' and some of the free ants go for food.
 */
function splitFor(sugar: number, protein: number): Crew {
  const usual = { forage: 0.15, tend: 0.1, clean: 0.05, dig: 0.1, scout: 0.05, nurse: 0.35 };
  if (sugar < LOW) return { ...usual, guard: 0, forage: 0.2, tend: 0.2, dig: 0.03 };
  if (protein < LOW) return { ...usual, guard: 0, forage: 0.24, dig: 0.05 };
  return { ...usual, guard: 0 };
}

/** Shares the work by the meters (M11-05). */
export function shareWork(port: SimulationPort): void {
  const directives = port.query({ type: 'Directives' });
  if (!directives) return;
  const { sugar, protein } = metersOf(port);
  const { shares } = directives;
  const all = SHARE_KINDS.reduce((sum, kind) => sum + shares[kind], 0);
  const split = splitFor(sugar, protein);
  const kinds = (Object.keys(split) as (keyof Crew)[]).filter((kind) => kind !== 'guard');
  const wanted = (kind: keyof Crew) => Math.max(1, Math.round(split[kind] * all));
  // First those who are let go, then those called.
  for (const less of [true, false]) {
    for (const kind of kinds) {
      const count = wanted(kind);
      if (count === shares[kind] || count < shares[kind] !== less) continue;
      port.send({ type: 'AssignWorkers', kind, count });
    }
  }
}

/** Digs the next chamber the nest is short of, one at a time. */
export function dig(port: SimulationPort, mark: (purpose: 'store' | 'brood') => void): void {
  const chambers = port.query({ type: 'Chambers' })?.chambers ?? [];
  const room = { sugar: 0, sugarMg: 0, young: 0, youngRoom: 0 };
  for (const { food, young } of chambers) {
    room.sugar += food?.sugar.roomMg ?? 0;
    room.sugarMg += food?.sugar.mg ?? 0;
    if (!young) continue;
    room.young += young.egg + young.larva + young.pupa;
    room.youngRoom += young.room;
  }
  const { sugar } = metersOf(port);
  const broods = chambers.filter(({ young }) => young).length;
  if (room.sugarMg > room.sugar * 0.8 && sugar < 85) mark('store');
  else if (broods < 2 || room.young > room.youngRoom * 0.6) mark('brood');
}
