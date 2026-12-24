import type { GrowthInfo } from '@application/growthInfo';
import { GrowthPresenter } from '@application/presenters/GrowthPresenter';
import type { SimulationPort } from '@application/SimulationPort';
import { describe, expect, it, vi } from 'vitest';

const INFO: GrowthInfo = {
  ...{ level: 1, levels: 4, told: true, ants: 80, points: 2, havePoints: 2, held: 0.5 },
  needs: [
    { need: { kind: 'chamber', purpose: 'brood', count: 2 }, have: 2 },
    { need: { kind: 'guards', count: 4 }, have: 1 },
  ],
};

function presenter(info: GrowthInfo | null) {
  const send = vi.fn();
  const growth = new GrowthPresenter({ query: () => info, send } as unknown as SimulationPort);
  growth.refresh();
  return { growth, send, model: growth.getSnapshot() };
}

describe('GrowthPresenter', () => {
  it('lists what the next level needs and what is missing', () => {
    const { model } = presenter(INFO);
    expect(model).toMatchObject({ shown: true, level: 2, held: true, ready: false });
    expect(model.rows.map(({ id, met }) => [id, met])).toEqual([
      ['brood', true],
      ['guards', false],
    ]);
  });

  it('is ready with every need and the points, and sends the command', () => {
    const needs = INFO.needs.map(({ need }) => ({ need, have: need.count }));
    expect(presenter({ ...INFO, needs, havePoints: 1 }).model.ready).toBe(false);
    const { model, growth, send } = presenter({ ...INFO, needs });
    expect(model.ready).toBe(true);
    growth.rise();
    expect(send).toHaveBeenCalledWith({ type: 'GrowUp' });
  });

  it('is silent for a small colony, and where there are no levels', () => {
    expect(presenter({ ...INFO, told: false }).model.shown).toBe(false);
    expect(presenter(null).model.shown).toBe(false);
  });
});
