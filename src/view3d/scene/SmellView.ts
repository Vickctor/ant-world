import type { SmellInfo, SmellKind } from '@application/playerInfo';
import { DimMaterial, SmellMaterial } from '../gfx/materials/SmellMaterial';
import { BufferAttribute, BufferGeometry, Group, Mesh, PlaneGeometry } from '../gfx/three';

/** The most things smelt at once (`SmellAnswers`), and the wisps of each. */
const SOURCES = 48;
const WISPS = 14;
const CORNERS = 4;
/** The nose opens and closes in about this long (s). */
const OPEN_S = 0.18;
/** In the dark of the nest the picture dims by this share. */
const DARK_SHARE = 0.45;
/** Drawn over everything: first the dimming, then the wisps. */
const RENDER_ORDER = 900;
/** Steps of an irrational part: the wisps of one thing leave evenly, in no pattern. */
const GOLDEN = 0.618034;

/** Each smell's colour; the HUD's words have the same (AntModeHud.module.css). */
const TINTS: Readonly<Record<SmellKind, readonly [number, number, number]>> = {
  food: [1, 0.68, 0.16],
  trail: [0.36, 0.95, 0.72],
  nest: [0.36, 0.62, 1],
  queen: [0.8, 0.46, 1],
  danger: [1, 0.2, 0.14],
};

/** Where a smell is drawn: its place in the model, the ground under it, the view's origin. */
export interface SmellFrame {
  readonly heightAt: (x: number, z: number) => number;
  readonly origin: { readonly x: number; readonly y: number; readonly z: number };
}

/**
 * What the player's ant smells (M9-04, ADR-0124): while she sniffs, the picture dims and wisps of
 * colour rise from what is near. Two draws, and none while she does not.
 */
export class SmellView {
  readonly object = new Group();
  readonly #wisps: Mesh;
  readonly #material = new SmellMaterial();
  readonly #dim: Mesh;
  readonly #dimming = new DimMaterial();
  readonly #source = new Float32Array(SOURCES * WISPS * CORNERS * 4);
  readonly #tint = new Float32Array(SOURCES * WISPS * CORNERS * 3);
  #open = 0;

  constructor() {
    this.#wisps = new Mesh(this.#geometry(), this.#material);
    this.#dim = new Mesh(new PlaneGeometry(2, 2), this.#dimming);
    [this.#dim, this.#wisps].forEach((mesh, k) => {
      mesh.frustumCulled = false;
      mesh.renderOrder = RENDER_ORDER + k;
    });
    this.object.name = 'Smells';
    this.object.add(this.#dim, this.#wisps);
    this.object.visible = false;
  }

  /** What is smelt now (a port answer), a few times a second while she sniffs. */
  show(smells: readonly SmellInfo[], { heightAt, origin }: SmellFrame): void {
    const count = Math.min(SOURCES, smells.length);
    const perSource = WISPS * CORNERS;
    for (let k = 0; k < count; k++) {
      const { kind, x, y, z, strength } = smells[k] as SmellInfo;
      const tint = TINTS[kind];
      const at = [x + origin.x, (y ?? heightAt(x, z)) + origin.y, z + origin.z, strength];
      for (let v = k * perSource; v < (k + 1) * perSource; v++) {
        this.#source.set(at, v * 4);
        this.#tint.set(tint, v * 3);
      }
    }
    const { geometry } = this.#wisps;
    geometry.setDrawRange(0, count * WISPS * 6);
    for (const name of ['source', 'tint']) {
      const buffer = geometry.getAttribute(name);
      if (buffer) (buffer as BufferAttribute).needsUpdate = true;
    }
  }

  /** Each frame; `dark`: in the nest, where little is left to dim. */
  update(dt: number, sniffing: boolean, dark: boolean): void {
    const towards = sniffing ? 1 : 0;
    this.#open += Math.sign(towards - this.#open) * Math.min(dt / OPEN_S, 1);
    this.#open = Math.min(1, Math.max(0, this.#open));
    this.object.visible = this.#open > 0;
    if (!this.object.visible) return;
    this.#material.time.value += dt;
    this.#material.strength.value = this.#open;
    this.#dimming.strength.value = this.#open;
    this.#dimming.share.value = dark ? DARK_SHARE : 1;
  }

  dispose(): void {
    this.#wisps.geometry.dispose();
    this.#dim.geometry.dispose();
    this.#material.dispose();
    this.#dimming.dispose();
  }

  #geometry(): BufferGeometry {
    const quads = SOURCES * WISPS;
    const corner = new Float32Array(quads * CORNERS * 2);
    const wisp = new Float32Array(quads * CORNERS);
    const index = new Uint16Array(quads * 6);
    for (let k = 0; k < quads; k++) {
      const v = k * CORNERS;
      corner.set([-1, -1, 1, -1, 1, 1, -1, 1], v * 2);
      wisp.fill((k * GOLDEN) % 1, v, v + CORNERS);
      index.set([v, v + 1, v + 2, v, v + 2, v + 3], k * 6);
    }
    const geometry = new BufferGeometry();
    const empty = new Float32Array(quads * CORNERS * 3);
    geometry.setAttribute('position', new BufferAttribute(empty, 3));
    geometry.setAttribute('source', new BufferAttribute(this.#source, 4));
    geometry.setAttribute('tint', new BufferAttribute(this.#tint, 3));
    geometry.setAttribute('corner', new BufferAttribute(corner, 2));
    geometry.setAttribute('wisp', new BufferAttribute(wisp, 1));
    geometry.setIndex(new BufferAttribute(index, 1));
    geometry.setDrawRange(0, 0);
    return geometry;
  }
}
