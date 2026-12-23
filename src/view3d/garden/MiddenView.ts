import type { WasteInfo } from '@application/SimulationPort';
import type { AssetHandle, AssetId, AssetLoader } from '../assets/AssetLoader';
import { bakeCopies, COPY_FLOATS, copyHash } from '../assets/bakeCopies';
import { BufferGeometry, Group, Mesh } from '../gfx/three';
import type { HeightAt } from '../picking/GroundPicker';

/** The midden's piece (docs/ASSETS.md): a dark clump with a seed husk, about 1.7 mm. */
const WASTE_MODEL: AssetId<'prop'> = 'waste';
/** The finest level: a hundred of them are still few triangles, and ants work right by them. */
const PIECE_LOD = 0;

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
    const placements = new Float32Array(count * COPY_FLOATS);
    const pile = radiusMm * PILE_SHARE;
    const fill = count / maxPieces;
    for (let k = 0; k < count; k++) {
      const r = pile * Math.sqrt((k + 0.5) / maxPieces);
      const angle = k * GOLDEN_ANGLE;
      const px = cx + r * Math.cos(angle);
      const pz = cz + r * Math.sin(angle);
      const p = k * COPY_FLOATS;
      placements[p] = px;
      placements[p + 1] = this.#heightAt(px, pz) + MOUND_MM * fill * (1 - (r / pile) ** 2);
      placements[p + 2] = pz;
      placements[p + 3] = copyHash(k, 2) * Math.PI * 2;
      placements[p + 4] = 1 + SIZE_SPREAD * (2 * copyHash(k, 1) - 1);
    }
    return bakeCopies(source, placements, count);
  }
}
