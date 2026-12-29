import { SquadController } from '@application/controllers/SquadController';
import { SquadPresenter } from '@application/presenters/SquadPresenter';
import type { PreyInfo } from '@application/preyInfo';
import type { SimulationPort } from '@application/SimulationPort';
import type { SquadInfo } from '@application/squadsInfo';
import type { DomainEvent } from '@domain/core/DomainEvent';
import type { Command } from '@domain/sim/Command';
import { NOTHING_CARRIED } from '@domain/squad/Squad';
import { describe, expect, it } from 'vitest';
import { fakePort } from '../../support/fakePort';

const AIM = { radiusMm: 25, foodReachMm: 12, startCount: 15, antsForGoodOdds: () => 10 };
const APPLE = { id: 4, kind: 'apple', x: 50, z: 50, spoiled: false, left: 1 };
const SQUAD: SquadInfo = {
  slot: 1,
  x: 1,
  z: 2,
  radiusMm: 25,
  food: null,
  foodMain: null,
  prey: null,
  preyId: null,
  attacking: false,
  vigour: null,
  lost: 0,
  members: [7, 8, 9],
  soldiers: 0,
  arrived: 1,
  loads: 0,
  carried: NOTHING_CARRIED,
  rest: null,
  leader: null,
  leaderLed: 0,
};

function setup(free = 20, squads: SquadInfo[] = []) {
  const answers = {
    Squads: {
      ...{ version: 0, free, lendable: 0, freeSoldiers: 0, huntSoldiers: 0 },
      ...{ might: 1, resting: 0, squads },
    },
    Prey: { id: 48, kind: 'beetle', doing: 'walking', x: -40, z: 12, leftMs: 1 } as PreyInfo | null,
    Food: { items: [APPLE, { ...APPLE, id: 5, x: 0, spoiled: true }] },
    Time: { wallMs: 0 },
  };
  const sent: Command[] = [];
  const listeners = new Map<string, (event: DomainEvent) => void>();
  const port = {
    ...fakePort(answers),
    send: (command: Command) => void sent.push(command),
    on: (type: string, listener: (event: DomainEvent) => void) => {
      listeners.set(type, listener);
      return () => {};
    },
  } as unknown as SimulationPort;
  const controller = new SquadController(port, AIM);
  const presenter = new SquadPresenter(port, controller, {
    most: 3,
    toldMs: 15_000,
    oddsOf: (_, ants) => (ants < 10 ? 'few' : 'sure'),
  });
  presenter.refresh();
  const emit = (event: DomainEvent) => {
    listeners.get(event.type)?.(event);
    presenter.refresh();
  };
  return { answers, sent, controller, presenter, emit, model: () => presenter.getSnapshot() };
}

