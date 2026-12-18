import { FeedbackFeed } from '@app/scene/FeedbackFeed';
import type { SimulationPort } from '@application/SimulationPort';
import type { DomainEvent } from '@domain/core/DomainEvent';
import { describe, expect, it } from 'vitest';

function setup(calm = { on: false }) {
  const listeners = new Map<string, (event: DomainEvent) => void>();
  const on = ((type: string, handler: (event: DomainEvent) => void) => {
    listeners.set(type, handler);
    return () => void listeners.delete(type);
  }) as SimulationPort['on'];
  const feed = new FeedbackFeed({
    on,
    food: () => ({ version: 1, items: [{ id: 4, x: 12, z: -3 }] }) as never,
    trails: () => ({ waiting: false, trails: [{ slot: 2, points: [0, 0, 9, 9] }] }) as never,
    calm: () => calm.on,
  });
  const emit = (event: unknown) =>
    listeners.get((event as DomainEvent).type)?.(event as DomainEvent);
  return { feed, emit, listeners };
}

describe('FeedbackFeed (M5-02)', () => {
  it('queues the hatching, the found food, the dug chamber and the laid trail with their places', () => {
    const { feed, emit } = setup();
    emit({ type: 'AntHatched', antId: 7 });
    emit({ type: 'FoodFound', id: 4, kind: 'seeds' });
    emit({ type: 'FoodFound', id: 99, kind: 'seeds' });
    emit({ type: 'DigMarkDone', purpose: 'brood', x: 20, y: 30.5 });
    emit({ type: 'TrailLaid', slot: 2 });
    expect(feed.take()).toEqual([
      { kind: 'hatch', antId: 7 },
      { kind: 'food', x: 12, z: -3 },
      { kind: 'chamber', x: 20, y: 30.5 },
      { kind: 'trail', points: [0, 0, 9, 9] },
    ]);
    expect(feed.take()).toBe(feed.take());
    expect(feed.take()).toHaveLength(0);
  });

  it('queues nothing while the player asks for calm, and keeps a burst short', () => {
    const calm = { on: true };
    const { feed, emit } = setup(calm);
    emit({ type: 'AntHatched', antId: 7 });
    expect(feed.calm).toBe(true);
    expect(feed.take()).toHaveLength(0);
    calm.on = false;
    for (let i = 0; i < 100; i++) emit({ type: 'AntHatched', antId: i });
    expect(feed.take().length).toBeLessThan(100);
  });

  it('stops listening when disposed', () => {
    const { feed, listeners } = setup();
    feed.dispose();
    expect(listeners.size).toBe(0);
  });
});
