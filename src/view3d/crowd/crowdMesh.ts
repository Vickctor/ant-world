import type { BufferGeometry, Matrix4 } from '../gfx/three';
import { Matrix3, Vector3 } from '../gfx/three';

/** Geometry of one crowd mesh: one rigid bone per vertex. */
export interface CrowdMeshData {
  readonly positions: Float32Array;
  readonly normals: Float32Array;
  /** Two floats per vertex: bone index, body part (a column of the colour table). */
  readonly bonePart: Float32Array;
  /** The triangles' corners; without it every three vertices are one. */
  readonly index?: Uint32Array;
  /** How its surface looks (MR-03, MR-06); the loading placeholder has none. */
  readonly shell?: CrowdShell;
  readonly triangleCount: number;
}

/** How a smooth creature's surface looks, vertex by vertex. */
export interface CrowdShell {
  /** Three floats per vertex: times the part's colour in the table. */
  readonly tint: Float32Array;
  /** Two floats per vertex: roughness, and how much light shines through. */
  readonly surface: Float32Array;
  /** What lies over the whole shell; the ants' when left out. */
  readonly coat?: CrowdCoat;
}

/** A shell's metal sheen, its varnish and its down (0 … 1 each). */
export interface CrowdCoat {
  readonly metalness: number;
  readonly clearcoat: number;
  readonly sheen: number;
}

/** Puts parts (`SurfaceMesh` geometries) on their bones, one after the other, into one mesh. */
export class CrowdMeshWriter {
  readonly #positions: number[] = [];
  readonly #normals: number[] = [];
  readonly #bonePart: number[] = [];
  readonly #tint: number[] = [];
  readonly #surface: number[] = [];
  readonly #index: number[] = [];
  readonly #tableColor: (part: number) => readonly [number, number, number];

  /** `tableColor`: a part's colour in the table (linear); the tints are measured from it. */
  constructor(tableColor: (part: number) => readonly [number, number, number]) {
    this.#tableColor = tableColor;
  }

  /** Adds `geometry`, placed in the rest pose by `at`, to `bone`. */
  add(geometry: BufferGeometry, at: Matrix4, bone: number): void {
    const first = this.#positions.length / 3;
    const read = (name: string) => geometry.getAttribute(name);
    const [position, normal, color] = [read('position'), read('normal'), read('color')];
    const [surface, part] = [read('surface'), read('part')];
    const turn = new Matrix3().getNormalMatrix(at);
    const v = new Vector3();
    for (let i = 0; i < position.count; i++) {
      v.fromBufferAttribute(position, i).applyMatrix4(at);
      this.#positions.push(v.x, v.y, v.z);
      v.fromBufferAttribute(normal, i).applyMatrix3(turn).normalize();
      this.#normals.push(v.x, v.y, v.z);
      this.#bonePart.push(bone, part.getX(i));
      const [r, g, b] = this.#tableColor(part.getX(i));
      this.#tint.push(color.getX(i) / r, color.getY(i) / g, color.getZ(i) / b);
      this.#surface.push(surface.getX(i), surface.getY(i));
    }
    const corners = geometry.getIndex();
    for (let i = 0; i < (corners?.count ?? 0); i++)
      this.#index.push(first + (corners?.getX(i) ?? 0));
  }

  finish(): CrowdMeshData {
    return {
      positions: new Float32Array(this.#positions),
      normals: new Float32Array(this.#normals),
      bonePart: new Float32Array(this.#bonePart),
      index: new Uint32Array(this.#index),
      shell: { tint: new Float32Array(this.#tint), surface: new Float32Array(this.#surface) },
      triangleCount: this.#index.length / 3,
    };
  }
}
