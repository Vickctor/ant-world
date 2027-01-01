import type { MarksInfo } from '@application/SimulationPort';
import type { MarkKind } from '@domain/world/MarkRegistry';
import {
  BufferAttribute,
  BufferGeometry,
  Color,
  DoubleSide,
  Group,
  Mesh,
  MeshBasicNodeMaterial,
} from '../gfx/three';
import type { HeightAt } from '../picking/GroundPicker';
import { DASHED, drawn, type RingPattern, slotPattern, WHOLE } from './signPattern';
import { PLAN_COLOR, POST_COLOR, squadColor } from './squadColors';

/** Points round a mark's rim, and rings from its centre out (the fill follows the ground). */
const SEGMENTS = 64;
const RINGS = 6;
/** The rim's width, as a share of the radius. */
const RIM_SHARE = 0.12;
/** Lifted off the ground, so neither sinks into it (mm). */
const LIFT_MM = 0.4;
/** The squads' places by slot (MS-05b). */
const SQUAD_KINDS = ['squad1', 'squad2', 'squad3'] as const;
type SquadKind = (typeof SQUAD_KINDS)[number];
/** What is drawn: the player's marks, a planned squad's place, and the squads' places. */
export type ShownKind = MarkKind | 'plan' | 'post' | SquadKind;
const KINDS = ['gather', 'avoid', 'plan', 'post', ...SQUAD_KINDS] as const;

/** The kind squad `slot`'s place is drawn as. */
export const squadKind = (slot: number): ShownKind =>
  SQUAD_KINDS[(slot - 1) % SQUAD_KINDS.length] ?? 'plan';

/** A circle on the garden (mm). */
export interface Circle {
  readonly x: number;
  readonly z: number;
  readonly radiusMm: number;
}

/** Each kind's colour, and its rim's pattern for those who do not tell the colours apart. */
const STYLE: Readonly<Record<ShownKind, { readonly color: Color; readonly rim: RingPattern }>> = {
  gather: { color: new Color(0.42, 0.78, 0.3), rim: WHOLE },
  avoid: { color: new Color(0.86, 0.26, 0.2), rim: DASHED },
  plan: { color: PLAN_COLOR, rim: WHOLE },
  post: { color: POST_COLOR, rim: WHOLE },
  squad1: { color: squadColor(1), rim: slotPattern(1) },
  squad2: { color: squadColor(2), rim: slotPattern(2) },
  squad3: { color: squadColor(3), rim: slotPattern(3) },
};
const FILL_OPACITY = 0.2;
const RIM_OPACITY = 0.85;
const AIM_OPACITY = 0.55;
/** Drawn after the ground and the grass; the rim over everything, so it always shows. */
const RENDER_ORDER = 9;

interface KindMeshes {
  readonly fill: Mesh;
  readonly rim: Mesh;
}

/**
 * The player's marks on the garden (M1-08): a soft disc and a bright rim for each, laid on
 * the ground, green to gather, red and dashed to avoid, and the squads' places in their colours
 * and in as many arcs as their slot (MS-05b, M11-03);
 * and, while a tool is armed, the ring it would place under the pointer. Rebuilt when they
 * change; one fill and one rim mesh per kind, so at most fourteen draws however many marks.
 */
export class MarkerView {
  readonly object = new Group();
  readonly #heightAt: HeightAt;
  readonly #meshes: Readonly<Record<ShownKind, KindMeshes>>;
  readonly #aim: Mesh;
  readonly #aimMaterials: Readonly<Record<ShownKind, MeshBasicNodeMaterial>>;
  readonly #aimIndex = byKind((kind) => new BufferAttribute(rimIndex(1, STYLE[kind].rim), 1));
  #version = -1;
  #postsKey = '';
  readonly #places = new Map<ShownKind, Circle>();

