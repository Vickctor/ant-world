import { SOLID_SHAPES } from '@content/solidShapes';
import type { SolidThings } from '@domain/player/SolidThings';
import type { GardenGround } from '@domain/world/GardenGround';
import type { DecorPlacement } from '@view3d/garden/GardenDecorView';
import { drawUndergrowth } from '../scene/forest/undergrowth/undergrowthThings';
import { gardenDecor } from '../scene/gardenDecor';
import { SOLID_KINDS, type SolidKind, SolidMesh } from './SolidMesh';
import { TriangleGround } from './TriangleGround';

/** The solid things, and what each is made of. */
export interface SolidGround extends SolidThings {
  /** What the highest thing at (x, z) is made of, or null: bare ground. */
  kindAt(x: number, z: number): SolidKind | null;
}

/** By their ground: the walk and the picture ask for the same ones. */
const MADE = new WeakMap<GardenGround, SolidGround>();

/**
 * The solid things on the ground for the player's ant (M9-07), from the very shapes that are
 * drawn. Made when they are first asked for: a game without a ride pays nothing.
 */
export function solidGround(ground: GardenGround): () => SolidGround {
  return () => {
    const made = MADE.get(ground) ?? gather(ground);
    MADE.set(ground, made);
    return made;
  };
}

function gather(ground: GardenGround): SolidGround {
  const mesh = new SolidMesh((x, z) => ground.heightAt(x, z));
  if (ground.forest) drawUndergrowth(mesh, ground, ground.forest);
  for (const placement of gardenDecor(ground)) addDecor(mesh, placement);
  const heap = new TriangleGround(mesh.points, mesh.triangles, ground.halfMm);
  return {
    topAt: (x, z) => heap.topAt(x, z),
    kindAt: (x, z) => SOLID_KINDS[mesh.kinds[heap.triangleAt(x, z)] ?? -1] ?? null,
    stems: mesh.stems,
  };
}

/** A stone or a leaf, as `bakeCopies` places its model; the plants are climbed by themselves. */
function addDecor(mesh: SolidMesh, { id, x, y, z, yaw, widthMm, scale }: DecorPlacement): void {
  if (!(id in SOLID_SHAPES)) return;
  const { from, to, side, heights } = SOLID_SHAPES[id as keyof typeof SOLID_SHAPES];
  const [wide, deep] = [to[0] - from[0], to[1] - from[1]];
  const size = (widthMm === null ? 1 : widthMm / Math.max(wide, deep)) * scale;
  const [cos, sin] = [Math.cos(yaw) * size, Math.sin(yaw) * size];
  const points: number[] = [];
  heights.forEach((height, k) => {
    const px = from[0] + (wide * (k % side)) / (side - 1);
    const pz = from[1] + (deep * Math.floor(k / side)) / (side - 1);
    points.push(x + cos * px + sin * pz, y + (height / 10) * size, z - sin * px + cos * pz);
  });
  const triangles: number[] = [];
  const add = (...corners: readonly number[]): void => {
    if (corners.every((k) => (heights[k] ?? -1) >= 0)) triangles.push(...corners);
  };
  for (let k = 0; k < side * (side - 1); k++) {
    if (k % side === side - 1) continue;
    add(k, k + 1, k + side);
    add(k + 1, k + side + 1, k + side);
  }
  mesh.add(points, triangles, id.startsWith('leaf') ? 'leaf' : 'stone');
}
