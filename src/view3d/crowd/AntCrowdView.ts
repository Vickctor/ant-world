import {
  BufferAttribute,
  DynamicDrawUsage,
  InstancedBufferAttribute,
  InstancedBufferGeometry,
  InstancedInterleavedBuffer,
  InterleavedBufferAttribute,
  Mesh,
} from '../gfx/three';
import { buildGrain } from '../shapes/grain';
import type { CrowdMaterials } from './CrowdMaterials';
import { CARRIED_BITE } from './carriedFood';
import { mouthPoint } from './crowdAnchors';
import type { CrowdMeshData } from './crowdMesh';

/** Floats per ant in the dynamic instance buffer: iPosScale, iQuat, iAnim. */
export const CROWD_FLOATS_PER_ANT = 12;
/** Bytes per ant in the static look buffer: iLook. */
export const CROWD_LOOK_BYTES = 4;

/** What a view draws of its creature. */
export interface CrowdViewOptions {
  /** Seen close enough for their shell's pits and down. */
  readonly near?: boolean;
  /** They carry bites in their mandibles; the other animals never do. */
  readonly carries?: boolean;
}

/**
 * Every ant in one draw call (docs/ASSETS.md): a single `Mesh` with instanced geometry and
 * the GPU-skinned crowd material. The owner writes the instance arrays in place each frame
 * and calls `commit`; nothing is allocated per frame. Culling is the owner's job (it packs
 * the visible ants first), so three.js frustum culling is off. The bites they carry are a
 * second draw call over the same instance buffer (`carried`, M1-06).
 */
export class AntCrowdView {
  readonly object: Mesh;
  /** The carried bites: one small mesh per ant, folded away where it carries none. */
  readonly carried: Mesh | null;
  readonly capacity: number;
  /** 12 floats per ant: x, y, z (mm), scale; quaternion; frame A, frame B, blend, crop fill. */
  readonly instances: Float32Array;
  /** 4 bytes per ant: look row (antColors.ts), brightness variation, carried bite, spare. */
  readonly looks: Uint8Array;

  readonly #triangles: number;
  readonly #geometry: InstancedBufferGeometry;
  readonly #instanceBuffer: InstancedInterleavedBuffer;
  readonly #lookAttribute: InstancedBufferAttribute;

  /** `materials`: the creature's, shared by its views; the owner disposes them. */
  constructor(
    mesh: CrowdMeshData,
    materials: CrowdMaterials,
    capacity: number,
    { near = false, carries = false }: CrowdViewOptions = {},
  ) {
    this.capacity = capacity;
    this.instances = new Float32Array(capacity * CROWD_FLOATS_PER_ANT);
    this.looks = new Uint8Array(capacity * CROWD_LOOK_BYTES);

    const geometry = new InstancedBufferGeometry();
    geometry.setAttribute('position', new BufferAttribute(mesh.positions, 3));
    geometry.setAttribute('normal', new BufferAttribute(mesh.normals, 3));
    geometry.setAttribute('bonePart', new BufferAttribute(mesh.bonePart, 2));
    if (mesh.index) geometry.setIndex(new BufferAttribute(mesh.index, 1));
    if (mesh.shell) {
      geometry.setAttribute('tint', new BufferAttribute(mesh.shell.tint, 3));
      geometry.setAttribute('surface', new BufferAttribute(mesh.shell.surface, 2));
    }
    this.#triangles = mesh.triangleCount;

    this.#instanceBuffer = new InstancedInterleavedBuffer(this.instances, CROWD_FLOATS_PER_ANT, 1);
    this.#instanceBuffer.setUsage(DynamicDrawUsage);
    geometry.setAttribute('iPosScale', new InterleavedBufferAttribute(this.#instanceBuffer, 4, 0));
    geometry.setAttribute('iQuat', new InterleavedBufferAttribute(this.#instanceBuffer, 4, 4));
    geometry.setAttribute('iAnim', new InterleavedBufferAttribute(this.#instanceBuffer, 4, 8));
    this.#lookAttribute = new InstancedBufferAttribute(this.looks, 4, true);
    geometry.setAttribute('iLook', this.#lookAttribute);
    this.#geometry = geometry;

    this.object = new Mesh(geometry, materials.body(mesh, near));
    this.object.frustumCulled = false;
    this.object.castShadow = true;
    this.object.receiveShadow = true;
    this.object.name = 'AntCrowd';

    this.carried = carries ? carriedBites(mesh, geometry, materials) : null;
    this.commit(0);
  }

  get triangleCount(): number {
    return this.#triangles * this.#geometry.instanceCount;
  }

  /**
   * Uploads `instances` and draws the first `count` ants. The whole buffer is uploaded
   * (48 bytes per ant): partial update ranges would allocate a range object every frame.
   */
  commit(count: number): void {
    const drawn = Math.min(count, this.capacity);
    this.#geometry.instanceCount = drawn;
    this.object.visible = drawn > 0;
    if (this.carried) {
      (this.carried.geometry as InstancedBufferGeometry).instanceCount = drawn;
      this.carried.visible = drawn > 0;
    }
    if (drawn === 0) return;
    this.#instanceBuffer.needsUpdate = true;
  }

  /** Uploads `looks` after a change (new ants, palette swap); not needed per frame. */
  commitLooks(): void {
    this.#lookAttribute.needsUpdate = true;
  }

  dispose(): void {
    this.#geometry.dispose();
    this.carried?.geometry.dispose();
  }
}

/** The bite's lump (shapes/grain.ts): a little uneven. */
const BITE_SEED = 8;
const BITE_ROUGH = 0.25;

/** The bites of the ants in `body`, over the same instances. */
function carriedBites(
  mesh: CrowdMeshData,
  body: InstancedBufferGeometry,
  materials: CrowdMaterials,
): Mesh {
  const geometry = biteGeometry(mesh);
  for (const name of ['iPosScale', 'iQuat', 'iAnim', 'iLook'] as const) {
    geometry.setAttribute(name, body.getAttribute(name));
  }
  const bites = new Mesh(geometry, materials.bite);
  bites.frustumCulled = false;
  bites.castShadow = true;
  bites.name = 'CarriedFood';
  return bites;
}

/** A small flattened lump held in front of the mandibles, in the ant's rest pose. */
function biteGeometry(mesh: CrowdMeshData): InstancedBufferGeometry {
  const { radiusMm, squash } = CARRIED_BITE;
  const ball = buildGrain(BITE_SEED, 2, BITE_ROUGH);
  const [cx, cy, cz] = mouthPoint(mesh, radiusMm);
  const size = 2 * radiusMm;
  ball.scale(size * squash[0], size * squash[1], size * squash[2]);
  ball.translate(cx, cy, cz);
  const geometry = new InstancedBufferGeometry();
  geometry.setAttribute('position', ball.getAttribute('position'));
  geometry.setAttribute('normal', ball.getAttribute('normal'));
  ball.dispose();
  return geometry;
}
