import { StateHasher } from '@domain/core/StateHasher';
import { PROGRESS_COMMAND_HANDLERS } from '@domain/progress/progressCommandHandlers';
import { SightingLog } from '@domain/progress/SightingLog';
import { describe, expect, it } from 'vitest';
import { createTestSimulation } from '../../support/testSimulation';

const hash = (log: SightingLog) => {
  const hasher = new StateHasher();
  log.hashInto(hasher);
  return hasher.digest();
};

describe('SightingLog (MV-06)', () => {
  it('keeps each animal once, by its first minute, and what was read', () => {
    const log = new SightingLog();
    log.make('robin', 90_500);
    log.make('robin', 900_000);
    log.make('webCatch', 120_000);
    expect(log.made).toEqual([
      { id: 'robin', worldMs: 60_000 },
      { id: 'webCatch', worldMs: 120_000 },
    ]);
    expect([log.has('robin'), log.has('toad'), log.unseen]).toEqual([true, false, 2]);
    log.see();
    expect(log.unseen).toBe(0);
    expect(new SightingLog(log.data()).data()).toEqual(log.data());
  });

  it('tells its states apart, and refuses a broken one', () => {
    const [one, other] = [new SightingLog(), new SightingLog()];
    one.make('toad', 0);
    expect(hash(one)).not.toBe(hash(other));
    const toad = { id: 'toad', worldMs: 0 } as const;
    expect(() => new SightingLog({ made: [toad, toad], seen: 0 })).toThrow(RangeError);
    expect(() => new SightingLog({ made: [toad], seen: 2 })).toThrow(RangeError);
  });

  it('is written by the commands, and only by what is new', () => {
    const { state: bare, sink } = createTestSimulation();
    const state = { ...bare, sightings: new SightingLog() };
    const { NoteSighting, SeeSightings } = PROGRESS_COMMAND_HANDLERS;
    const note = { type: 'NoteSighting', id: 'hedgehog' } as const;
    const see = { type: 'SeeSightings' } as const;
    expect(NoteSighting.validate(bare, note)).toBe('no-change');
    expect(SeeSightings.validate(state, see)).toBe('no-change');
    expect(NoteSighting.validate(state, note)).toBeNull();
    NoteSighting.apply(state, note, sink);
    expect(state.sightings.has('hedgehog')).toBe(true);
    expect(NoteSighting.validate(state, note)).toBe('no-change');
    expect(SeeSightings.validate(state, see)).toBeNull();
    SeeSightings.apply(state, see, sink);
    expect(state.sightings.unseen).toBe(0);
  });
});
