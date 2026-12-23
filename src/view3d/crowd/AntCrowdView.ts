import { CarriedFoodMaterial } from '../gfx/materials/CarriedFoodMaterial';
import { CrowdMaterial } from '../gfx/materials/CrowdMaterial';
import {
  BufferAttribute,
  type DataTexture,
  DynamicDrawUsage,
  InstancedBufferAttribute,
  InstancedBufferGeometry,
  InstancedInterleavedBuffer,
  InterleavedBufferAttribute,
  Mesh,
} from '../gfx/three';
import { buildGrain } from '../shapes/grain';
import { boneIndex } from './antRig';
import { CARRIED_BITE, CROP_SWELL, carriedColors } from './carriedFood';
import { gasterPivot, mouthPoint } from './crowdAnchors';
import type { CrowdMeshData } from './crowdMesh';

/** Floats per ant in the dynamic instance buffer: iPosScale, iQuat, iAnim. */
export const CROWD_FLOATS_PER_ANT = 12;
/** Bytes per ant in the static look buffer: iLook. */
export const CROWD_LOOK_BYTES = 4;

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
  readonly carried: Mesh;
  readonly capacity: number;
  /** 12 floats per ant: x, y, z (mm), scale; quaternion; frame A, frame B, blend, crop fill. */
  readonly instances: Float32Array;
  /** 4 bytes per ant: look row (antColors.ts), brightness variation, carried bite, spare. */
  readonly looks: Uint8Array;

  readonly #triangles: number;
  readonly #geometry: InstancedBufferGeometry;
  readonly #material: CrowdMaterial;
  readonly #carriedGeometry: InstancedBufferGeometry;
  readonly #carriedMaterial: CarriedFoodMaterial;
  readonly #instanceBuffer: InstancedInterleavedBuffer;
  readonly #lookAttribute: InstancedBufferAttribute;

  /** `near`: the ants are seen close enough for their shell's pits and down. */
  constructor(
    mesh: CrowdMeshData,
    boneTable: DataTexture,
    colorTable: DataTexture,
    capacity: number,
    near = false,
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
    geometry.instanceCount = 0;
    this.#geometry = geometry;

    const gaster = { bone: boneIndex('gaster'), pivot: gasterPivot(mesh), ...CROP_SWELL };
    const finish = mesh.shell ? (near ? 'near' : 'far') : 'flat';
    this.#material = new CrowdMaterial(boneTable, colorTable, gaster, finish, mesh.shell?.coat);
    this.object = new Mesh(geometry, this.#material);
    this.object.frustumCulled = false;
    this.object.castShadow = true;
    this.object.receiveShadow = true;
    this.object.name = 'AntCrowd';

    this.#carriedGeometry = biteGeometry(mesh);
    for (const name of ['iPosScale', 'iQuat', 'iAnim', 'iLook'] as const) {
      this.#carriedGeometry.setAttribute(name, geometry.getAttribute(name));
    }
    this.#carriedGeometry.instanceCount = 0;
    this.#carriedMaterial = new CarriedFoodMaterial(
      boneTable,
      boneIndex('socket_mouth'),
      carriedColors(),
    );
    this.carried = new Mesh(this.#carriedGeometry, this.#carriedMaterial);
    this.carried.frustumCulled = false;
    this.carried.castShadow = true;
    this.carried.name = 'CarriedFood';
  }

  get triangleCount(): number {
    return this.#triangles * this.#geometry.instanceCount;
  }

  /**
   * Uploads `instances` and draws the first `count` ants. The whole buffer is uploaded
   * (48 bytes per ant): partial update ranges would allocate a range object every frame.
   */
  commit(count: number): void {
    this.#geometry.instanceCount = Math.min(count, this.capacity);
    this.#carriedGeometry.instanceCount = this.#geometry.instanceCount;
    this.#instanceBuffer.needsUpdate = true;
  }

  /** Uploads `looks` after a change (new ants, palette swap); not needed per frame. */
  commitLooks(): void {
    this.#lookAttribute.needsUpdate = true;
  }

  dispose(): void {
    this.#geometry.dispose();
    this.#material.dispose();
    this.#carriedGeometry.dispose();
    this.#carriedMaterial.dispose();
  }
}

/** The bite's lump (shapes/grain.ts): a little uneven. */
const BITE_SEED = 8;
const BITE_ROUGH = 0.25;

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
