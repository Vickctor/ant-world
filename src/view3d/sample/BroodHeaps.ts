import { ChitinMaterial } from '../gfx/realistic/ChitinMaterial';
import { Group, InstancedMesh, Matrix4, Quaternion, Vector3 } from '../gfx/three';
import { buildCocoon, buildEgg, buildLarva } from '../nest/broodShapes';
import { randomStream } from '../shapes/noise';
import { type BroodHeap, HEAPS } from './colonyPlan';
import { dropOnto, groundNormal } from './stage';

const BUILDERS = { egg: buildEgg, larva: buildLarva, cocoon: buildCocoon } as const;
const UP = new Vector3(0, 1, 0);

/** Eggs, larvae and cocoons heaped in their chambers. */
export class BroodHeaps {
  readonly object = new Group();
  readonly material = new ChitinMaterial({ down: 0.15, glow: 0.3 });
  readonly #meshes: InstancedMesh[] = [];

  constructor() {
    for (const [i, heap] of HEAPS.entries()) this.#heap(heap, i);
  }

  dispose(): void {
    for (const mesh of this.#meshes) {
      mesh.geometry.dispose();
      mesh.dispose();
    }
    this.material.dispose();
  }

  #heap(heap: BroodHeap, index: number): void {
    const mesh = new InstancedMesh(BUILDERS[heap.kind](), this.material, heap.count);
    const random = randomStream(index * 17 + 300);
    const at = new Vector3();
    const normal = new Vector3();
    const turn = new Quaternion();
    const spin = new Quaternion();
    const matrix = new Matrix4();
    const size = new Vector3();
    for (let i = 0; i < heap.count; i++) {
      const [angle, r] = [random() * Math.PI * 2, Math.sqrt(random())];
      at.set(
        heap.at[0] + Math.cos(angle) * r * heap.spread[0],
        heap.at[1] + Math.sin(angle) * r * heap.spread[1],
        0,
      );
      dropOnto('nest', at);
      groundNormal('nest', at, normal);
      turn.setFromUnitVectors(UP, normal);
      turn.multiply(spin.setFromAxisAngle(UP, random() * Math.PI * 2));
      // The middle of a heap is piled higher.
      const pile = heap.kind === 'egg' ? 0.55 * (1 - r) * random() * 2 : 0.5 * (1 - r) * random();
      at.addScaledVector(normal, pile);
      matrix.compose(at, turn, size.setScalar(0.8 + 0.3 * random()));
      mesh.setMatrixAt(i, matrix);
    }
    mesh.castShadow = true;
    mesh.receiveShadow = true;
    this.#meshes.push(mesh);
    this.object.add(mesh);
  }
}
