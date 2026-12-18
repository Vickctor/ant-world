import { SparkleView } from '@view3d/fx/SparkleView';
import { SPARK_LOOKS } from '@view3d/fx/sparkLook';
import { describe, expect, it } from 'vitest';

const lit = (view: SparkleView) => view.object.children.filter((mesh) => mesh.visible).length;

describe('SparkleView (M5-02)', () => {
  it('lights a spark at once, and puts it out at the end of its life', () => {
    const view = new SparkleView(4);
    view.spawn('glint', 1, 2, 3);
    expect(view.active).toBe(1);
    view.update(0.1);
    expect(lit(view)).toBe(1);
    expect(view.object.children.find((mesh) => mesh.visible)?.position.x).toBe(1);
    view.update(SPARK_LOOKS.glint.lifeS);
    expect([view.active, lit(view)]).toEqual([0, 0]);
  });

  it('keeps a delayed spark dark until its turn, then lets it drift', () => {
    const view = new SparkleView(2);
    view.spawn('dust', 0, 0, 0, 0.5, [2, 0, 0]);
    view.update(0.4);
    expect([view.active, lit(view)]).toEqual([1, 0]);
    view.update(0.6);
    expect(lit(view)).toBe(1);
    expect(view.object.children.find((mesh) => mesh.visible)?.position.x).toBeCloseTo(1);
  });

  it('lets the oldest make way when full, and puts all out on clear', () => {
    const view = new SparkleView(2);
    view.spawn('drop', 0, 0, 0);
    view.update(0.3);
    view.spawn('drop', 5, 0, 0);
    view.spawn('drop', 9, 0, 0);
    expect(view.active).toBe(2);
    view.update(0.01);
    const xs = view.object.children.map((mesh) => mesh.position.x).sort();
    expect(xs).toEqual([5, 9]);
    view.clear();
    expect([view.active, lit(view)]).toEqual([0, 0]);
    view.dispose();
  });

  it('keeps its own size near the eye, and grows (up to three times) farther away', () => {
    const view = new SparkleView(1);
    const sizeAt = (eye: readonly number[]) => {
      view.spawn('glint', 0, 0, 0);
      view.update(0.4, eye);
      return view.object.children[0]?.scale.x ?? 0;
    };
    const near = sizeAt([0, 0, 60]);
    expect(sizeAt([0, 0, 240])).toBeCloseTo(near * 2);
    expect(sizeAt([0, 0, 5000])).toBeCloseTo(near * 3);
  });
});
