import { SoilMaterial, type SoilSurface, type SoilWetArea } from '../gfx/materials/SoilMaterial';
import { BufferAttribute, BufferGeometry, Group, Mesh, PlaneGeometry } from '../gfx/three';
import { SOIL_LOOKS } from './soilPalette';

export type { SoilWetArea };

/** The front wall's faces (mm). */
const FRONT_CELL_MM = 4;

/** One meshed soil chunk, as the meshing service delivers it (positions in slice mm). */
export interface SoilChunkMesh {
  readonly positions: Float32Array;
  readonly normals: Float32Array;
  /** Four bytes per vertex: material id, depth behind the cut face, occlusion, spare. */
  readonly soil: Uint8Array;
  readonly indices: Uint16Array;
}

/** The earth round the slice laps over its rim by this much, this far before it (mm). */
const RIM_MM = 2.4;
const OVER_MM = 0.05;

/**
 * The nest slice's soil: one mesh per chunk, so a dug voxel re-uploads only the chunks it
 * touches. Chunks receive shadows but cast none (the light comes from the viewer's side).
 * Moist soil is darker (M1-09).
 */
export class SoilView {
  readonly object = new Group();
  readonly #material: SoilMaterial;
  /** The earth round the slice; made with it. */
  #around: SoilMaterial | null = null;
  readonly #wet: SoilWetArea;
  readonly #surface: SoilSurface | null;
  readonly #chunks = new Map<number, Mesh>();
  #moistureVersion = -1;

  constructor(wet: SoilWetArea, surface: SoilSurface | null = null) {
    this.object.name = 'Soil';
    this.#wet = wet;
    this.#surface = surface;
    this.#material = new SoilMaterial(SOIL_LOOKS, wet, surface);
  }

  /** The nest's moisture (a cached port answer): uploaded when its version changed. */
  setMoisture(values: Float32Array, version: number): void {
    if (version === this.#moistureVersion) return;
    this.#moistureVersion = version;
    this.#material.setMoisture(values);
    this.#around?.setMoisture(values);
  }

  /** How white the garden lies under snow, 0 … 1 (M4-01b): a band along the slice's top. */
  setSnow(cover: number): void {
    this.#material.snow.value = cover;
    if (this.#around) this.#around.snow.value = cover;
  }

  get chunkCount(): number {
    return this.#chunks.size;
  }

  get triangleCount(): number {
    let triangles = 0;
    for (const chunk of this.#chunks.values()) {
      triangles += (chunk.geometry.index?.count ?? 0) / 3;
    }
    return triangles;
  }

  /**
   * The slice's front seen from inside (M9-03): a wall of the same soil, `width × height` mm at
   * `z`, looking back into the nest. `materialAt`: the soil at (x, y) mm. Hidden until shown.
   */
  frontWall(
    [width, height, z]: readonly [number, number, number],
    materialAt: (x: number, y: number) => number,
  ): Mesh {
    const made = new PlaneGeometry(width, height, width / FRONT_CELL_MM, height / FRONT_CELL_MM);
    made.rotateY(Math.PI).translate(width / 2, height / 2, z);
    const { count } = made.attributes.position as BufferAttribute;
    const soil = new Uint8Array(count * 4);
    const at = made.attributes.position as BufferAttribute;
    for (let k = 0; k < count; k++) {
      soil.set([materialAt(at.getX(k), at.getY(k)), 255, 255, 0], k * 4);
    }
    made.setAttribute('soil', new BufferAttribute(soil, 4, true));
    const wall = new Mesh(made, this.#material);
    wall.name = 'SoilFront';
    wall.visible = false;
    return wall;
  }

  /** Prototype: the cut earth goes on past the slice to the picture's edges, fading into the dark. */
  surroundings(
    width: number,
    height: number,
    z: number,
    materialAt: (x: number, y: number) => number,
  ): Mesh {
    const reach = 460;
    const cell = 4;
    const positions: number[] = [];
    const normals: number[] = [];
    const soil: number[] = [];
    const index: number[] = [];
    const quad = (x0: number, x1: number, y0: number, y1: number) => {
      const nx = Math.ceil((x1 - x0) / (cell * 4));
      const ny = Math.ceil((y1 - y0) / cell);
      const first = positions.length / 3;
      for (let j = 0; j <= ny; j++)
        for (let i = 0; i <= nx; i++) {
          const x = x0 + ((x1 - x0) * i) / nx;
          const y = y0 + ((y1 - y0) * j) / ny;
          const wave = 5 * Math.sin(x * 0.021) + 3 * Math.sin(x * 0.057 + 1);
          const inX = Math.min(width - 1, Math.max(1, x));
          const out = Math.hypot(x - inX, Math.min(0, y));
          const shift = Math.min(1, out / 40) * wave;
          const away = Math.min(1, out / reach);
          positions.push(x, y, z + OVER_MM);
          normals.push(0, 0, 1);
          soil.push(
            materialAt(inX, Math.min(height - 1, Math.max(1, y + shift))),
            0,
            255 * (1 - away * 1),
            0,
          );
        }
      for (let j = 0; j < ny; j++)
        for (let i = 0; i < nx; i++) {
          const a = first + j * (nx + 1) + i;
          index.push(a, a + 1, a + nx + 2, a, a + nx + 2, a + nx + 1);
        }
    };
    // Over the slice's own rim, whose normals bend round its corner: they showed as a line.
    quad(-reach, RIM_MM, -reach, height);
    quad(width - RIM_MM, width + reach, -reach, height);
    quad(RIM_MM, width - RIM_MM, -reach, RIM_MM);
    const made = new BufferGeometry();
    made.setAttribute('position', new BufferAttribute(new Float32Array(positions), 3));
    made.setAttribute('normal', new BufferAttribute(new Float32Array(normals), 3));
    made.setAttribute('soil', new BufferAttribute(new Uint8Array(soil), 4, true));
    made.setIndex(index);
    const surface = this.#surface && { ...this.#surface, flat: true };
    this.#around ??= new SoilMaterial(SOIL_LOOKS, this.#wet, surface);
    const mesh = new Mesh(made, this.#around);
    // Nothing stands before it, so it asks for no shadows: it fills half the picture.
    mesh.name = 'SoilSurroundings';
    return mesh;
  }

  /** Adds or replaces the chunk with this key; an empty chunk is removed. */
  setChunk(key: number, data: SoilChunkMesh): void {
    const existing = this.#chunks.get(key);
    if (data.indices.length === 0) {
      if (existing) {
        existing.geometry.dispose();
        this.object.remove(existing);
        this.#chunks.delete(key);
      }
      return;
    }
    const geometry = new BufferGeometry();
    geometry.setAttribute('position', new BufferAttribute(data.positions, 3));
    geometry.setAttribute('normal', new BufferAttribute(data.normals, 3));
    geometry.setAttribute('soil', new BufferAttribute(data.soil, 4, true));
    geometry.setIndex(new BufferAttribute(data.indices, 1));
    geometry.computeBoundingSphere();

    if (existing) {
      existing.geometry.dispose();
      existing.geometry = geometry;
      return;
    }
    const mesh = new Mesh(geometry, this.#material);
    mesh.receiveShadow = true;
    mesh.castShadow = false;
    mesh.name = `SoilChunk${key}`;
    this.#chunks.set(key, mesh);
    this.object.add(mesh);
  }

  dispose(): void {
    for (const chunk of this.#chunks.values()) {
      chunk.geometry.dispose();
    }
    this.#chunks.clear();
    this.#material.dispose();
    this.#around?.dispose();
  }
}
