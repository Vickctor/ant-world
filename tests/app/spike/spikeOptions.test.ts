import { parseSpikeOptions, SPIKE_DEFAULTS, spikeQuery } from '@app/spike/spikeOptions';
import { describe, expect, it } from 'vitest';

describe('parseSpikeOptions', () => {
  it('ignores URLs without the crowd spike', () => {
    expect(parseSpikeOptions('')).toBeNull();
    expect(parseSpikeOptions('?debug')).toBeNull();
    expect(parseSpikeOptions('?spike=voxel')).toBeNull();
  });

  it('uses the defaults for the bare route', () => {
    expect(parseSpikeOptions('?spike=crowd')).toEqual(SPIKE_DEFAULTS);
  });

  it('reads every option', () => {
    expect(
      parseSpikeOptions(
        '?spike=crowd&n=1000&backend=webgl2&host=r3f&soil=5000&freeze&seed=42&repeat=8',
      ),
    ).toEqual({
      ants: 1000,
      backend: 'webgl2',
      host: 'r3f',
      soilTriangles: 5000,
      freeze: true,
      seed: 42,
      repeat: 8,
    });
  });

  it.each([
    'n=0',
    'n=99999',
    'n=-5',
    'n=3.5',
    'n=abc',
    'backend=vulkan',
    'host=vue',
    'soil=10',
    'repeat=0',
    'repeat=1000',
  ])('falls back to the default for %s', (query) => {
    expect(parseSpikeOptions(`?spike=crowd&${query}`)).toEqual(SPIKE_DEFAULTS);
  });

  it('round-trips through spikeQuery', () => {
    const options = parseSpikeOptions('?spike=crowd&n=1000&backend=webgl2&host=r3f&seed=7&freeze');
    expect(options).not.toBeNull();
    if (options) expect(parseSpikeOptions(spikeQuery(options))).toEqual(options);
    expect(parseSpikeOptions(spikeQuery(SPIKE_DEFAULTS))).toEqual(SPIKE_DEFAULTS);
  });
});
