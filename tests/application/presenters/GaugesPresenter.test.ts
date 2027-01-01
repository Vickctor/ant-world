import { GaugesPresenter } from '@application/presenters/GaugesPresenter';
import type { GaugesInfo } from '@application/queries/gaugeAnswers';
import { describe, expect, it } from 'vitest';
import { fakePort } from '../../support/fakePort';
import { outsideSplit } from '../../support/shares';

const fine = (kind: string) => ({ kind, level: 'fine', since: 0, worse: false });

function gauges(version: number, changed: Record<string, [string, number, boolean]>): GaugesInfo {
  const kinds = ['sugar', 'protein', 'water', 'humidity', 'cleanliness'];
  return {
    version,
    gauges: kinds.map((kind) => {
      const c = changed[kind];
      return c ? { kind, level: c[0], since: c[1], worse: c[2] } : fine(kind);
    }),
  } as GaugesInfo;
}

function world(info: GaugesInfo | null) {
  return {
    Gauges: info,
    Time: { worldMs: 10_000 },
    Game: { difficulty: 'normal' },
    Chronicle: { series: [], today: { day: 1, hatched: 0, departed: 0, foods: 0, rainMinutes: 0 } },
    Directives: { shares: outsideSplit(40, 40, 20) },
  };
}

describe('GaugesPresenter', () => {
  it('shows nothing before the gauges were read', () => {
    const presenter = new GaugesPresenter(fakePort(world(null)), { simpleWords: false });
    presenter.refresh();
    expect(presenter.getSnapshot()).toMatchObject({ notes: [], news: null });
  });

  it('puts a dot and the news on a worse level, until its bubble is opened', () => {
    const answers = world(
      gauges(2, { protein: ['trouble', 5_000, true], water: ['watch', 4_000, true] }),
    );
    const presenter = new GaugesPresenter(fakePort(answers), { simpleWords: false });
    presenter.refresh();
    const model = presenter.getSnapshot();
    expect(model.notes.filter((n) => n.dot).map((n) => n.kind)).toEqual(['protein', 'water']);
    expect(model.news).toEqual({ kind: 'protein', level: 'trouble' });
    const protein = model.notes[1];
    expect(protein?.causes).toContainEqual({ cause: 'noFood', certain: false });
    expect(protein?.advice).toEqual(['raiseForage', 'gatherMark', 'squad']);
    // A fine gauge tells what the player can do as well (MS-01d), but no cause.
    const clean = model.notes[4];
    expect(clean).toMatchObject({ level: 'fine', causes: [], advice: ['raiseClean'] });
    presenter.open('protein');
    expect(presenter.getSnapshot().news).toEqual({ kind: 'water', level: 'watch' });
    presenter.open('water');
    expect(presenter.getSnapshot().news).toBeNull();
  });

  it('brings no news for a level found at load, or a better one, and keeps its model while nothing changed', () => {
    const answers = world(
      gauges(1, { sugar: ['urgent', 0, false], water: ['watch', 3_000, false] }),
    );
    const presenter = new GaugesPresenter(fakePort(answers), { simpleWords: false });
    presenter.refresh();
    const first = presenter.getSnapshot();
    expect(first.news).toBeNull();
    expect(first.notes.some((n) => n.dot)).toBe(false);
    presenter.refresh();
    expect(presenter.getSnapshot()).toBe(first);
  });
});
