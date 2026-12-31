import { antShape } from '../bird/BeakMorsel';
import type { GroundVeil } from '../gfx/GardenVeil';
import { PIT_SKIRT, PitMaterial } from '../gfx/materials/PitMaterial';
import { SunkenMaterial } from '../gfx/materials/SunkenMaterial';
import { BufferAttribute, BufferGeometry, Group, Mesh } from '../gfx/three';
import { STRIKE, strikeAt } from './pitStrike';
import { SandSpray } from './SandSpray';

const [RINGS, SIDES] = [8, 40];
/** Over the ground, so that it is not in it (mm). */
const OVER_MM = 0.4;
/** A pit just begun is so much of the full one across. */
const BEGUN = 0.5;
const ANT_SHADE = [0.012, 0.008, 0.006] as const;

export interface PitShape {
  readonly radiusMm: number;
  readonly depthMm: number;
}

/** One pit as it is now. */
export interface PitShown {
  readonly x: number;
  readonly z: number;
  /** How far it is dug, 0 … 1. */
  readonly dug: number;
}

/**
 * An antlion's pit (MV-04, ADR-0175): the funnel on the ground, the larva's jaws in the sand at
 * its bottom, and, while it strikes, the sand it throws and the ant that slides down to it.
 */
export class PitView {
  readonly object = new Group();
  readonly #heightAt: (x: number, z: number) => number;
  readonly #shape: PitShape;
  readonly #funnel: PitMaterial;
  readonly #disc: Mesh;
  readonly #larva: Mesh;
  readonly #ant: Mesh;
  readonly #skin = new SunkenMaterial(0.55);
  readonly #spray: SandSpray;
  #laid = '';
  #groundMm = 0;
  #dug = -1;
  /** When the strike it shows began (s on the view's clock), and from where the ant slid. */
  #strike: { readonly at: number; readonly from: number; readonly ant: boolean } | null = null;

