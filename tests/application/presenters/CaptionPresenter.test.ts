import { HEARD_EVENTS } from '@application/audio/cues';
import { CaptionPresenter } from '@application/presenters/CaptionPresenter';
import type { SimulationPort } from '@application/SimulationPort';
import { HU_CAPTIONS } from '@ui/i18n/huReading';
import { describe, expect, it } from 'vitest';

function setup(captions = true) {
  const world = { wallMs: 0, settings: { captions } };
  const heard = new Map<string, () => void>();
  const port = {
    query: () => ({ wallMs: world.wallMs }),
    on: (type: string, handler: () => void) => {
      heard.set(type, handler);
      return () => undefined;
    },
  } as unknown as SimulationPort;
  const presenter = new CaptionPresenter(port, 5_000, world.settings);
  const now = () => {
    presenter.refresh();
    return presenter.getSnapshot();
  };
  return { world, now, emit: (type: string) => heard.get(type)?.() };
}

describe('the sounds’ captions (M11-03)', () => {
  it('has words for every sound', () => {
    expect(Object.keys(HU_CAPTIONS.of).sort()).toEqual([...HEARD_EVENTS].sort());
  });

  it('tells of a sound for a while, and only where the player asked for it', () => {
    const { world, now, emit } = setup();
    emit('FoodFound');
    expect(now()).toEqual({ heard: 'FoodFound', danger: false });
    world.settings.captions = false;
    expect(now().heard).toBeNull();
    world.settings.captions = true;
    world.wallMs = 5_000;
    expect(now().heard).toBeNull();
  });

  it('does not let a success put a danger out', () => {
    const { now, emit } = setup();
    emit('FoodFound');
    emit('SpiderCame');
    emit('FoodFound');
    expect(now()).toEqual({ heard: 'SpiderCame', danger: true });
  });
});
