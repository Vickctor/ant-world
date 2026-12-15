import { chronicleDays } from '@application/presenters/ChroniclePresenter';
import type { ChronicleEntry } from '@domain/journal/ChronicleEntry';
import { describe, expect, it } from 'vitest';

const line = (day: number, kind: ChronicleEntry['kind']): ChronicleEntry => ({
  kind,
  category: 'garden',
  worldMs: day * 86_400_000,
  day,
  antId: null,
  name: null,
  param: null,
  count: null,
});

describe('chronicleDays', () => {
  it('groups the lines by garden day, newest day first, with the day’s hidden lines', () => {
    const days = chronicleDays({
      entries: [line(1, 'rain'), line(1, 'aphids'), line(3, 'heat')],
      hidden: [{ day: 1, count: 2 }],
      series: [],
      today: null,
    });
    expect(days.map((d) => [d.day, d.lines.map((l) => l.kind), d.hidden])).toEqual([
      [3, ['heat'], 0],
      [1, ['rain', 'aphids'], 2],
    ]);
    expect(days[1]?.lines.map((l) => l.key)).toEqual([0, 1]);
  });

  it('has no days without lines', () => {
    expect(chronicleDays({ entries: [], hidden: [], series: [], today: null })).toEqual([]);
  });
});
