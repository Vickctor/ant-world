import { boneIndex } from '@view3d/crowd/antRig';
import { CARRIED_BITE, carriedColors } from '@view3d/crowd/carriedFood';
import { gasterPivot, mouthPoint } from '@view3d/crowd/crowdAnchors';
import { buildPlaceholderAnt } from '@view3d/crowd/placeholderAnt';
import { describe, expect, it } from 'vitest';

describe('crowd anchors', () => {
  const ant = buildPlaceholderAnt();

  it('swells the gaster from its front, behind the waist', () => {
    const [x, y, z] = gasterPivot(ant);
    expect(Math.abs(x)).toBeLessThan(1e-6);
    expect(y).toBeGreaterThan(0.3);
    // Behind the middle of the body, forward is +Z.
    expect(z).toBeLessThan(0);
    expect(z).toBeGreaterThan(-1);
  });

  it('holds a bite just in front of the mandibles', () => {
    const [x, y, z] = mouthPoint(ant, CARRIED_BITE.radiusMm);
    // On the midline (the mandibles are a hair apart).
    expect(Math.abs(x)).toBeLessThan(0.05);
    expect(y).toBeGreaterThan(0);
    expect(z).toBeGreaterThan(1.5);
  });

  it('colours each carried code, none for nothing', () => {
    const colors = carriedColors();
    // Nothing, six foods, five kinds of meat (MS-09, MS-11), a puddle (M5-02d) and nine of the
    // forest's fruit (M5-02f), three rare materials (M5-05a), the
    // rare prey's meat and chitin (M5-05b), the feast's caterpillar (M5-03b), the special areas' three foods (M7-07, M7-08), a depot's bites (M8-03), the nest's
    // waste (M1-10), a dead nestmate (M2-03), an aphid (M2-08c), soil and the three stages of the young (M2-02).
    expect(colors).toHaveLength(41);
    expect(colors[4]).toBe(CARRIED_BITE.colors.biscuit);
    expect(colors[12]).toBe(CARRIED_BITE.colors.puddle);
    expect(colors[13]).toBe(CARRIED_BITE.colors.strawberry);
    expect(colors[22]).toBe(CARRIED_BITE.colors.resin);
    expect(colors[28]).toBe(CARRIED_BITE.colors.chitin);
    expect(colors[29]).toBe(CARRIED_BITE.colors.bigCaterpillar);
    expect(colors[30]).toBe(CARRIED_BITE.colors.woodGrubs);
    expect(colors[32]).toBe(CARRIED_BITE.colors.earthworm);
    expect(colors[33]).toBe(CARRIED_BITE.colors.depot);
    expect(colors[34]).toBe(CARRIED_BITE.colors.waste);
    expect(colors[35]).toBe(CARRIED_BITE.colors.corpse);
    expect(colors[36]).toBe(CARRIED_BITE.colors.aphid);
    expect(colors[37]).toBe(CARRIED_BITE.colors.soil);
    expect(colors[40]).toBe(CARRIED_BITE.colors.pupa);
  });

  it('falls back to the head, or the whole mesh, on a coarse level without the parts', () => {
    const headOnly = new Float32Array(ant.bonePart);
    for (let v = 0; v < headOnly.length; v += 2) {
      if (headOnly[v] === boneIndex('mandible.L') || headOnly[v] === boneIndex('mandible.R')) {
        headOnly[v] = boneIndex('head');
      }
    }
    const [, , z] = mouthPoint({ ...ant, bonePart: headOnly }, CARRIED_BITE.radiusMm);
    expect(z).toBeGreaterThan(1);
    const bare = { ...ant, bonePart: new Float32Array(ant.bonePart.length) };
    expect(gasterPivot(bare)[2]).toBeGreaterThan(1);
    expect(mouthPoint(bare, 0.6)[2]).toBeGreaterThan(1);
  });
});
