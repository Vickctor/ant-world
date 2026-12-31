import { BeastPresenter, type BeastRules } from '@application/presenters/BeastPresenter';
import type { DomainEvent } from '@domain/core/DomainEvent';
import { describe, expect, it } from 'vitest';

const RULES: BeastRules = {
  ...{ toldMs: 8_000, markMm: 30, mostMarks: 5, mostSquads: 3 },
  ...{ squadAnts: 15, fewest: 3, nearMm: 90 },
};
const PIT = {
  ...{ id: 1, kind: 'antlion', x: 150, z: 0, known: true, dug: 1 },
  ...{ tries: 0, caught: 0, avoided: false },
};

function setup() {
  const answers: Record<string, unknown> = {
    Beasts: { ambushes: [PIT], ladybird: null },
    Time: { wallMs: 0 },
    Marks: { marks: [] },
    Squads: { squads: [], posts: [], free: 20 },
  };
  const heard = new Map<string, (event: DomainEvent) => void>();
  const sent: object[] = [];
  const port = {
    query: ({ type }: { type: string }) => answers[type] ?? null,
    on: (type: string, handler: (event: DomainEvent) => void) => {
      heard.set(type, handler);
      return () => heard.delete(type);
    },
    send: (command: object) => void sent.push(command),
  };
  const quiet = { busy: false, notesOn: true };
  const presenter = new BeastPresenter(port as never, RULES, quiet as never);
  const model = () => {
    presenter.refresh();
    return presenter.getSnapshot();
  };
  const emit = (event: object) => heard.get((event as DomainEvent).type)?.(event as DomainEvent);
  return { answers, presenter, model, emit, sent, quiet };
}

describe('BeastPresenter (MV-04)', () => {
  it('shows a known pit nothing leads round, and marks it', () => {
    const { answers, presenter, model, sent } = setup();
    expect(model().ambush).toMatchObject({ kind: 'antlion', caught: 0, canAvoid: true });
    presenter.avoid();
    expect(sent).toEqual([{ type: 'MarkSurface', kind: 'avoid', x: 150, z: 0, radiusMm: 30 }]);
    answers.Beasts = { ambushes: [{ ...PIT, avoided: true }], ladybird: null };
    expect(model().ambush).toBeNull();
  });

  it('says nothing of one the colony does not know, and keeps quiet when told to', () => {
    const { answers, model, quiet } = setup();
    answers.Beasts = { ambushes: [{ ...PIT, known: false }], ladybird: null };
    expect(model().ambush).toBeNull();
    answers.Beasts = { ambushes: [PIT], ladybird: null };
    quiet.busy = true;
    expect(model().ambush).toBeNull();
  });

  it('puts one card away, and still shows the next', () => {
    const { answers, presenter, model } = setup();
    model();
    presenter.dismissAmbush();
    expect(model().ambush).toBeNull();
    answers.Beasts = { ambushes: [PIT, { ...PIT, id: 2 }], ladybird: null };
    expect(model().ambush?.id).toBe(2);
  });

  it('offers no mark when all are used, and no squad with nobody free', () => {
    const { answers, model } = setup();
    answers.Marks = { marks: [1, 2, 3, 4, 5] };
    answers.Squads = { squads: [], posts: [], free: 2 };
    answers.Beasts = { ambushes: [PIT], ladybird: { id: 4, plant: 0, x: 0, z: 0, eaten: 2 } };
    expect(model().ambush?.canAvoid).toBe(false);
    expect(model().ladybird).toEqual({ eaten: 2, canSend: false });
  });

  it('sends a squad to the ladybird, whose card then goes', () => {
    const { answers, presenter, model, sent } = setup();
    answers.Beasts = { ambushes: [], ladybird: { id: 4, plant: 0, x: 40, z: 9, eaten: 0 } };
    expect(model().ladybird?.canSend).toBe(true);
    presenter.sendSquad();
    expect(sent).toEqual([
      { type: 'FormSquad', x: 40, z: 9, count: 15, foodId: null, preyId: null },
    ]);
    answers.Squads = { squads: [{ x: 40, z: 9 }], posts: [], free: 5 };
    expect(model().ladybird).toBeNull();
  });

  it('tells how it ended, but not of a pit nobody knew', () => {
    const { model, emit } = setup();
    emit({ type: 'AmbushGone', id: 9, kind: 'antlion', caught: 0, known: false, killed: true });
    expect(model().news).toBeNull();
    emit({ type: 'LadybirdLeft', id: 4, plant: 0, eaten: 3, driven: true });
    expect(model().news).toEqual({ of: 'ladybird', eaten: 3, driven: true });
  });
});
