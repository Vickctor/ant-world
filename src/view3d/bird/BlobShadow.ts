import { DataTexture, Mesh, MeshBasicMaterial, PlaneGeometry } from '../gfx/three';

const TEXELS = 32;
const WIDE_MM = 78;
const DARK = 0.5;
/** Higher than this over the ground (mm) it is gone. */
const FADES_MM = 260;

/** A soft dark patch on the ground: the bird's shadow on the tier that draws none. */
export class BlobShadow {
  readonly mesh: Mesh<PlaneGeometry, MeshBasicMaterial>;

  constructor() {
    const geometry = new PlaneGeometry(WIDE_MM, WIDE_MM).rotateX(-Math.PI / 2);
    const material = new MeshBasicMaterial({
      map: softDisc(),
      transparent: true,
      depthWrite: false,
    });
    this.mesh = new Mesh(geometry, material);
    this.mesh.name = 'BlobShadow';
    this.mesh.renderOrder = 1;
  }

  /** Under something `high` over the ground (mm). */
  lay(x: number, groundY: number, z: number, high: number): void {
    const near = Math.max(0, 1 - high / FADES_MM);
    this.mesh.position.set(x, groundY + 1.2, z);
    this.mesh.scale.setScalar(1.5 - 0.5 * near);
    this.mesh.material.opacity = DARK * near;
  }

  dispose(): void {
    this.mesh.geometry.dispose();
    this.mesh.material.map?.dispose();
    this.mesh.material.dispose();
  }
}

function softDisc(): DataTexture {
  const bytes = new Uint8Array(TEXELS * TEXELS * 4);
  for (let j = 0; j < TEXELS; j++) {
    for (let i = 0; i < TEXELS; i++) {
      const off = Math.hypot((i + 0.5) / TEXELS - 0.5, (j + 0.5) / TEXELS - 0.5) * 2;
      const dark = Math.max(0, 1 - off);
      bytes[(j * TEXELS + i) * 4 + 3] = Math.round(255 * dark * dark * (3 - 2 * dark));
    }
  }
  const texture = new DataTexture(bytes, TEXELS, TEXELS);
  texture.needsUpdate = true;
  return texture;
}