  constructor(heightAt: HeightAt) {
    this.#heightAt = heightAt;
    this.object.name = 'Marks';
    const meshes = (kind: ShownKind): KindMeshes => {
      const fill = new Mesh(new BufferGeometry(), material(kind, FILL_OPACITY, true));
      const rim = new Mesh(new BufferGeometry(), material(kind, RIM_OPACITY, false));
      for (const mesh of [fill, rim]) {
        mesh.renderOrder = RENDER_ORDER;
        mesh.frustumCulled = false;
        mesh.visible = false;
        this.object.add(mesh);
      }
      return { fill, rim };
    };
    this.#meshes = byKind(meshes);
    this.#aimMaterials = byKind((kind) => material(kind, AIM_OPACITY, false));
    const aim = new BufferGeometry();
    aim.setAttribute('position', new BufferAttribute(new Float32Array(SEGMENTS * 2 * 3), 3));
    aim.setIndex(this.#aimIndex.gather);
    this.#aim = new Mesh(aim, this.#aimMaterials.gather);
    this.#aim.renderOrder = RENDER_ORDER + 1;
    this.#aim.frustumCulled = false;
    this.#aim.visible = false;
    this.object.add(this.#aim);
  }

  /** Follows the model's marks (a cached port answer): rebuilds when they changed. */
  sync(info: MarksInfo | null): void {
    const version = info?.version ?? -1;
    if (version === this.#version) return;
    this.#version = version;
    const marks = info?.marks ?? [];
    for (const kind of ['gather', 'avoid'] as const) {
      this.#draw(
        kind,
        marks.filter((mark) => mark.kind === kind),
      );
    }
  }

  /** The places of the planned squad and of the squads, where there are any (MS-05b). */
  syncSquads(plan: Circle | null, squads: readonly (Circle & { readonly slot: number })[]): void {
    this.#place('plan', plan);
    SQUAD_KINDS.forEach((kind, k) => {
      this.#place(kind, squads.find(({ slot }) => slot === k + 1) ?? null);
    });
  }

  /** The guard posts' places (MS-10): redrawn when one is marked or taken away. */
  syncPosts(posts: readonly Circle[]): void {
    const key = posts.map(({ x, z }) => `${x} ${z}`).join();
    if (key === this.#postsKey) return;
    this.#postsKey = key;
    this.#draw('post', posts);
  }

  #place(kind: ShownKind, circle: Circle | null): void {
    const last = this.#places.get(kind);
    if (circle?.x === last?.x && circle?.z === last?.z) return;
    if (circle) this.#places.set(kind, circle);
    else this.#places.delete(kind);
    this.#draw(kind, circle ? [circle] : []);
  }

  #draw(kind: ShownKind, circles: readonly Circle[]): void {
    const { fill, rim } = this.#meshes[kind];
    fill.geometry.dispose();
    rim.geometry.dispose();
    fill.geometry = this.#fill(circles);
    rim.geometry = this.#rim(circles, STYLE[kind].rim);
    fill.visible = circles.length > 0;
    rim.visible = circles.length > 0;
  }

  /** The ring a `kind` mark of `radiusMm` would make at (x, z); null hides it. */
  aim(kind: ShownKind | null, x = 0, z = 0, radiusMm = 0): void {
    if (!kind) {
      this.#aim.visible = false;
      return;
    }
    this.#aim.material = this.#aimMaterials[kind];
    this.#aim.geometry.setIndex(this.#aimIndex[kind]);
    const position = this.#aim.geometry.getAttribute('position') as BufferAttribute;
    this.#writeRim(position.array as Float32Array, 0, x, z, radiusMm);
    position.needsUpdate = true;
    this.#aim.visible = true;
  }

  dispose(): void {
    for (const kind of KINDS) {
      const { fill, rim } = this.#meshes[kind];
      for (const mesh of [fill, rim]) {
        mesh.geometry.dispose();
        (mesh.material as MeshBasicNodeMaterial).dispose();
      }
      this.#aimMaterials[kind].dispose();
    }
    this.#aim.geometry.dispose();
  }

  /** Discs: a centre and RINGS rings of SEGMENTS points each, on the ground. */
  #fill(marks: readonly Circle[]): BufferGeometry {
    const perMark = 1 + RINGS * SEGMENTS;
    const positions = new Float32Array(marks.length * perMark * 3);
    const index: number[] = [];
    marks.forEach((mark, m) => {
      const base = m * perMark;
      this.#put(positions, base, mark.x, mark.z);
      for (let r = 1; r <= RINGS; r++) {
        const radius = (mark.radiusMm * r) / RINGS;
        for (let s = 0; s < SEGMENTS; s++) {
          const angle = (s / SEGMENTS) * Math.PI * 2;
          const x = mark.x + Math.cos(angle) * radius;
          const z = mark.z + Math.sin(angle) * radius;
          this.#put(positions, base + 1 + (r - 1) * SEGMENTS + s, x, z);
        }
      }
      for (let s = 0; s < SEGMENTS; s++) {
        const next = (s + 1) % SEGMENTS;
        index.push(base, base + 1 + next, base + 1 + s);
        for (let r = 1; r < RINGS; r++) {
          const inner = base + 1 + (r - 1) * SEGMENTS;
          const outer = inner + SEGMENTS;
          index.push(inner + s, inner + next, outer + s, inner + next, outer + next, outer + s);
        }
      }
    });
    return geometry(positions, index);
  }

