import type { ChambersInfo } from '@application/chamberInfo';
import type { DigMarkInfo } from '@application/diggingInfo';
import { ChamberSuggestionPresenter } from '@application/presenters/ChamberSuggestionPresenter';
import type { SimulationPort } from '@application/SimulationPort';
import { describe, expect, it } from 'vitest';

const ROOM = 100;
const RULES = { clearsBelow: { brood: 0.6, store: 0.85 }, maxMarks: 3 };

/** A nest with room for 100 young, 100 mg sugar and 100 mg protein. */
function setup() {
  const now = {
    young: 0,
    room: ROOM,
    sugar: 0,
    protein: 0,
    marks: [] as DigMarkInfo[],
    plenty: false,
    busy: false,
  };
  const chambers = () =>
    ({
      chambers: [
        {
          food: {
            sugar: { mg: now.sugar, roomMg: ROOM },
            protein: { mg: now.protein, roomMg: ROOM },
          },
        },
        { food: null },
      ],
      young: now.young,
      youngRoom: now.room,
      plenty: now.plenty,
      crowded: now.young > now.room * 0.7,
      full: { sugar: now.sugar >= 95, protein: now.protein >= 95 },
    }) as unknown as ChambersInfo;
  const port = {
    query: ({ type }: { type: string }) =>
      type === 'Chambers' ? chambers() : { version: 0, marks: now.marks, moundMm3: 0, pellets: 0 },
  } as unknown as SimulationPort;
  const presenter = new ChamberSuggestionPresenter(port, RULES, now);
  const shown = (change: Partial<typeof now> = {}) => {
    Object.assign(now, change);
    presenter.refresh();
    return presenter.getSnapshot().suggestion?.reason ?? null;
  };
  return { presenter, shown };
}

const mark = (purpose: DigMarkInfo['purpose'], upgrade: DigMarkInfo['upgrade'] = null) =>
  ({ id: 1, purpose, upgrade }) as DigMarkInfo;

describe('the suggestion of a new chamber', () => {
  it('comes when the young get crowded, and holds until they clearly have room', () => {
    const { shown } = setup();
    expect(shown({ young: 70 })).toBeNull();
    expect(shown({ young: 71 })).toBe('brood');
    expect(shown({ young: 65 })).toBe('brood');
    expect(shown({ young: 59 })).toBeNull();
    expect(shown({ young: 65 })).toBeNull();
  });

  it('comes when the store is full of a food, after the young', () => {
    const { presenter, shown } = setup();
    expect(shown({ protein: 96 })).toBe('protein');
    expect(presenter.getSnapshot().suggestion?.purpose).toBe('store');
    expect(shown({ young: 80 })).toBe('brood');
    expect(shown({ young: 0, protein: 90 })).toBe('protein');
    expect(shown({ protein: 80 })).toBeNull();
  });

  it('leaves a store full of sugar alone while the colony thrives on it (M8-25)', () => {
    const { shown } = setup();
    expect(shown({ sugar: 96, plenty: true })).toBeNull();
    expect(shown({ plenty: false })).toBe('sugar');
    expect(shown({ plenty: true })).toBeNull();
    expect(shown({ protein: 96 })).toBe('protein');
  });

  it('goes once the player marks such a chamber, and the sun chamber is not one', () => {
    const { shown } = setup();
    expect(shown({ young: 80, marks: [mark('store')] })).toBe('brood');
    expect(shown({ marks: [mark('brood', 'sunChamber')] })).toBe('brood');
    expect(shown({ marks: [mark('brood')] })).toBeNull();
  });

  it('does not come back when the dug chamber gives enough room, but does when it is too little', () => {
    const { shown } = setup();
    expect(shown({ young: 90 })).toBe('brood');
    shown({ marks: [mark('brood')] });
    // 90 of 140: between the two lines, yet no longer short.
    expect(shown({ marks: [], room: 140 })).toBeNull();
    expect(shown()).toBeNull();
    expect(shown({ young: 130 })).toBe('brood');
    shown({ marks: [mark('brood')] });
    expect(shown({ marks: [], room: 150 })).toBe('brood');
  });

  it('once put away, comes again only after the room had freed up', () => {
    const { presenter, shown } = setup();
    shown({ sugar: 96, protein: 96 });
    presenter.dismiss();
    // The store as a whole: not right away for the other food.
    expect(shown()).toBeNull();
    expect(shown({ sugar: 90 })).toBeNull();
    expect(shown({ sugar: 96 })).toBeNull();
    expect(shown({ young: 80 })).toBe('brood');
    expect(shown({ young: 0, sugar: 50 })).toBeNull();
    expect(shown({ sugar: 96 })).toBe('sugar');
  });

  it('keeps still while an absence is told, and with no mark left to make', () => {
    const { shown } = setup();
    expect(shown({ young: 80, busy: true })).toBeNull();
    expect(shown({ busy: false })).toBe('brood');
    expect(shown({ marks: [mark('store'), mark('store'), mark('store')] })).toBeNull();
  });
});
