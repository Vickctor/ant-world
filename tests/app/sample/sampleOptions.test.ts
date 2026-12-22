import { parseSampleOptions } from '@app/sample/sampleOptions';
import { describe, expect, it } from 'vitest';

describe('parseSampleOptions', () => {
  it('is null outside the sample', () => {
    expect(parseSampleOptions('')).toBeNull();
    expect(parseSampleOptions('?viewer=props')).toBeNull();
  });

  it('defaults to the whole section at medium quality on WebGPU, running', () => {
    expect(parseSampleOptions('?sample=realistic')).toEqual({
      view: 'section',
      quality: 'medium',
      backend: 'webgpu',
      freeze: null,
      repeat: 1,
    });
  });

  it('reads the view, the quality, the backend and the held second', () => {
    const search = '?sample=realistic&view=queen&quality=high&backend=webgl2&freeze=4';
    expect(parseSampleOptions(search)).toEqual({
      view: 'queen',
      quality: 'high',
      backend: 'webgl2',
      freeze: 4,
      repeat: 1,
    });
    expect(parseSampleOptions('?sample&freeze=0')?.freeze).toBe(0);
    expect(parseSampleOptions('?sample&freeze=x&view=moon')).toMatchObject({
      view: 'section',
      freeze: null,
    });
  });
});
