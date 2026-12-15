import type { ChronicleEntry, ChronicleKind } from '@domain/journal/ChronicleEntry';
import { ChronicleLog } from '@domain/journal/ChronicleLog';
import { describe, expect, it } from 'vitest';

function line(kind: ChronicleKind, day: number, minute = 0, param: string | null = null) {
  return {
    kind,
    category: 'garden',
    worldMs: day * 86_400_000 + minute * 60_000,
    day,
    antId: null,
    name: null,
    param,
    count: null,
  } satisfies ChronicleEntry;
}

describe('ChronicleLog', () => {
  it('keeps the lines in their order, at most five a garden day', () => {
    const log = new ChronicleLog(5);
    for (let m = 0; m < 5; m++) log.add(line('rain', 1, m));
    log.add(line('aphids', 2, 0));
    expect(log.entries.map((e) => e.day)).toEqual([1, 1, 1, 1, 1, 2]);
    expect(log.hidden).toEqual([]);
  });

  it('lets the least important line of a full day give way, and counts what was left out', () => {
    const log = new ChronicleLog(3);
    log.add(line('aphids', 1, 0));
    log.add(line('rain', 1, 1));
    log.add(line('aphids', 1, 2));
    // A farewell is more important than both: the later aphids line gives way.
    log.add(line('farewell', 1, 3));
    expect(log.entries.map((e) => e.kind)).toEqual(['aphids', 'rain', 'farewell']);
    // Another aphids line is the least important of all: it is only counted.
    log.add(line('aphids', 1, 4));
    expect(log.entries.map((e) => e.kind)).toEqual(['aphids', 'rain', 'farewell']);
    expect(log.hidden).toEqual([{ day: 1, count: 2 }]);
    log.add(line('aphids', 2, 0));
    expect(log.hidden).toEqual([{ day: 1, count: 2 }]);
  });

  it("tells whether the day already has a kind's line", () => {
    const log = new ChronicleLog(5);
    log.add(line('feast', 1, 0, 'apple'));
    expect(log.tells(1, 'feast', 'apple')).toBe(true);
    expect(log.tells(1, 'feast', 'biscuit')).toBe(false);
    expect(log.tells(2, 'feast', 'apple')).toBe(false);
  });

  it('grows its version with every line, for the port to see a change', () => {
    const log = new ChronicleLog(1);
    const before = log.version;
    log.add(line('rain', 1));
    log.add(line('rain', 1, 1));
    expect(log.version).toBe(before + 2);
  });
});
