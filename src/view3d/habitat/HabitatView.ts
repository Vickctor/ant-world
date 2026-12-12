import { GlassMaterial } from '../gfx/materials/GlassMaterial';
import {
  BoxGeometry,
  Color,
  Group,
  Mesh,
  MeshStandardNodeMaterial,
  PlaneGeometry,
} from '../gfx/three';

/** Inner size of a glass farm in millimetres; the frame and the desk are built around it. */
export interface HabitatDimensions {
  readonly widthMm: number;
  readonly heightMm: number;
  readonly depthMm: number;
  readonly frameMm: number;
}

const WOOD = new Color(0.36, 0.22, 0.12);
const DESK = new Color(0.3, 0.2, 0.13);
const DESK_MARGIN_MM = 400;

/**
 * The farm's housing: the front glass, the wooden frame and the desk it stands on.
 * The farm's inner volume spans x ∈ [−w/2, w/2], y ∈ [0, h], z ∈ [−d/2, d/2].
 */
export class HabitatView {
  readonly object = new Group();
  readonly #glass = new GlassMaterial();
  readonly #wood = new MeshStandardNodeMaterial({ color: WOOD, roughness: 0.7 });
  readonly #desk = new MeshStandardNodeMaterial({ color: DESK, roughness: 0.85 });
  readonly #geometries: (BoxGeometry | PlaneGeometry)[] = [];

  constructor(size: HabitatDimensions) {
    this.object.name = 'Habitat';
    const { widthMm: w, heightMm: h, depthMm: d, frameMm: f } = size;

    const glass = this.#mesh(new PlaneGeometry(w, h), this.#glass);
    glass.position.set(0, h / 2, d / 2 + 0.5);
    glass.renderOrder = 1;

    const depth = d + 2 * f;
    this.#box(f, h + 2 * f, depth, -w / 2 - f / 2, h / 2);
    this.#box(f, h + 2 * f, depth, w / 2 + f / 2, h / 2);
    this.#box(w, f, depth, 0, h + f / 2);
    this.#box(w, f, depth, 0, -f / 2);

    const desk = this.#mesh(
      new PlaneGeometry(w + 2 * DESK_MARGIN_MM, 2 * DESK_MARGIN_MM),
      this.#desk,
    );
    desk.rotation.x = -Math.PI / 2;
    desk.position.y = -f;
    desk.receiveShadow = true;
  }

  dispose(): void {
    for (const geometry of this.#geometries) {
      geometry.dispose();
    }
    this.#glass.dispose();
    this.#wood.dispose();
    this.#desk.dispose();
  }

  #box(width: number, height: number, depth: number, x: number, y: number): void {
    const box = this.#mesh(new BoxGeometry(width, height, depth), this.#wood);
    box.position.set(x, y, 0);
    box.castShadow = true;
    box.receiveShadow = true;
  }

  #mesh(
    geometry: BoxGeometry | PlaneGeometry,
    material: GlassMaterial | MeshStandardNodeMaterial,
  ): Mesh {
    this.#geometries.push(geometry);
    const mesh = new Mesh(geometry, material);
    this.object.add(mesh);
    return mesh;
  }
}
