import { veilField } from '@app/scene/forest/far/farVeil';
import { describe, expect, it } from 'vitest';

describe('veilField (M7-02c3)', () => {
  it('is dark unseen, faint a while ago, clear now, and the mean of the fine veil inside', () => {
    // 4 × 4 regions, the middle 2 × 2 fine, each of them 2 × 2 squares.
    const levels = new Uint8Array(16).fill(2);
    levels[0] = 0;
    levels[1] = 1;
    const clear = new Float32Array(16).fill(1);
    clear[0] = 0;
    clear[1] = 0;
    const out = { lit: new Float32Array(16), faint: new Float32Array(16) };
    const far = { version: 1, side: 4, levels };
    const sight = { version: 1, side: 4, clear, explored: clear, far };
    veilField(sight, { first: 1, last: 2 }, out);
    expect([...out.lit.subarray(0, 3)]).toEqual([0, 1, 1]);
    expect([...out.faint.subarray(0, 3)]).toEqual([0, 1, 0]);
    expect(out.faint[5]).toBe(0.5);
    expect(out.faint[6]).toBe(0);
  });
});