describe('forming a squad', () => {
  it('plans one to the food clicked, and sends as many ants as the player said', () => {
    const { controller, sent, model } = setup();
    expect(controller.aimAtFood(0, 50)).toBe(false);
    expect(controller.aimAtFood(58, 50)).toBe(true);
    expect(model()).toMatchObject({ planned: 'apple', free: 20, count: 15 });
    controller.setCount(7);
    controller.form(model().count);
    expect(sent).toEqual([{ type: 'FormSquad', x: 50, z: 50, foodId: 4, preyId: null, count: 7 }]);
    expect(model().planned).toBeNull();
  });

  it('plans one to a bare place with the tool, and can be given up', () => {
    const { controller, sent, model } = setup();
    controller.arm();
    expect(model().armed).toBe(true);
    controller.aimAt(-30, 10);
    expect(model()).toMatchObject({ armed: false, planned: 'place' });
    controller.putAway();
    expect(model().planned).toBeNull();
    expect(sent).toEqual([]);
  });

  it('plans a hunt that follows the insect, with the odds of as many ants as would go', () => {
    const { answers, controller, presenter, sent, model } = setup();
    expect(controller.aimAtPrey(48)).toBe(true);
    expect(model()).toMatchObject({ planned: 'beetle', count: 10, odds: 'sure' });
    controller.setCount(4);
    expect(model().odds).toBe('few');
    answers.Prey = answers.Prey && { ...answers.Prey, x: -10 };
    expect(controller.draft).toMatchObject({ x: -10, z: 12, radiusMm: 25 });
    controller.form(4);
    expect(sent).toEqual([
      { type: 'FormSquad', x: -10, z: 12, foodId: null, preyId: 48, count: 4 },
    ]);
    answers.Prey = null;
    expect(controller.aimAtPrey(48)).toBe(false);
    presenter.refresh();
    expect(model()).toMatchObject({ planned: null, odds: null });
  });

  it('counts a soldier for two in the odds, and tells how many go (M8-01b)', () => {
    const { answers, controller, model } = setup();
    controller.aimAtPrey(48);
    controller.setCount(4);
    expect(model()).toMatchObject({ odds: 'few', soldiers: 0 });
    answers.Squads = { ...answers.Squads, huntSoldiers: 9 };
    controller.setCount(8);
    const eight = model();
    expect(eight.soldiers).toBe(8);
    answers.Squads = { ...answers.Squads, huntSoldiers: 0 };
    controller.setCount(16);
    expect(model()).toMatchObject({ odds: eight.odds, soldiers: 0 });
  });

  it('starts a hunt with as many as have a good chance, borrowed ones too (M8-15)', () => {
    const { answers, controller, model } = setup(3);
    answers.Squads = { ...answers.Squads, lendable: 12 };
    controller.aimAtPrey(48);
    expect(model()).toMatchObject({ free: 15, lendable: 12, count: 10, lent: 7, odds: 'sure' });
    controller.setCount(2);
    expect(model()).toMatchObject({ count: 2, lent: 0 });
    // Only a hunt borrows, and its number is its own: the food's plan starts at the player's.
    controller.aimAtFood(50, 50);
    expect(model()).toMatchObject({ free: 3, lendable: 0, count: 3, lent: 0 });
    // A soldier is worth two: with four of them six go.
    answers.Squads = { ...answers.Squads, huntSoldiers: 4 };
    controller.aimAtPrey(48);
    expect(model()).toMatchObject({ count: 6, soldiers: 4 });
  });

  it('never offers more ants than are free, and says when there can be no more squads', () => {
    const few = setup(3);
    few.controller.aimAtFood(50, 50);
    expect(few.model()).toMatchObject({ count: 3, full: false });
    const all = [1, 2, 3].map((slot) => ({ ...SQUAD, slot }));
    expect(setup(3, all).model().full).toBe(true);
  });
});

describe('commanding a squad', () => {
  it('sends the selected one to every place clicked, until it is let go', () => {
    const { controller, sent, model } = setup(20, [SQUAD, { ...SQUAD, slot: 2, members: [4] }]);
    expect(controller.squadOf(4)).toBe(2);
    expect(controller.sendTo(5, 5)).toBe(false);
    controller.select(2);
    expect(model().squads.map(({ selected }) => selected)).toEqual([false, true]);
    expect(controller.sendTo(-30, 10)).toBe(true);
    expect(controller.sendTo(52, 50)).toBe(true);
    expect(sent).toEqual([
      { type: 'SendSquad', slot: 2, x: -30, z: 10, foodId: null, preyId: null },
      { type: 'SendSquad', slot: 2, x: 50, z: 50, foodId: 4, preyId: null },
    ]);
    expect(controller.sendToPrey(48)).toBe(true);
    expect(sent.at(-1)).toMatchObject({ slot: 2, preyId: 48, foodId: null });
    controller.putAway();
    expect(controller.sendTo(5, 5)).toBe(false);
    expect(controller.sendToPrey(48)).toBe(false);
  });

  it('lets go of one that is no more', () => {
    const { controller, answers, sent } = setup(20, [SQUAD]);
    controller.select(1);
    answers.Squads = { ...answers.Squads, squads: [] };
    expect(controller.selected).toBeNull();
    expect(controller.sendTo(5, 5)).toBe(false);
    expect(sent).toEqual([]);
  });

  it('says what each does', () => {
    const doing = (over: Partial<SquadInfo>) =>
      setup(1, [{ ...SQUAD, ...over }]).model().squads[0]?.doing;
    expect(doing({})).toBe('going');
    expect(doing({ arrived: 3 })).toBe('guarding');
    expect(doing({ food: 'apple', arrived: 0 })).toBe('going');
    expect(doing({ food: 'apple' })).toBe('hauling');
    expect(doing({ arrived: 3, rest: 'night' })).toBe('night');
    expect(doing({ prey: 'nymph', arrived: 0 })).toBe('going');
    expect(doing({ prey: 'nymph' })).toBe('stalking');
    expect(doing({ prey: 'nymph', attacking: true })).toBe('fighting');
    const card = setup(1, [{ ...SQUAD, prey: 'nymph' }]).model().squads[0];
    expect(card).toMatchObject({ target: 'nymph', odds: 'few' });
  });

  it('tells what it carried most of, in mg and of the HUD meter (M5-02g)', () => {
    const carried = { sugarMg: 0, proteinMg: 21.04, waterMg: 8 };
    const { answers, presenter, model } = setup(1, [{ ...SQUAD, food: 'preyBeetle', carried }]);
    expect(model().squads[0]).toMatchObject({
      nutrient: 'protein',
      carriedMg: 21,
      carriedShare: 0,
    });
    const meter = (fullMg: number) => ({ fullMg });
    Object.assign(answers, {
      Needs: { protein: meter(500), sugar: meter(800), water: meter(300) },
    });
    presenter.refresh();
    expect(model().squads[0]).toMatchObject({ carriedMg: 21, carriedShare: 4.2 });
    const before = setup(1, [SQUAD]).model().squads[0];
    expect(before).toMatchObject({ nutrient: null, carriedMg: 0, carriedShare: 0 });
  });

  it('says it waits by food the store chambers have no room for, and which store', () => {
    const squad = { ...SQUAD, food: 'raspberry', foodMain: 'sugar' } as const;
    const { answers, presenter, model } = setup(1, [squad]);
    expect(model().squads[0]).toMatchObject({ doing: 'hauling', waitsFor: null });
    Object.assign(answers, { Chambers: { full: { sugar: true, protein: false } } });
    presenter.refresh();
    expect(model().squads[0]).toMatchObject({ doing: 'storeFull', waitsFor: 'sugar' });
    const fly = setup(1, [{ ...squad, food: 'insect', foodMain: 'protein' }]);
    Object.assign(fly.answers, { Chambers: { full: { sugar: true, protein: false } } });
    fly.presenter.refresh();
    expect(fly.model().squads[0]).toMatchObject({ doing: 'hauling', waitsFor: null });
  });

  it('keeps the cards while nothing changes', () => {
    const { answers, presenter, model } = setup(1, [SQUAD]);
    const before = model().squads;
    answers.Squads = { ...answers.Squads, squads: [{ ...SQUAD }] };
    presenter.refresh();
    expect(model().squads).toBe(before);
  });
});

