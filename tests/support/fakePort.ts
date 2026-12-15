import type { Query, SimulationPort } from '@application/SimulationPort';

/**
 * A port that answers each query type with what `answers` holds for it (null when it holds
 * nothing): enough for a presenter that only reads. Change `answers` to move the world on.
 */
export function fakePort(answers: Partial<Record<Query['type'], unknown>>): SimulationPort {
  return {
    snapshots: null,
    send: () => {},
    on: () => () => {},
    query: ((query: Query) => answers[query.type] ?? null) as SimulationPort['query'],
  };
}
