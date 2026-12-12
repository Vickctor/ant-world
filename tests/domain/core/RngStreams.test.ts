import { RngStreams } from '@domain/core/RngStreams';
import { SeededRng } from '@domain/core/SeededRng';
import { StateHasher } from '@domain/core/StateHasher';
import { describe, expect, it } from 'vitest';

const hashOf = (streams: RngStreams) => new StateHasher().add(streams).digest();

describe('RngStreams', () => {
  it('returns the same stream object for a name', () => {
    const streams = new RngStreams(new SeededRng(1));
    expect(streams.stream('npc')).toBe(streams.stream('npc'));
  });

  it('does not depend on the order streams are first used in', () => {
    const a = new RngStreams(new SeededRng(1));
    const b = new RngStreams(new SeededRng(1));
    a.stream('npc');
    a.stream('names');
    b.stream('names');
    b.stream('npc');
    expect(a.stream('npc').float()).toBe(b.stream('npc').float());
    expect(hashOf(a)).toBe(hashOf(b));
    expect(Object.keys(a.states())).toEqual(['names', 'npc']);
  });

  it('restores every stream from saved states', () => {
    const original = new RngStreams(new SeededRng(3));
    original.stream('npc').float();
    original.stream('names').int(100);
    const saved = original.states();
    const next = original.stream('npc').float();

    const restored = new RngStreams(new SeededRng(3));
    restored.restore(saved);
    expect(restored.states()).toEqual(saved);
    expect(restored.stream('npc').float()).toBe(next);
  });

  it('changes its hash when any stream advances', () => {
    const streams = new RngStreams(new SeededRng(3));
    streams.stream('npc');
    const before = hashOf(streams);
    streams.stream('npc').float();
    expect(hashOf(streams)).not.toBe(before);
  });
});
