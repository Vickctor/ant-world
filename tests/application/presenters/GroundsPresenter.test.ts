import type { GroundInfo } from '@application/groundsInfo';
import { GroundsPresenter } from '@application/presenters/GroundsPresenter';
import type { SimulationPort } from '@application/SimulationPort';
import { GROUNDS_LOOK } from '@content/balance/grounds';
import { describe, expect, it, vi } from 'vitest';

function presenter(richness: readonly (number | null)[], chosen = 1) {
  const areas: GroundInfo[] = richness.map((rich, area) => ({
    ...{ area, x: (area - 1) * 1000, z: 0, known: rich !== null },
    ...{ richness: rich ?? 0, tired: 0 },
  }));
  const send = vi.fn();
  const query = () => ({ side: 3, areaMm: 1000, home: 1, chosen, areas });
  const grounds = new GroundsPresenter({ query, send } as unknown as SimulationPort, GROUNDS_LOOK);
  grounds.refresh();
  return { grounds, send, model: grounds.getSnapshot() };
}

describe('GroundsPresenter', () => {
  it('shows the known areas by how rich they are, and nothing of the others', () => {
    const { model } = presenter([1.2, 0.5, null, 0.1]);
    expect(model.cells.map((cell) => cell?.level ?? null)).toEqual(['rich', 'fair', null, 'poor']);
    expect(model.cells[0]).toMatchObject({ percent: 120, distanceCm: 100 });
  });

  it('reaches as far round the nest as the colony has been', () => {
    expect(presenter([1, 1, 1, null, null]).model).toMatchObject({ side: 3 });
    expect(presenter([1, 1, 1, null, null]).model.cells).toHaveLength(3);
    expect(presenter([1, 1, 1, 1, null]).model.cells).toHaveLength(4);
  });

  it('asks to move on only when the area is poor and a rich one is known', () => {
    expect(presenter([1.1, 0.2]).model.moveOn).toBe(true);
    expect(presenter([0.8, 0.2]).model.moveOn).toBe(false);
    expect(presenter([1.1, 0.5]).model.moveOn).toBe(false);
  });

  it('sends the gatherers to the picked area, or home', () => {
    const { grounds, send } = presenter([1.1, 0.2]);
    grounds.choose(0);
    grounds.choose(1);
    expect(send.mock.calls).toEqual([
      [{ type: 'ChooseGrounds', area: 0 }],
      [{ type: 'ChooseGrounds', area: null }],
    ]);
  });
});
