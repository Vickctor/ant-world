import { parseSpikeOptions, SPIKE_DEFAULTS, spikeQuery } from '@app/spike/spikeOptions';
import { describe, expect, it } from 'vitest';

describe('parseSpikeOptions', () => {
  it('ignores URLs without the garden spike', () => {
    expect(parseSpikeOptions('')).toBeNull();
    expect(parseSpikeOptions('?debug')).toBeNull();
    expect(parseSpikeOptions('?spike=crowd')).toBeNull();
  });

  it('uses the defaults for the bare route', () => {
    expect(parseSpikeOptions('?spike=garden')).toEqual(SPIKE_DEFAULTS);
  });

  it('reads every option', () => {
    expect(
      parseSpikeOptions(
        '?spike=garden&n=1000&backend=webgl2&view=slice&grass=high&cam=close&outside=25&freeze&orbit&seed=42&repeat=8&size=2000&region=25',
      ),
    ).toEqual({
      ants: 1000,
      backend: 'webgl2',
      view: 'slice',
      grass: 'high',
      camera: 'close',
      outside: 0.25,
      freeze: true,
      orbit: true,
      seed: 42,
      repeat: 8,
      sizeCm: 2000,
      regionMm: 250,
    });
  });

  it.each([
    'n=0',
    'n=99999',
    'n=-5',
    'n=3.5',
    'n=abc',
    'backend=vulkan',
    'view=farm',
    'grass=jungle',
    'cam=drone',
    'outside=101',
    'outside=-1',
    'repeat=0',
    'repeat=1000',
    'size=150',
    'size=x',
    'region=30',
    'region=500',
  ])('falls back to the default for %s', (query) => {
    expect(parseSpikeOptions(`?spike=garden&${query}`)).toEqual(SPIKE_DEFAULTS);
  });

  it('round-trips through spikeQuery', () => {
    const options = parseSpikeOptions(
      '?spike=garden&n=1000&backend=webgl2&grass=off&cam=close&view=slice&outside=0&seed=7&freeze&orbit&size=100&region=100',
    );
    expect(options).not.toBeNull();
    if (options) expect(parseSpikeOptions(spikeQuery(options))).toEqual(options);
    expect(parseSpikeOptions(spikeQuery(SPIKE_DEFAULTS))).toEqual(SPIKE_DEFAULTS);
  });
});
