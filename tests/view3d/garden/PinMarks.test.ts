import { markShare, PinMarks } from '@view3d/garden/PinMarks';
import { dangerMarkShape, MARK_HEAD, preyMarkShape } from '@view3d/garden/pinShapes';
import { InstancedMesh, Matrix4, PerspectiveCamera, Vector3 } from '@view3d/gfx/three';
import { describe, expect, it } from 'vitest';

const HEIGHT_PX = 800;
const FAR_MM = 620;

function cameraAt(distance: number): PerspectiveCamera {
  const camera = new PerspectiveCamera(40, 1.6, 1, 50_000);
  camera.position.set(0, distance * 0.7, distance * 0.7);
  camera.lookAt(0, 0, 0);
  camera.updateMatrixWorld();
  return camera;
}

const insectPins = (capacity: number) =>
  new PinMarks(capacity, [preyMarkShape(), dangerMarkShape()]);

function draw(marks: PinMarks, camera: PerspectiveCamera | null, ids = [7]): void {
  marks.begin(camera, HEIGHT_PX);
  for (const id of ids) marks.add(id, new Vector3((id - 7) * 100, 0, 0), id === 9 ? 1 : 0);
  marks.end();
}

const meshes = (marks: PinMarks) => marks.object.children.filter((c) => c instanceof InstancedMesh);

/** How wide `px` of the first mark is on the screen, by its matrix (px). */
function drawnPx(marks: PinMarks, camera: PerspectiveCamera, px: number): number {
  const matrix = new Matrix4();
  meshes(marks)[0]?.getMatrixAt(0, matrix);
  const left = new Vector3(-px / 2, 0, 0).applyMatrix4(matrix).project(camera);
  const right = new Vector3(px / 2, 0, 0).applyMatrix4(matrix).project(camera);
  return ((right.x - left.x) * HEIGHT_PX * camera.aspect) / 2;
}

/** NDC of the head of the mark over (x, 0, 0). */
function headOf(camera: PerspectiveCamera, x = 0): { x: number; y: number } {
  const at = new Vector3(x, 0, 0).project(camera);
  return { x: at.x, y: at.y + (MARK_HEAD.atPx * 2) / HEIGHT_PX };
}

describe('PinMarks', () => {
  it('is as big on the screen from the usual view as from the whole forest', () => {
    const marks = insectPins(4);
    for (const distance of [FAR_MM, 5_000, 20_000]) {
      const camera = cameraAt(distance);
      draw(marks, camera);
      expect(drawnPx(marks, camera, 24)).toBeCloseTo(24, 1);
    }
    marks.dispose();
  });

  it('shrinks away where the insect itself is well seen', () => {
    expect(markShare(5)).toBe(1);
    expect(markShare(23)).toBeCloseTo(0.5);
    expect(markShare(40)).toBe(0);
    const marks = insectPins(4);
    const near = cameraAt(80);
    draw(marks, near);
    expect(meshes(marks).every((mesh) => !mesh.visible)).toBe(true);
    const head = headOf(near);
    expect(marks.pick(head.x, head.y)).toBe(-1);
    marks.dispose();
  });

  it('stays whole from near where it must not be missed: the spider’s (M8-27)', () => {
    const marks = insectPins(4);
    const near = cameraAt(80);
    marks.begin(near, HEIGHT_PX);
    marks.add(9, new Vector3(), 1, 1);
    marks.end();
    const head = headOf(near);
    expect(marks.pick(head.x, head.y)).toBe(9);
    marks.dispose();
  });

  it('is picked by its head, the nearer of two', () => {
    const marks = insectPins(4);
    const camera = cameraAt(FAR_MM);
    draw(marks, camera, [7, 8]);
    const [first, second] = [headOf(camera), headOf(camera, 100)];
    expect(marks.pick(first.x, first.y)).toBe(7);
    expect(marks.pick(second.x, second.y)).toBe(8);
    expect(marks.pick(first.x, first.y + 0.1)).toBe(-1);
    const beside = first.y + (20 * 2) / HEIGHT_PX;
    expect(marks.pick(first.x, beside)).toBe(-1);
    expect(marks.pick(first.x, beside, 2)).toBe(7);
    marks.dispose();
  });

  it('gives the spider a shape of its own', () => {
    const marks = insectPins(4);
    draw(marks, cameraAt(FAR_MM), [7, 8, 9]);
    expect(meshes(marks).map((mesh) => mesh.count)).toEqual([2, 1]);
    marks.dispose();
  });

  it('shows none without a camera, behind it, or over its room', () => {
    const marks = insectPins(2);
    const camera = cameraAt(FAR_MM);
    draw(marks, camera, [6, 7, 8]);
    expect(meshes(marks)[0]?.count).toBe(2);
    marks.begin(camera, HEIGHT_PX);
    marks.add(7, new Vector3(0, 2_000, 2_000));
    marks.end();
    expect(meshes(marks)[0]?.count).toBe(0);
    draw(marks, null);
    expect(meshes(marks)[0]?.count).toBe(0);
    expect(marks.pick(0, 0)).toBe(-1);
    marks.dispose();
  });
});
