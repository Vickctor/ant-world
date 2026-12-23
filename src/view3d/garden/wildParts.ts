import type { WildInfo } from '@application/wildsInfo';
import { copyHash } from '../assets/bakeCopies';
import {
  BufferAttribute,
  BufferGeometry,
  Color,
  DoubleSide,
  InstancedMesh,
  MeshStandardNodeMaterial,
  Object3D,
} from '../gfx/three';

export type Ground = (x: number, z: number) => number;

const RINGS = 16;
const SPOKES = 48;
const LIFT_MM = 0.35;
const CHIPS = 46;

export function soilMaterial(): MeshStandardNodeMaterial {
  const material = new MeshStandardNodeMaterial({ roughness: 1, metalness: 0 });
  material.vertexColors = true;
  material.transparent = true;
  material.depthWrite = false;
  material.polygonOffset = true;
  material.polygonOffsetFactor = -2;
  material.polygonOffsetUnits = -2;
  return material;
}

/** The area's own soil, draped on the ground: two blotchy colours, fading out at a ragged edge. */
export function soilDisc(
  { x, z, radiusMm }: Pick<WildInfo, 'x' | 'z' | 'radiusMm'>,
  heightAt: Ground,
  [dark, light]: readonly [number, number],
): BufferGeometry {
  const count = 1 + RINGS * SPOKES;
  const positions = new Float32Array(count * 3);
  const colors = new Float32Array(count * 4);
  const a = new Color(dark);
  const b = new Color(light);
  const mixed = new Color();
  const put = (v: number, px: number, pz: number, alpha: number) => {
    positions.set([px, heightAt(px, pz) + LIFT_MM, pz], v * 3);
    const blotch = Math.sin(px * 0.23 + pz * 0.11) * Math.sin(pz * 0.19 - px * 0.07);
    mixed.lerpColors(a, b, 0.35 + 0.35 * blotch + 0.3 * copyHash(v, 3));
    colors.set([mixed.r, mixed.g, mixed.b, alpha], v * 4);
  };
  put(0, x, z, 0.92);
  const index: number[] = [];
  for (let ring = 1; ring <= RINGS; ring++) {
    for (let spoke = 0; spoke < SPOKES; spoke++) {
      const angle = (spoke / SPOKES) * 2 * Math.PI;
      const ragged = 1 + 0.1 * Math.sin(angle * 3 + x) + 0.06 * Math.sin(angle * 7 + z);
      const away = (ring / RINGS) * radiusMm * ragged;
      const alpha = 0.92 * Math.min(1, (RINGS - ring) / 5);
      const at = 1 + (ring - 1) * SPOKES + spoke;
      put(at, x + Math.cos(angle) * away, z + Math.sin(angle) * away, alpha);
      const next = 1 + (ring - 1) * SPOKES + ((spoke + 1) % SPOKES);
      if (ring === 1) index.push(0, next, at);
      else index.push(at - SPOKES, next, at, at - SPOKES, next - SPOKES, next);
    }
  }
  const geometry = new BufferGeometry();
  geometry.setAttribute('position', new BufferAttribute(positions, 3));
  geometry.setAttribute('color', new BufferAttribute(colors, 4));
  geometry.setIndex(index);
  geometry.computeVertexNormals();
  return geometry;
}

/** The heap of `piece`s that stops the passage until the ants clear it away. */
export function plugOf(
  { passage }: WildInfo,
  heightAt: Ground,
  piece: BufferGeometry,
  color: number,
): InstancedMesh {
  const mesh = new InstancedMesh(piece, solid(color), CHIPS);
  const put = new Object3D();
  for (let k = 0; k < CHIPS; k++) {
    const away = Math.sqrt(copyHash(k, 19)) * 13;
    const angle = copyHash(k, 23) * 2 * Math.PI;
    const px = passage.x + Math.cos(angle) * away;
    const pz = passage.z + Math.sin(angle) * away;
    const heap = 6 * (1 - away / 13) * copyHash(k, 29);
    put.position.set(px, heightAt(px, pz) + 0.6 + heap, pz);
    put.rotation.set(copyHash(k, 31) - 0.5, copyHash(k, 37) * 6.3, copyHash(k, 41) - 0.5);
    put.scale.setScalar(0.7 + 0.7 * copyHash(k, 43));
    put.updateMatrix();
    mesh.setMatrixAt(k, put.matrix);
  }
  mesh.castShadow = true;
  return mesh;
}

/** One of many alike: where it lies (mm), its turn (radians) and its size. */
export interface Copy {
  readonly x: number;
  readonly y: number;
  readonly z: number;
  readonly turn: number;
  readonly scale: number;
}

/** `count` copies of `geometry`, the k-th where `at` puts it. */
export function copies(
  geometry: BufferGeometry,
  color: number,
  count: number,
  at: (k: number) => Copy,
): InstancedMesh {
  const mesh = new InstancedMesh(geometry, solid(color), count);
  const put = new Object3D();
  for (let k = 0; k < count; k++) {
    const { x, y, z, turn, scale } = at(k);
    put.position.set(x, y, z);
    put.rotation.set(0, turn, 0);
    put.scale.setScalar(scale);
    put.updateMatrix();
    mesh.setMatrixAt(k, put.matrix);
  }
  mesh.castShadow = true;
  mesh.receiveShadow = true;
  return mesh;
}

export function solid(color: number): MeshStandardNodeMaterial {
  const material = new MeshStandardNodeMaterial({ roughness: 0.95, metalness: 0 });
  material.color = new Color(color);
  material.side = DoubleSide;
  return material;
}
