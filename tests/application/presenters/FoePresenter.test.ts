import { FoeController } from '@application/controllers/FoeController';
import { PreyController } from '@application/controllers/PreyController';
import { SquadController } from '@application/controllers/SquadController';
import { FoePresenter } from '@application/presenters/FoePresenter';
import type { PreyInfo } from '@application/preyInfo';
import type { SquadInfo } from '@application/squadsInfo';
import { NOTHING_CARRIED } from '@domain/squad/Squad';
import { describe, expect, it } from 'vitest';
import { fakePort } from '../../support/fakePort';

const BEETLE: PreyInfo = { id: 48, kind: 'beetle', doing: 'walking', x: 0, z: 0, leftMs: 1 };
const SQUAD: SquadInfo = {
  ...{ slot: 2, x: 0, z: 0, radiusMm: 25, food: null, foodMain: null, prey: null, preyId: null },
  ...{
    attacking: false,
    vigour: null,
    lost: 0,
    members: [1, 2, 3],
    soldiers: 0,
    arrived: 0,
    loads: 0,
    carried: NOTHING_CARRIED,
    rest: null,
    leader: null,
    leaderLed: 0,
  },
};

function setup() {
  const answers: { Prey: PreyInfo | null; Squads: unknown; Food: unknown } = {
    Prey: BEETLE,
    Squads: { version: 0, free: 9, resting: 0, squads: [SQUAD] },
    Food: { items: [] },
  };
  const port = fakePort(answers);
  const foes = new FoeController();
  const picked = new PreyController();
  const squads = new SquadController(port, {
    ...{ radiusMm: 25, foodReachMm: 12, startCount: 5 },
    antsForGoodOdds: () => 5,
  });
  const presenter = new FoePresenter(port, foes, picked, squads, {
    rankOf: () => 'medium',
    oddsOf: (_, ants) => (ants < 11 ? 'few' : 'good'),
    antsForGoodOdds: () => 11,
  });
  const squadIs = (changes: Partial<SquadInfo>) => {
    answers.Squads = { version: 1, free: 9, resting: 0, squads: [{ ...SQUAD, ...changes }] };
    presenter.refresh();
  };
  return {
    answers,
    foes,
    picked,
    squads,
    presenter,
    squadIs,
    model: () => presenter.getSnapshot(),
  };
}

describe('the signs over the insects', () => {
  it('marks the insect clicked without a squad, and nothing under the pointer', () => {
    const { foes, picked, model } = setup();
    foes.point(48);
    expect(model()).toEqual({ rank: null, odds: null, together: false });
    picked.open(48);
    expect(model()).toEqual({ rank: 'medium', odds: null, together: false });
    expect(foes.marked.id).toBe(48);
    picked.close();
    expect(model().rank).toBeNull();
    expect(foes.marked.id).toBeNull();
  });

  it("tells the selected squad's chances, with advice only while it is too small", () => {
    const { foes, squads, squadIs, model } = setup();
    squads.select(2);
    foes.point(48);
    expect(model().rank).toBeNull();
    expect(model().odds).toEqual({
      kind: 'beetle',
      odds: 'few',
      slot: 2,
      ants: 3,
      advised: 11,
      hunting: false,
    });
    expect(foes.pointed.id).toBe(48);
    squadIs({ members: Array.from({ length: 12 }, (_, k) => k) });
    expect(model().odds).toMatchObject({ odds: 'good', ants: 12, advised: null });
    foes.point(null);
    expect(model().odds).toBeNull();
    expect(foes.pointed.id).toBeNull();
  });

  it('marks the insect the squad was sent for, and makes one sign of the two', () => {
    const { foes, squads, squadIs, model } = setup();
    squads.select(2);
    foes.point(48);
    squadIs({ prey: 'beetle', preyId: 48 });
    expect(model()).toMatchObject({ rank: 'medium', together: true });
    expect(model().odds?.hunting).toBe(true);
    expect([foes.marked.id, foes.pointed.id]).toEqual([48, null]);
    squads.select(null);
    expect(model()).toEqual({ rank: null, odds: null, together: false });
  });

  it('marks the insect a hunt is planned for', () => {
    const { squads, foes, model } = setup();
    squads.aimAtPrey(48);
    expect(model().rank).toBe('medium');
    expect(foes.marked.id).toBe(48);
  });

  it('goes when the insect has left or is out of sight', () => {
    const { answers, foes, squads, presenter, model } = setup();
    squads.select(2);
    foes.point(48);
    answers.Prey = null;
    presenter.refresh();
    expect(model()).toEqual({ rank: null, odds: null, together: false });
    expect(foes.pointed.id).toBeNull();
  });
});
