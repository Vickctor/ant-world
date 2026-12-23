import { parseViewerOptions } from '@app/viewer/viewerOptions';
import { resolveCreature, resolveSlots } from '@app/viewer/viewerSlots';
import { describe, expect, it } from 'vitest';

describe('parseViewerOptions', () => {
  it('is null outside the viewer', () => {
    expect(parseViewerOptions('')).toBeNull();
    expect(parseViewerOptions('?debug&spike=garden')).toBeNull();
  });

  it('defaults to the props on WebGPU with the close camera', () => {
    expect(parseViewerOptions('?viewer')).toEqual({
      target: 'props',
      backend: 'webgpu',
      camera: 'close',
      blueGround: false,
    });
  });

  it('reads the target, the backend and the camera', () => {
    expect(parseViewerOptions('?viewer=pebble&backend=webgl2&cam=game&ground=blue')).toEqual({
      target: 'pebble',
      backend: 'webgl2',
      camera: 'game',
      blueGround: true,
    });
    expect(parseViewerOptions('?viewer=props&backend=metal&cam=drone')).toEqual({
      target: 'props',
      backend: 'webgpu',
      camera: 'close',
      blueGround: false,
    });
  });
});

describe('resolveSlots', () => {
  const catalog = {
    groups: { food: ['seed', 'grain_tex', 'apple'], tex: ['grain_tex'] },
    kinds: { seed: 'prop', apple: 'prop', grain_tex: 'texture' },
  };

  it('shows the props of a group side by side, at the chosen detail', () => {
    expect(resolveSlots('food', catalog)).toEqual([
      { id: 'seed', fixedLod: null },
      { id: 'apple', fixedLod: null },
    ]);
  });

  it('shows one prop at every level of detail', () => {
    expect(resolveSlots('apple', catalog)).toEqual([
      { id: 'apple', fixedLod: 0 },
      { id: 'apple', fixedLod: 1 },
      { id: 'apple', fixedLod: 2 },
    ]);
  });

  it('shows nothing for textures, prop-less groups and unknown names', () => {
    expect(resolveSlots('grain_tex', catalog)).toEqual([]);
    expect(resolveSlots('tex', catalog)).toEqual([]);
    expect(resolveSlots('unicorn', catalog)).toEqual([]);
  });

  it('knows the generated props', () => {
    expect(resolveSlots('props').map((slot) => slot.id)).toEqual([
      'honeydew_drop',
      'dead_insect',
      'biscuit_crumb',
      'seeds',
      'apple_slice',
      'soil_pellet',
      'waste',
      'pebble',
      'puddle',
    ]);
  });
});

describe('resolveCreature', () => {
  const catalog = {
    groups: { bugs: ['beetle'], food: ['seed'] },
    kinds: { beetle: 'creature', seed: 'prop' },
  };

  it('finds a rigged model by id or by its recipe', () => {
    expect(resolveCreature('beetle', catalog)).toBe('beetle');
    expect(resolveCreature('bugs', catalog)).toBe('beetle');
  });

  it('is null for props, prop groups and unknown names', () => {
    expect(resolveCreature('seed', catalog)).toBeNull();
    expect(resolveCreature('food', catalog)).toBeNull();
    expect(resolveCreature('unicorn', catalog)).toBeNull();
  });

  it('knows the generated worker ant, which shows no prop slots', () => {
    expect(resolveCreature('ant_worker')).toBe('ant_worker');
    expect(resolveSlots('ant_worker')).toEqual([]);
  });
});
