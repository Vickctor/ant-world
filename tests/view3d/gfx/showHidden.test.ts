import { showHidden } from '@view3d/gfx/showHidden';
import { BufferGeometry, Mesh, Object3D } from '@view3d/gfx/three';
import { describe, expect, it } from 'vitest';

describe('showHidden (ADR-0120)', () => {
  it('shows what is hidden or out of sight, and puts it back as it was', () => {
    const [root, rain, ants] = [new Object3D(), new Object3D(), new Object3D()];
    rain.visible = false;
    ants.frustumCulled = false;
    root.add(rain, ants);
    const putBack = showHidden(root);
    expect([root, rain, ants].every((o) => o.visible && !o.frustumCulled)).toBe(true);
    putBack();
    expect([root.visible, rain.visible, ants.visible]).toEqual([true, false, true]);
    expect([root.frustumCulled, rain.frustumCulled, ants.frustumCulled]).toEqual([
      true,
      true,
      false,
    ]);
  });

  it('leaves out a mesh without a shape, even under a hidden parent', () => {
    const [parent, empty] = [new Object3D(), new Mesh(new BufferGeometry())];
    parent.visible = false;
    parent.add(empty);
    const putBack = showHidden(parent);
    expect([parent.visible, empty.visible]).toEqual([true, false]);
    putBack();
    expect([parent.visible, empty.visible]).toEqual([false, true]);
  });
});
