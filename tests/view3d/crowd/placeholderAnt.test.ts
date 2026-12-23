import { ANT_PARTS } from '@view3d/crowd/antColors';
import { ANT_BONE_PARENTS, ANT_BONES, BONE_TABLE_BONES } from '@view3d/crowd/antRig';
import { buildPlaceholderAnt, PLACEHOLDER_JOINTS } from '@view3d/crowd/placeholderAnt';
import { describe, expect, it } from 'vitest';

describe('ant skeleton contract', () => {
  it('has 29 uniquely named bones that fit the 32-slot bone table', () => {
    expect(ANT_BONES).toHaveLength(29);
    expect(new Set(ANT_BONES).size).toBe(29);
    expect(ANT_BONES.length).toBeLessThanOrEqual(BONE_TABLE_BONES);
  });

  it('lists every parent before its children, with the root first', () => {
    expect(ANT_BONE_PARENTS[0]).toBe(-1);
    ANT_BONE_PARENTS.forEach((parent, bone) => {
      if (bone > 0) {
        expect(parent).toBeGreaterThanOrEqual(0);
        expect(parent).toBeLessThan(bone);
      }
    });
  });

  it('chains each leg coxa → femur → tibia on the thorax', () => {
    const index = (name: string) => ANT_BONES.indexOf(name as (typeof ANT_BONES)[number]);
    expect(ANT_BONE_PARENTS[index('leg_mid_tibia.R')]).toBe(index('leg_mid_femur.R'));
    expect(ANT_BONE_PARENTS[index('leg_mid_femur.R')]).toBe(index('leg_mid_coxa.R'));
    expect(ANT_BONE_PARENTS[index('leg_mid_coxa.R')]).toBe(index('mesosoma'));
    expect(ANT_BONE_PARENTS[index('antenna_funiculus.L')]).toBe(index('antenna_scape.L'));
  });

  it('has a joint for every bone, left on +X', () => {
    for (const bone of ANT_BONES) {
      expect(PLACEHOLDER_JOINTS[bone]).toHaveLength(3);
    }
    expect(PLACEHOLDER_JOINTS['leg_front_coxa.L'][0]).toBeGreaterThan(0);
    expect(PLACEHOLDER_JOINTS['leg_front_coxa.R'][0]).toBeLessThan(0);
  });
});

describe('buildPlaceholderAnt', () => {
  const ant = buildPlaceholderAnt();

  it('is a middle-level mesh (about 1500 triangles)', () => {
    expect(ant.triangleCount).toBeGreaterThanOrEqual(1_000);
    expect(ant.triangleCount).toBeLessThanOrEqual(1_800);
    expect(ant.index?.length).toBe(ant.triangleCount * 3);
    expect(ant.normals.length).toBe(ant.positions.length);
    expect(ant.bonePart.length * 1.5).toBe(ant.positions.length);
  });

  it('assigns every vertex to an existing bone and colour part', () => {
    for (let i = 0; i < ant.bonePart.length; i += 2) {
      const bone = ant.bonePart[i] ?? -1;
      const part = ant.bonePart[i + 1] ?? -1;
      expect(Number.isInteger(bone) && bone >= 0 && bone < ANT_BONES.length).toBe(true);
      expect(Number.isInteger(part) && part >= 0 && part < ANT_PARTS.length).toBe(true);
    }
  });

  it('has unit normals facing away from each triangle', () => {
    for (let i = 0; i < ant.normals.length; i += 3) {
      const length = Math.hypot(
        ant.normals[i] ?? 0,
        ant.normals[i + 1] ?? 0,
        ant.normals[i + 2] ?? 0,
      );
      expect(length).toBeCloseTo(1, 5);
    }
  });

  it('stands on the ground, facing +Z, about 4.5 mm long', () => {
    let minY = Infinity;
    let minZ = Infinity;
    let maxZ = -Infinity;
    for (let i = 0; i < ant.positions.length; i += 3) {
      minY = Math.min(minY, ant.positions[i + 1] ?? 0);
      minZ = Math.min(minZ, ant.positions[i + 2] ?? 0);
      maxZ = Math.max(maxZ, ant.positions[i + 2] ?? 0);
    }
    expect(minY).toBeGreaterThan(-0.1);
    expect(minY).toBeLessThan(0.1);
    expect(maxZ - minZ).toBeGreaterThan(4);
    expect(maxZ - minZ).toBeLessThan(5);
    expect(maxZ).toBeGreaterThan(-minZ); // the head (antennae) is in front
  });
});
