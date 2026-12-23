import { ANT_PARTS } from '@view3d/crowd/antColors';
import type { CrowdMeshData } from '@view3d/crowd/crowdMesh';
import { shelled } from '@view3d/crowd/insectShells';
import { describe, expect, it } from 'vitest';

const part = (name: (typeof ANT_PARTS)[number]) => ANT_PARTS.indexOf(name);

/** Two triangles that share an edge, each painted as one part. */
function patch(first: number, second: number): CrowdMeshData {
  const positions = new Float32Array([0, 0, 0, 1, 0, 0, 0, 0, 1, 1, 0, 0, 1, 0, 1, 0, 0, 1]);
  const bonePart = new Float32Array(12);
  for (let v = 0; v < 6; v++) bonePart[v * 2 + 1] = v < 3 ? first : second;
  return { positions, normals: new Float32Array(18).fill(1), bonePart, triangleCount: 2 };
}

describe('the insects\u2019 shells (MR-06)', () => {
  it('gives every insect its own coat, and leaves an unknown animal plain', () => {
    const mesh = patch(part('body'), part('body'));
    expect(shelled('prey_beetle', mesh).shell?.coat?.metalness).toBeGreaterThan(0);
    expect(shelled('prey_spider', mesh).shell?.coat?.metalness).toBe(0);
    expect(shelled('someone', mesh)).toBe(mesh);
  });

  it('makes a grub softer and lighter against the sun than a beetle', () => {
    const mesh = patch(part('body'), part('body'));
    const light = (id: string) => shelled(id, mesh).shell?.surface[1] ?? 0;
    expect(light('prey_grub')).toBeGreaterThan(light('prey_beetle') * 5);
  });

  it('runs the colours of the skin into each other at their border only', () => {
    const tint = shelled('prey_beetle', patch(part('body'), part('marking'))).shell?.tint;
    // The shared corner of the dark side takes light from the marking; the lone one hardly.
    const [lone = 0, shared = 0] = [tint?.[0], tint?.[3]];
    expect(shared).toBeGreaterThan(lone * 1.5);
  });

  it('keeps the eyes and the legs their own colour', () => {
    const { shell } = shelled('prey_beetle', patch(part('eye'), part('marking')));
    expect([...(shell?.tint.slice(0, 9) ?? [])]).toEqual(Array(9).fill(1));
    expect(shell?.surface[0]).toBeCloseTo(0.12);
  });
});
