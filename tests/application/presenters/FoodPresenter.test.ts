import { FoodController } from '@application/controllers/FoodController';
import { FoodPresenter } from '@application/presenters/FoodPresenter';
import type { FoodItemDetail } from '@application/SimulationPort';
import { describe, expect, it } from 'vitest';
import { fakePort } from '../../support/fakePort';

const HOUR = 3_600_000;

const fly = (changes: Partial<FoodItemDetail> = {}): FoodItemDetail => ({
  id: 7,
  kind: 'insect',
  spoiled: false,
  rotting: false,
  left: { sugarMg: 0, proteinMg: 3.24, waterMg: 0 },
  whole: { sugarMg: 0, proteinMg: 4, waterMg: 0 },
  freshForMs: 2.5 * HOUR,
  goneInMs: 8.2 * HOUR,
  ...changes,
});

function setup(item: FoodItemDetail | null, simpleWords = false) {
  const answers: Record<string, unknown> = {
    Food: { version: 1, items: [{ id: 7, kind: 'insect', x: 50, z: 50, left: 0.81 }] },
    FoodItem: item,
    Game: { difficulty: 'normal' },
  };
  const port = fakePort(answers);
  const controller = new FoodController(port, 12);
  return {
    answers,
    controller,
    presenter: new FoodPresenter(port, controller, { simpleWords }),
  };
}

describe('the food card (M5-02e)', () => {
  it('opens on the piece clicked, with the protein left of all it held', () => {
    const { controller, presenter } = setup(fly());
    expect(controller.at(58, 50)).toBe(7);
    expect(controller.at(70, 50)).toBe(-1);
    controller.openAt(58, 50);
    expect(presenter.getSnapshot().card).toEqual({
      id: 7,
      kind: 'insect',
      spoiled: false,
      rotting: false,
      // No colony in this port: nothing to tell the share against (M5-02g).
      amounts: [{ nutrient: 'protein', leftMg: 3.2, wholeMg: 4, fine: false, share: 0 }],
      freshHours: 2,
      goneHours: 8,
      fetchable: true,
      waitsFor: null,
      simple: false,
    });
    controller.openAt(0, 0);
    expect(presenter.getSnapshot().card).toBeNull();
  });

  it('tells what is left as a share of the HUD meter it would fill (M5-02g)', () => {
    const { answers, controller, presenter } = setup(fly());
    const meter = (fullMg: number) => ({ fullMg });
    answers.Needs = { protein: meter(80), sugar: meter(200), water: meter(100) };
    controller.openAt(58, 50);
    expect(presenter.getSnapshot().card?.amounts[0]).toMatchObject({ leftMg: 3.2, share: 4.1 });
  });

  it('follows the ants as they carry it off, and closes once it is gone', () => {
    const { answers, controller, presenter } = setup(fly());
    controller.openAt(50, 50);
    const before = presenter.getSnapshot();
    presenter.refresh();
    expect(presenter.getSnapshot()).toBe(before);
    answers.FoodItem = fly({ left: { sugarMg: 0, proteinMg: 2.8, waterMg: 0 } });
    presenter.refresh();
    expect(presenter.getSnapshot().card?.amounts[0]?.leftMg).toBe(2.8);
    answers.FoodItem = null;
    presenter.refresh();
    expect(presenter.getSnapshot().card).toBeNull();
  });

  it('shows small amounts finely, the main nutrient first, and a spoiled piece as left', () => {
    const drop = fly({
      kind: 'honeydew',
      left: { sugarMg: 0.06, proteinMg: 0, waterMg: 0 },
      whole: { sugarMg: 0.06, proteinMg: 0, waterMg: 0 },
    });
    const { controller, presenter } = setup(drop, true);
    controller.openAt(50, 50);
    expect(presenter.getSnapshot().card).toMatchObject({
      amounts: [{ nutrient: 'sugar', leftMg: 0.06, wholeMg: 0.06, fine: true }],
      simple: true,
    });
    const crumb = setup(
      fly({
        kind: 'biscuit',
        spoiled: true,
        freshForMs: 0,
        left: { sugarMg: 2, proteinMg: 0.2, waterMg: 0 },
        whole: { sugarMg: 2, proteinMg: 0.2, waterMg: 0 },
      }),
    );
    crumb.controller.openAt(50, 50);
    expect(crumb.presenter.getSnapshot().card).toMatchObject({
      amounts: [{ nutrient: 'sugar' }, { nutrient: 'protein', fine: true }],
      freshHours: null,
      fetchable: false,
    });
  });

  it('says nobody fetches it while the store chambers have no room for its main nutrient', () => {
    const berry = fly({
      kind: 'raspberry',
      left: { sugarMg: 30, proteinMg: 0.3, waterMg: 0 },
      whole: { sugarMg: 30, proteinMg: 0.3, waterMg: 0 },
    });
    const { answers, controller, presenter } = setup(berry);
    controller.openAt(50, 50);
    expect(presenter.getSnapshot().card?.waitsFor).toBeNull();
    answers.Chambers = { full: { sugar: true, protein: false } };
    presenter.refresh();
    expect(presenter.getSnapshot().card?.waitsFor).toBe('sugar');
    answers.FoodItem = fly();
    presenter.refresh();
    expect(presenter.getSnapshot().card?.waitsFor).toBeNull();
  });
});
