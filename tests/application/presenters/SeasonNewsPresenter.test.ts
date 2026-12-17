import { SeasonNewsPresenter } from '@application/presenters/SeasonNewsPresenter';
import type { SimulationPort } from '@application/SimulationPort';
import type { DomainEvent } from '@domain/core/DomainEvent';
import { describe, expect, it } from 'vitest';
import { fakePort } from '../../support/fakePort';

function setup() {
  const answers = { Time: { wallMs: 0 } };
  const listeners = new Map<string, (event: DomainEvent) => void>();
  const port = {
    ...fakePort(answers),
    on: (type: string, listener: (event: DomainEvent) => void) => {
      listeners.set(type, listener);
      return () => void listeners.delete(type);
    },
  } as unknown as SimulationPort;
  const news = new SeasonNewsPresenter(port, 45_000);
  const model = () => {
    news.refresh();
    return news.getSnapshot();
  };
  const emit = (event: DomainEvent) => listeners.get(event.type)?.(event);
  return { answers, news, model, emit, listeners };
}

describe('SeasonNewsPresenter (M4-02b)', () => {
  it('tells of the winter’s start for a while, but not of a move to another chamber', () => {
    const { answers, model, emit } = setup();
    emit({ type: 'WinterBegan', zone: 1, moved: true });
    expect(model().news).toBeNull();
    emit({ type: 'WinterBegan', zone: 1, moved: false });
    expect(model().news?.kind).toBe('winterBegan');
    answers.Time.wallMs = 45_000;
    expect(model().news).toBeNull();
  });

  it('tells several plants’ eggs once, and the hatching after', () => {
    const { model, emit } = setup();
    emit({ type: 'AphidEggsLaid', plant: 0, eggs: 20 });
    const first = model().news;
    emit({ type: 'AphidEggsLaid', plant: 1, eggs: 8 });
    expect(model().news).toBe(first);
    emit({ type: 'AphidsHatched', plant: 0, count: 10 });
    expect(model().news?.kind).toBe('aphidsHatched');
  });

  it('puts the line away, and stops listening when disposed', () => {
    const { news, model, emit, listeners } = setup();
    emit({ type: 'WinterEnded' });
    news.dismiss();
    expect(model().news).toBeNull();
    news.dispose();
    expect(listeners.size).toBe(0);
  });
});
