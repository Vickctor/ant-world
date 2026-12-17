import { Color, Mesh, MeshStandardNodeMaterial, SphereGeometry } from '../gfx/three';

/** Fresh loam, lighter than the hole's dark. */
const SOIL_COLOR = 0xa48260;

/** Where the plug lies and how big it is when the hole is full (mm). */
export interface PlugShape {
  readonly x: number;
  readonly y: number;
  readonly z: number;
  readonly radiusMm: number;
  readonly heightMm: number;
}

/**
 * The soil the workers fill the nest entrance with (MS-07, ADR-0073): a low lump in the hole,
 * growing as they fill it and shrinking as they dig it open. One draw; none while it is open.
 */
export class SoilPlug {
  readonly object: Mesh;
  readonly #shape: PlugShape;
  #filled = -1;

  constructor(shape: PlugShape) {
    this.#shape = shape;
    const geometry = new SphereGeometry(1, 14, 8, 0, Math.PI * 2, 0, Math.PI / 2);
    const material = new MeshStandardNodeMaterial({ roughness: 1, metalness: 0 });
    material.color = new Color(SOIL_COLOR);
    this.object = new Mesh(geometry, material);
    this.object.name = 'SoilPlug';
    this.object.visible = false;
    this.object.position.set(shape.x, shape.y, shape.z);
  }

  /** How far the hole is filled, 0 … 1. */
  set(filled: number): void {
    const f = Math.min(1, Math.max(0, filled));
    if (f === this.#filled) return;
    this.#filled = f;
    this.object.visible = f > 0;
    const { radiusMm, heightMm } = this.#shape;
    const r = radiusMm * (0.4 + 0.6 * f);
    this.object.scale.set(r, Math.max(0.01, heightMm * f), r);
  }

  dispose(): void {
    this.object.geometry.dispose();
    (this.object.material as MeshStandardNodeMaterial).dispose();
  }
}
