import { QueenPresenter } from '@application/presenters/QueenPresenter';
import { queenLimits } from '@application/presenters/queenLimits';
import type { QueenInfo } from '@application/queries/queenAnswers';
import type { SimulationPort } from '@application/SimulationPort';
import { emptyLayingFactors } from '@domain/rules/QueenLaying';
import { describe, expect, it, vi } from 'vitest';

const QUEEN = {
  ...{ id: 1, name: 'Mohácska', bornAt: 0, condition: 1, trouble: null, healBioDays: 0 },
  ...{ chamber: 2, first: false, nurses: 2, escort: 0, gone: null, successor: null },
} as unknown as QueenInfo;

/** Every factor at 1 but those given. */
function laying(over: Partial<ReturnType<typeof emptyLayingFactors>> = {}) {
  const all = emptyLayingFactors();
  for (const key of Object.keys(all) as (keyof typeof all)[]) all[key] = 1;
  return { ...all, ...over };
}

function page(queen: Partial<QueenInfo> = {}, factors = laying()) {
  const send = vi.fn();
  const answers: Record<string, unknown> = {
    Queen: { ...QUEEN, ...queen },
    Time: { bioMs: 0, bioScale: 12 },
    Brood: {
      ...{ laying: factors, pace: 'usual', nurses: 3, nursesWanted: 5 },
      soldiers: {
        ...{ direction: 'workers', level: 0, grown: 0, raising: 0 },
        ...{ firstBioDays: null, protein: 1, care: 1 },
      },
    },
    Chronicle: { entries: [] },
    Chambers: {
      chambers: [
        { id: 0, use: 'store', sunny: false, depthMm: 30, moisture: 0.8 },
        { id: 2, use: 'brood', sunny: false, depthMm: 104, moisture: 0.42 },
      ],
    },
  };
  const port = { query: ({ type }: { type: string }) => answers[type] ?? null, send };
  const presenter = new QueenPresenter(port as unknown as SimulationPort);
  presenter.refresh();
  return { presenter, send, care: presenter.getSnapshot().page?.care };
}

describe('QueenPresenter', () => {
  it('tells where she is, and nothing to mend while she is well', () => {
    const { care } = page();
    expect(care).toMatchObject({ strength: 100, trouble: null, wellInHours: null, limits: [] });
    expect(care?.place).toEqual({ use: 'brood', depthCm: 10, percent: 42 });
  });

  it('tells what wears her down, or when she is well again', () => {
    expect(page({ condition: 0.3, trouble: 'flood', healBioDays: 8 }).care).toMatchObject({
      ...{ strength: 30, trouble: 'flood', wellInHours: null },
    });
    // Eight biological days, twelve a real day: sixteen hours.
    expect(page({ condition: 0.3, healBioDays: 8 }).care?.wellInHours).toBe(16);
  });

  it('lists what holds her laying back, the strongest first', () => {
    const { care } = page({}, laying({ growth: 0, health: 0.4, warmth: 0.95, load: 0.7 }));
    expect(care?.limits).toEqual([
      { id: 'growth', percent: 0 },
      { id: 'health', percent: 40 },
      { id: 'load', percent: 70 },
    ]);
    const all = laying({ health: 0.5, sugar: 0.4, water: 0.3, care: 0.2, room: 0.1 });
    expect(queenLimits(all)).toHaveLength(4);
    expect(queenLimits(undefined)).toEqual([]);
  });

  it('sends what the player asks for her, the escort within its size', () => {
    const { presenter, send, care } = page({ escort: 2 });
    expect(care).toMatchObject({ escort: 2, mostEscort: 6, fewNurses: true });
    presenter.setFirst(true);
    presenter.setEscort(99);
    presenter.setEscort(-1);
    expect(send.mock.calls.map(([command]) => command)).toEqual([
      { type: 'SetQueenFirst', on: true },
      { type: 'SetQueenEscort', nurses: 6 },
      { type: 'SetQueenEscort', nurses: 0 },
    ]);
  });
});
