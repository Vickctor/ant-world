import { SampleWindow } from '@application/loop/SampleWindow';
import { describe, expect, it } from 'vitest';

describe('SampleWindow', () => {
  it('is zero while empty', () => {
    const window = new SampleWindow(4);
    expect([window.count, window.percentile(95), window.mean, window.max]).toEqual([0, 0, 0, 0]);
  });

  it('gives nearest-rank percentiles', () => {
    const window = new SampleWindow(100);
    for (let i = 100; i >= 1; i--) window.push(i);
    expect(window.percentile(50)).toBe(50);
    expect(window.percentile(95)).toBe(95);
    expect(window.percentile(99)).toBe(99);
    expect(window.percentile(100)).toBe(100);
    expect(window.percentile(0)).toBe(1);
    expect(window.mean).toBe(50.5);
  });

  it('keeps only the newest samples', () => {
    const window = new SampleWindow(3);
    for (const value of [100, 1, 2, 3]) window.push(value);
    expect(window.count).toBe(3);
    expect(window.max).toBe(3);
  });

  it('re-sorts after new samples and clears on reset', () => {
    const window = new SampleWindow(10);
    window.push(5);
    expect(window.percentile(50)).toBe(5);
    window.push(1);
    expect(window.percentile(50)).toBe(1);
    window.reset();
    expect(window.count).toBe(0);
    expect(window.percentile(50)).toBe(0);
  });

  it('rejects an invalid size', () => {
    expect(() => new SampleWindow(0)).toThrow(RangeError);
  });
});
