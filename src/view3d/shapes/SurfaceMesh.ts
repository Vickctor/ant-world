import { BufferAttribute, BufferGeometry, Vector3 } from '../gfx/three';

/** The look of a surface: linear colour, roughness, and how much light shines through (0–1). */
export interface SurfaceLook {
  readonly color: readonly [number, number, number];
  readonly roughness: number;
  readonly soft: number;
  /** A number for the whole surface, for the crowd's colour table (crowd/antColors.ts). */
  readonly part?: number;
}

/** How finely surfaces are cut up. */
export interface MeshDetail {
  /** Times the rows and the columns asked for. */
  readonly rows: number;
  readonly cols: number;
  /** Never fewer than these. */
  readonly minRows: number;
  readonly minCols: number;
  readonly hairs: boolean;
}

function evenDetail(detail: number): MeshDetail {
  return { rows: detail, cols: detail, minRows: 4, minCols: 5, hairs: detail >= 1 };
}

/** A place on a grid surface, written into `out`; returns its look. */
export type GridPoint = (u: number, v: number, out: Vector3) => SurfaceLook;

/**
 * Collects surfaces into one indexed mesh. Vertices carry a colour and a `surface` pair
 * (roughness, softness), so one material draws chitin, eyes and hairs together.
 */
export class SurfaceMesh {
  readonly detail: MeshDetail;
  readonly #positions: number[] = [];
  readonly #normals: number[] = [];
  readonly #colors: number[] = [];
  readonly #surface: number[] = [];
  readonly #indices: number[] = [];
  readonly #parts: number[] = [];

  /** As a number below 1, `detail` thins the grids and leaves the hairs out. */
  constructor(detail: number | MeshDetail = 1) {
    this.detail = typeof detail === 'number' ? evenDetail(detail) : detail;
  }

  get triangles(): number {
    return this.#indices.length / 3;
  }

  /**
   * A grid of `fullRows` × `fullCols` cells (at full detail) over (u, v) in 0–1. `wrap` closes it along v. The faces
   * look along ∂u × ∂v; `flip` turns them.
   */
  grid(
    fullRows: number,
    fullCols: number,
    point: GridPoint,
    options: { readonly wrap?: boolean; readonly flip?: boolean } = {},
  ): this {
    const rows = Math.max(this.detail.minRows, Math.round(fullRows * this.detail.rows));
    const cols = Math.max(this.detail.minCols, Math.round(fullCols * this.detail.cols));
    const first = this.#positions.length / 3;
    const p = new Vector3();
    for (let i = 0; i <= rows; i++) {
      for (let j = 0; j <= cols; j++) {
        const v = options.wrap && j === cols ? 0 : j / cols;
        const look = point(i / rows, v, p);
        this.#positions.push(p.x, p.y, p.z);
        this.#normals.push(0, 0, 0);
        this.#colors.push(...look.color);
        this.#surface.push(look.roughness, look.soft);
        this.#parts.push(look.part ?? 0);
      }
    }
    const from = this.#indices.length;
    this.#faces(first, rows, cols, options.flip ?? false);
    this.#smooth(from);
    if (options.wrap) this.#weld(first, rows, cols);
    this.#normalize(first);
    return this;
  }

  #faces(first: number, rows: number, cols: number, flip: boolean): void {
    const stride = cols + 1;
    for (let i = 0; i < rows; i++) {
      for (let j = 0; j < cols; j++) {
        const a = first + i * stride + j;
        const b = a + stride;
        if (flip) this.#indices.push(a, a + 1, b, a + 1, b + 1, b);
        else this.#indices.push(a, b, a + 1, a + 1, b, b + 1);
      }
    }
  }

  /** A hair: a thin three-sided spike from `root` along `direction`. */
  spike(root: Vector3, direction: Vector3, radius: number, look: SurfaceLook): this {
    if (!this.detail.hairs) return this;
    const first = this.#positions.length / 3;
    const axis = direction.clone().normalize();
    const side = new Vector3(axis.y, axis.z, axis.x).cross(axis).normalize();
    const other = axis.clone().cross(side);
    for (let k = 0; k < 3; k++) {
      const angle = (k / 3) * Math.PI * 2;
      const out = side
        .clone()
        .multiplyScalar(Math.cos(angle))
        .addScaledVector(other, Math.sin(angle));
      this.#push(root.clone().addScaledVector(out, radius), out, look);
    }
    this.#push(root.clone().add(direction), axis, look);
    for (let k = 0; k < 3; k++) this.#indices.push(first + k, first + ((k + 1) % 3), first + 3);
    return this;
  }

  build(): BufferGeometry {
    const geometry = new BufferGeometry();
    const attribute = (values: number[], size: number) =>
      new BufferAttribute(new Float32Array(values), size);
    geometry.setAttribute('position', attribute(this.#positions, 3));
    geometry.setAttribute('normal', attribute(this.#normals, 3));
    geometry.setAttribute('color', attribute(this.#colors, 3));
    geometry.setAttribute('surface', attribute(this.#surface, 2));
    geometry.setAttribute('part', attribute(this.#parts, 1));
    geometry.setIndex(new BufferAttribute(new Uint32Array(this.#indices), 1));
    geometry.computeBoundingSphere();
    return geometry;
  }

  #push(position: Vector3, normal: Vector3, look: SurfaceLook): void {
    this.#positions.push(position.x, position.y, position.z);
    this.#normals.push(normal.x, normal.y, normal.z);
    this.#colors.push(...look.color);
    this.#surface.push(look.roughness, look.soft);
    this.#parts.push(look.part ?? 0);
  }

  /** Adds every new face's area-weighted normal to its corners. */
  #smooth(fromIndex: number): void {
    const [a, b, c] = [new Vector3(), new Vector3(), new Vector3()];
    for (let i = fromIndex; i < this.#indices.length; i += 3) {
      const corners = [this.#indices[i], this.#indices[i + 1], this.#indices[i + 2]] as number[];
      const [ia = 0, ib = 0, ic = 0] = corners;
      a.fromArray(this.#positions, ia * 3);
      b.fromArray(this.#positions, ib * 3).sub(a);
      c.fromArray(this.#positions, ic * 3).sub(a);
      b.cross(c);
      for (const corner of corners) this.#addNormal(corner, b);
    }
  }

  /** The first and last column of a closed grid are the same line: they share normals. */
  #weld(first: number, rows: number, cols: number): void {
    const n = new Vector3();
    const m = new Vector3();
    for (let i = 0; i <= rows; i++) {
      const a = first + i * (cols + 1);
      n.fromArray(this.#normals, a * 3);
      m.fromArray(this.#normals, (a + cols) * 3);
      this.#addNormal(a, m);
      this.#addNormal(a + cols, n);
    }
  }

  #addNormal(vertex: number, n: Vector3): void {
    const at = vertex * 3;
    this.#normals[at] = (this.#normals[at] ?? 0) + n.x;
    this.#normals[at + 1] = (this.#normals[at + 1] ?? 0) + n.y;
    this.#normals[at + 2] = (this.#normals[at + 2] ?? 0) + n.z;
  }

  #normalize(first: number): void {
    const n = new Vector3();
    for (let v = first; v < this.#normals.length / 3; v++) {
      n.fromArray(this.#normals, v * 3);
      if (n.lengthSq() < 1e-24) n.set(0, 1, 0);
      n.normalize().toArray(this.#normals, v * 3);
    }
  }
}
