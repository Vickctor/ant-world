import type { WasteInfo } from '@application/SimulationPort';
import type { AssetHandle, AssetId, AssetLoader } from '../assets/AssetLoader';
import {
  type BufferAttribute,
  BufferGeometry,
  Float32BufferAttribute,
  Group,
  type InterleavedBufferAttribute,
  Mesh,
  Uint32BufferAttribute,
} from '../gfx/three';
import type { HeightAt } from '../picking/GroundPicker';

/** The midden's piece (docs/ASSETS.md): a dark clump with a seed husk, about 1.7 mm. */
const WASTE_MODEL: AssetId<'prop'> = 'waste';
/** The middle level of detail: the pieces are small, and there may be a hundred of them. */
const PIECE_LOD = 1;

/** Where the midden lies on the garden (mm), and how its waste turns into pieces. */
export interface MiddenLayout {
  readonly x: number;
  readonly z: number;
  readonly radiusMm: number;
  /** One piece shows per this many mg of waste on the midden. */
  readonly mgPerPiece: number;
  /** At most this many pieces. */
  readonly maxPieces: number;
}

/** How much the pieces differ in size (share, ±). */
const SIZE_SPREAD = 0.25;
/** The pile reaches this share of the midden's radius when full. */
const PILE_SHARE = 0.75;
/** The full pile's height at its centre (mm). */
const MOUND_MM = 2.4;
const GOLDEN_ANGLE = Math.PI * (3 - Math.sqrt(5));

type Attribute = BufferAttribute | InterleavedBufferAttribute;

/**
 * The colony's midden (M1-10, ADR-0028): the waste the cleaners carried out lies on a pile at
 * the blueprint's spot, one `waste` piece per `mgPerPiece` mg, each turned its own way and a
 * little bigger or smaller. The pile grows outward and higher as the midden fills. All pieces
 * are baked into one mesh, rebuilt only when their number changes or the model arrives;
 * placed the same way every time, so a reload shows the same pile.
 */
export class MiddenView {
  readonly object = new Group();
  readonly #loader: AssetLoader;
  readonly #heightAt: HeightAt;
  readonly #layout: MiddenLayout;
  readonly #mesh: Mesh;
  readonly #unsubscribe: () => void;
  #handle: AssetHandle<'prop'>;
  #count = 0;

  constructor(loader: AssetLoader, heightAt: HeightAt, layout: MiddenLayout) {
    this.#loader = loader;
    this.#heightAt = heightAt;
    this.#layout = layout;
    this.object.name = 'Midden';
    loader.retain(WASTE_MODEL);
    this.#handle = loader.get(WASTE_MODEL);
    this.#mesh = new Mesh(new BufferGeometry());
    this.#mesh.name = 'midden';
    this.#mesh.castShadow = true;
    this.#mesh.receiveShadow = true;
    this.#mesh.visible = false;
    this.object.add(this.#mesh);
    this.#unsubscribe = loader.onChange(WASTE_MODEL, (handle) => {
      this.#handle = handle;
      this.#build();
    });
  }

  /** Pieces drawn now. */
  get count(): number {
    return this.#count;
  }

  /** Shows the midden's waste; does nothing while the number of pieces stays the same. */
  sync(waste: WasteInfo | null): void {
    const { mgPerPiece, maxPieces } = this.#layout;
    const count = Math.min(maxPieces, Math.floor((waste?.middenMg ?? 0) / mgPerPiece));
    if (count === this.#count) return;
    this.#count = count;
    this.#build();
  }

  dispose(): void {
    this.#unsubscribe();
    this.#mesh.geometry.dispose();
    this.#loader.release(WASTE_MODEL);
    this.object.clear();
  }

  #build(): void {
    const data = this.#handle.data;
    const source = (data.lods[PIECE_LOD] ?? data.lods[0])?.geometry;
    this.#mesh.geometry.dispose();
    this.#mesh.material = data.material;
    const count = source ? this.#count : 0;
    this.#mesh.visible = count > 0;
    this.#mesh.geometry = source && count > 0 ? this.#bake(source, count) : new BufferGeometry();
  }

  /** `count` copies of `source` on the pile, from its centre out. */
  #bake(source: BufferGeometry, count: number): BufferGeometry {
    const { x: cx, z: cz, radiusMm, maxPieces } = this.#layout;
    const position = source.getAttribute('position');
    const normal: Attribute | undefined = source.getAttribute('normal');
    const uv: Attribute | undefined = source.getAttribute('uv');
    const index = source.getIndex();
    const vertices = position.count;
    const indices = index ? index.count : vertices;
    const outPosition = new Float32Array(vertices * count * 3);
    const outNormal = new Float32Array(vertices * count * 3);
    const outUv = uv ? new Float32Array(vertices * count * 2) : null;
    const outIndex = new Uint32Array(indices * count);
    const pile = radiusMm * PILE_SHARE;
    const fill = count / maxPieces;
    for (let k = 0; k < count; k++) {
      const r = pile * Math.sqrt((k + 0.5) / maxPieces);
      const angle = k * GOLDEN_ANGLE;
      const px = cx + r * Math.cos(angle);
      const pz = cz + r * Math.sin(angle);
      const py = this.#heightAt(px, pz) + MOUND_MM * fill * (1 - (r / pile) ** 2);
      const scale = 1 + SIZE_SPREAD * (2 * hash(k, 1) - 1);
      const yaw = hash(k, 2) * Math.PI * 2;
      const cos = Math.cos(yaw);
      const sin = Math.sin(yaw);
      const base = k * vertices;
      for (let v = 0; v < vertices; v++) {
        const o = (base + v) * 3;
        const x = position.getX(v) * scale;
        const z = position.getZ(v) * scale;
        outPosition[o] = px + cos * x + sin * z;
        outPosition[o + 1] = py + position.getY(v) * scale;
        outPosition[o + 2] = pz - sin * x + cos * z;
        if (normal) {
          const nx = normal.getX(v);
          const nz = normal.getZ(v);
          outNormal[o] = cos * nx + sin * nz;
          outNormal[o + 1] = normal.getY(v);
          outNormal[o + 2] = -sin * nx + cos * nz;
        } else {
          outNormal[o + 1] = 1;
        }
        if (uv && outUv) {
          outUv[(base + v) * 2] = uv.getX(v);
          outUv[(base + v) * 2 + 1] = uv.getY(v);
        }
      }
      for (let i = 0; i < indices; i++) {
        outIndex[k * indices + i] = base + (index ? index.getX(i) : i);
      }
    }
    const geometry = new BufferGeometry();
    geometry.setAttribute('position', new Float32BufferAttribute(outPosition, 3));
    geometry.setAttribute('normal', new Float32BufferAttribute(outNormal, 3));
    if (outUv) geometry.setAttribute('uv', new Float32BufferAttribute(outUv, 2));
    geometry.setIndex(new Uint32BufferAttribute(outIndex, 1));
    geometry.computeBoundingSphere();
    return geometry;
  }
}

/** A steady 0..1 value per piece and purpose, so the pile looks the same every time. */
function hash(k: number, salt: number): number {
  const value = Math.sin(k * 12.9898 + salt * 78.233) * 43758.5453;
  return value - Math.floor(value);
}