describe('the squads’ news', () => {
  it('tells how one ended for a while, then goes quiet', () => {
    const { answers, emit, presenter, model } = setup();
    emit({ type: 'SquadEnded', slot: 2, reason: 'done', loads: 12 });
    expect(model().ended).toEqual({ slot: 2, reason: 'done', loads: 12 });
    answers.Time.wallMs = 15_000;
    presenter.refresh();
    expect(model().ended).toBeNull();
  });

  it('tells how a hunt ended and what it cost, until the next plan', () => {
    const { emit, controller, model } = setup();
    emit({ type: 'HuntEnded', slot: 1, prey: 'beetle', outcome: 'escaped', lost: 2 });
    expect(model().hunt).toEqual({ slot: 1, prey: 'beetle', outcome: 'escaped', lost: 2 });
    controller.arm();
    expect(model().hunt).toBeNull();
  });

  it('says why an order was refused, until the next plan', () => {
    const { emit, controller, model } = setup();
    emit({ type: 'CommandRejected', command: 'SendSquad', reason: 'avoided' } as DomainEvent);
    expect(model().rejection).toBe('avoided');
    controller.aimAtFood(50, 50);
    expect(model().rejection).toBeNull();
  });
});

describe('a hunt on the squad’s card', () => {
  const stageOf = (changes: Partial<SquadInfo>) => {
    const { model } = setup(20, [{ ...SQUAD, prey: 'beetle', preyId: 48, vigour: 1, ...changes }]);
    return model().squads[0];
  };

  it('goes from the way there to the meat carried home', () => {
    expect(stageOf({ arrived: 0 })?.stage).toBe('going');
    expect(stageOf({ arrived: 1 })?.stage).toBe('stalking');
    const fight = stageOf({ attacking: true, vigour: 0.414, lost: 2 });
    expect(fight).toMatchObject({ stage: 'fighting', strength: 42, lost: 2 });
    const meat = { prey: null, preyId: null, vigour: null, food: 'preyBeetle' } as const;
    expect(stageOf({ ...meat, arrived: 0 })).toMatchObject({ stage: 'hauling', strength: null });
  });

  it('has no stage in the nest, for other food, or at a bare place', () => {
    expect(stageOf({ rest: 'weather' })?.stage).toBeNull();
    const none = { prey: null, preyId: null, vigour: null };
    expect(stageOf({ ...none, food: 'apple' })?.stage).toBeNull();
    expect(stageOf(none)?.stage).toBeNull();
  });
});