  /** `larva`: what shows of it, its jaws up, the sand's surface at y = 0; with `shade`. */
  constructor(
    heightAt: (x: number, z: number) => number,
    shape: PitShape,
    larva: BufferGeometry,
    veil: GroundVeil,
  ) {
    this.#funnel = new PitMaterial(veil);
    this.#heightAt = heightAt;
    this.#shape = shape;
    this.#disc = new Mesh(new BufferGeometry(), this.#funnel);
    this.#disc.receiveShadow = true;
    this.#larva = new Mesh(larva, this.#skin);
    this.#ant = new Mesh(shaded(antShape()), this.#skin);
    this.#spray = new SandSpray();
    // One after the other: the pit, then what is in it.
    this.#disc.renderOrder = 1;
    for (const inside of [this.#larva, this.#ant]) inside.renderOrder = 2;
    this.object.name = 'AntlionPit';
    this.object.visible = false;
    this.object.add(this.#disc, this.#larva, this.#ant, this.#spray.mesh);
  }

  /** Shows the pit; null: there is none. */
  sync(pit: PitShown | null): void {
    this.object.visible = pit !== null;
    if (!pit) {
      this.#laid = '';
      this.#strike = null;
      return;
    }
    const laid = `${pit.x},${pit.z}`;
    if (laid !== this.#laid) this.#lay(pit);
    this.#laid = laid;
    if (pit.dug === this.#dug) return;
    this.#dug = pit.dug;
    const [radius, depth] = this.#size;
    this.#funnel.radius.value = radius;
    this.#funnel.depth.value = depth;
    this.#skin.pit.value.set(pit.x, this.#groundMm, pit.z, radius);
    this.#larva.position.y = 0.6 - depth;
  }

  /** The larva strikes now (`s` on the view's clock); `ant`: at one it catches. */
  strike(s: number, turn: number, ant: boolean): void {
    this.#strike = { at: s, from: turn, ant };
  }

  /** It strikes at `s` (MV-06). */
  strikesAt(s: number): boolean {
    const since = s - (this.#strike?.at ?? Number.NEGATIVE_INFINITY);
    return this.object.visible && since >= 0 && since < STRIKE.lastsS;
  }

  /** Every frame, at `s` seconds of the view's clock. */
  update(s: number): void {
    if (!this.object.visible) return;
    const began = this.#strike;
    const since = began ? s - began.at : STRIKE.lastsS;
    if (!began || since < 0 || since >= STRIKE.lastsS) {
      this.#strike = null;
      this.#ant.visible = false;
      this.#spray.hide();
      // It lies still, but for its jaws.
      this.#larva.rotation.set(0, 0.04 * Math.sin(s * 0.7), 0);
      return;
    }
    const [radius, depth] = this.#size;
    const { out, jerk, sunk, squirm } = strikeAt(since);
    const [sin, cos] = [Math.sin(began.from), Math.cos(began.from)];
    this.#larva.rotation.set(0, Math.atan2(-sin, cos), 0.5 * jerk);
    this.#ant.visible = began.ant && sunk < 1;
    this.#ant.position.set(
      cos * out * radius,
      -depth * (1 - out) + 0.7 - 1.8 * sunk,
      sin * out * radius,
    );
    // Its head to the rim: it runs upwards as it slides.
    this.#ant.rotation.set(-0.5, Math.atan2(cos, sin) + squirm, 0);
    this.#spray.show(since, began.from, radius, depth);
  }

  dispose(): void {
    this.#disc.geometry.dispose();
    this.#larva.geometry.dispose();
    this.#ant.geometry.dispose();
    this.#funnel.dispose();
    this.#skin.dispose();
    this.#spray.dispose();
  }

  get #size(): readonly [number, number] {
    const { radiusMm, depthMm } = this.#shape;
    return [radiusMm * (BEGUN + (1 - BEGUN) * this.#dug), Math.max(0.5, depthMm * this.#dug)];
  }

  /** The disc follows the ground under it. */
  #lay({ x, z }: PitShown): void {
    this.#dug = -1;
    this.#groundMm = this.#heightAt(x, z) + OVER_MM;
    this.object.position.set(x, this.#groundMm, z);
    this.#disc.geometry.dispose();
    this.#disc.geometry = drapedDisc(
      this.#shape.radiusMm * PIT_SKIRT,
      (dx, dz) => this.#heightAt(x + dx, z + dz) + OVER_MM - this.#groundMm,
    );
  }
}

/** A disc of `radius` round the origin, at the height `at` gives. */
function drapedDisc(radius: number, at: (x: number, z: number) => number): BufferGeometry {
  const position: number[] = [0, at(0, 0), 0];
  const index: number[] = [];
  for (let ring = 1; ring <= RINGS; ring++) {
    for (let side = 0; side < SIDES; side++) {
      const turn = (side / SIDES) * Math.PI * 2;
      const [x, z] = [
        (Math.cos(turn) * radius * ring) / RINGS,
        (Math.sin(turn) * radius * ring) / RINGS,
      ];
      position.push(x, at(x, z), z);
      const next = (side + 1) % SIDES;
      const [here, beside] = [1 + (ring - 1) * SIDES + side, 1 + (ring - 1) * SIDES + next];
      if (ring === 1) index.push(0, beside, here);
      else index.push(here - SIDES, beside, here, here - SIDES, beside - SIDES, beside);
    }
  }
  const disc = new BufferGeometry();
  disc.setAttribute('position', new BufferAttribute(new Float32Array(position), 3));
  disc.setIndex(index);
  disc.computeVertexNormals();
  return disc;
}

function shaded(shape: BufferGeometry): BufferGeometry {
  const count = shape.getAttribute('position').count;
  const shade = Float32Array.from({ length: count * 3 }, (_, k) => ANT_SHADE[k % 3] ?? 0);
  return shape.setAttribute('shade', new BufferAttribute(shade, 3));
}