  /** Rims: a band of two rings, inner and outer, per mark. */
  #rim(marks: readonly Circle[], pattern: RingPattern): BufferGeometry {
    const positions = new Float32Array(marks.length * SEGMENTS * 2 * 3);
    marks.forEach((mark, m) => {
      this.#writeRim(positions, m * SEGMENTS * 2, mark.x, mark.z, mark.radiusMm);
    });
    const index = rimIndex(marks.length, pattern);
    const built = new BufferGeometry();
    built.setAttribute('position', new BufferAttribute(positions, 3));
    built.setIndex(new BufferAttribute(index, 1));
    return built;
  }

  #writeRim(positions: Float32Array, base: number, x: number, z: number, radius: number): void {
    const inner = radius * (1 - RIM_SHARE);
    for (let s = 0; s < SEGMENTS; s++) {
      const angle = (s / SEGMENTS) * Math.PI * 2;
      const c = Math.cos(angle);
      const n = Math.sin(angle);
      this.#put(positions, base + s * 2, x + c * inner, z + n * inner);
      this.#put(positions, base + s * 2 + 1, x + c * radius, z + n * radius);
    }
  }

  #put(positions: Float32Array, vertex: number, x: number, z: number): void {
    positions[vertex * 3] = x;
    positions[vertex * 3 + 1] = this.#heightAt(x, z) + LIFT_MM;
    positions[vertex * 3 + 2] = z;
  }
}

function byKind<T>(make: (kind: ShownKind) => T): Readonly<Record<ShownKind, T>> {
  return Object.fromEntries(KINDS.map((kind) => [kind, make(kind)])) as Record<ShownKind, T>;
}

function material(kind: ShownKind, opacity: number, onGround: boolean): MeshBasicNodeMaterial {
  const made = new MeshBasicNodeMaterial();
  made.color = STYLE[kind].color;
  made.transparent = true;
  made.opacity = opacity;
  made.depthWrite = false;
  // The fill lies on the ground, behind stones and grass; the rim shows through them.
  made.depthTest = onGround;
  made.side = DoubleSide;
  made.fog = false;
  return made;
}

function geometry(positions: Float32Array, index: readonly number[]): BufferGeometry {
  const built = new BufferGeometry();
  built.setAttribute('position', new BufferAttribute(positions, 3));
  built.setIndex(new BufferAttribute(new Uint32Array(index), 1));
  return built;
}

/** Two triangles per drawn segment of each band of SEGMENTS × (inner, outer) points. */
function rimIndex(marks: number, pattern: RingPattern): Uint32Array {
  const index: number[] = [];
  for (let m = 0; m < marks; m++) {
    const base = m * SEGMENTS * 2;
    for (let s = 0; s < SEGMENTS; s++) {
      if (!drawn(pattern, s, SEGMENTS)) continue;
      const a = base + s * 2;
      const b = base + ((s + 1) % SEGMENTS) * 2;
      index.push(a, b, a + 1, b, b + 1, a + 1);
    }
  }
  return Uint32Array.from(index);
}
