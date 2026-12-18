import { MIGRATIONS } from '@infrastructure/persistence/migrations';
import { forestCell, V46_TO_V47 } from '@infrastructure/persistence/migrations/v46ToV47';
import { describe, expect, it } from 'vitest';

type Raw = Record<string, unknown>;
const world = (raw: unknown) => (raw as { world: Raw }).world;

describe('V46_TO_V47', () => {
  it('is the step from version 46 to 47, and the last of the chain', () => {
    expect([V46_TO_V47.from, V46_TO_V47.to]).toEqual([46, 47]);
    expect(MIGRATIONS.at(-1)).toBe(V46_TO_V47);
  });

  it('puts a patch cell at the same place on the forest grid', () => {
    // Patch cell (i, j) = (10, 20) lies at x = −250 + 52.5 mm; on the forest grid that is
    // cell (160, 170).
    expect(forestCell(10 + 20 * 100)).toBe(160 + 170 * 400);
    expect(forestCell(0)).toBe(150 + 150 * 400);
    expect(forestCell(99 + 99 * 100)).toBe(249 + 249 * 400);
  });

  it('moves the surface cells of ants, goals, prey and corpses, and leaves the nest alone', () => {
    const old = {
      config: {},
      world: {
        labor: {
          ants: [
            { region: 0, cell: 5, target: -1, goal: { region: 1, cell: 77 } },
            { region: 1, cell: 9, target: 10, goal: { region: 0, cell: 101 } },
          ],
        },
        prey: { items: [{ region: 0, cell: 3, target: 4, entryCell: 0, exitCell: 99 }] },
        colony: {
          corpses: [
            { region: 0, cell: 7 },
            { region: -1, cell: -1 },
          ],
        },
      },
    };
    const moved = world(V46_TO_V47.migrate(old));
    expect(moved.labor).toEqual({
      ants: [
        { region: 0, cell: forestCell(5), target: -1, goal: { region: 1, cell: 77 } },
        { region: 1, cell: 9, target: 10, goal: { region: 0, cell: forestCell(101) } },
      ],
    });
    expect(moved.prey).toEqual({
      items: [
        {
          region: 0,
          cell: forestCell(3),
          target: forestCell(4),
          entryCell: forestCell(0),
          exitCell: forestCell(99),
        },
      ],
    });
    expect(moved.colony).toEqual({
      corpses: [
        { region: 0, cell: forestCell(7) },
        { region: -1, cell: -1 },
      ],
    });
  });

  it('keeps the mound’s raised soil on the larger height grid', () => {
    const old = { world: { mound: { side: 101, raised: [[3 + 2 * 101, 1.5]] } } };
    expect(world(V46_TO_V47.migrate(old)).mound).toEqual({
      side: 401,
      raised: [[153 + 152 * 401, 1.5]],
    });
  });

  it('keeps every walked square explored, at its place on the larger sight grid', () => {
    const walked = new Array<number>(25 * 25).fill(0);
    walked[0] = 5_000; // the patch's corner square, x and z in [−250, −230)
    walked[24 + 24 * 25] = 0.4; // an away search half done
    const old = { world: { sight: { begun: true, walked, food: [1], prey: [] } } };
    const sight = world(V46_TO_V47.migrate(old)).sight as { walked: number[]; food: number[] };
    expect(sight.walked).toHaveLength(100 * 100);
    expect(sight.food).toEqual([1]);
    // x = −250 lies in the forest's square 37 ([−260, −240)) and reaches into 38.
    for (const [p, q] of [
      [37, 37],
      [38, 37],
      [37, 38],
      [38, 38],
    ]) {
      expect(sight.walked[(p ?? 0) + (q ?? 0) * 100]).toBe(5_000);
    }
    expect(sight.walked[36 + 37 * 100]).toBe(0);
    expect(sight.walked[62 + 62 * 100]).toBe(0.4);
    expect(sight.walked.filter((w) => w >= 1)).toHaveLength(4);
  });
});
