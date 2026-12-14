import type { BroodInfo } from '@application/SimulationPort';
import type { BroodStage } from '@domain/colony/Brood';
import type { AssetHandle, AssetId, AssetLoader } from '../assets/AssetLoader';
import { bakeCopies, COPY_FLOATS, copyHash } from '../assets/bakeCopies';
import { BufferGeometry, Group, Mesh } from '../gfx/three';

/** The young's models (docs/ASSETS.md), one per stage. */
const MODELS: Readonly<Record<BroodStage, AssetId<'prop'>>> = {
  egg: 'brood_egg',
  larva: 'brood_larva',
  pupa: 'brood_pupa',
};
const STAGES: readonly BroodStage[] = ['egg', 'larva', 'pupa'];
/**
 * The level of detail per stage: eggs are tiny and many, so the middle one; larvae and pupae
 * are seen up close in the chamber, and there are fewer of them.
 */
const ITEM_LOD: Readonly<Record<BroodStage, number>> = { egg: 1, larva: 0, pupa: 0 };
/**
 * A newly hatched larva's size, as a share of a grown one's: a little bigger than the egg it
 * left, so it shows in the pile.
 */
const LARVA_START = 0.5;
/** Larvae are redrawn when their growth moves on by this much. */
const LARVA_STEP = 0.1;
/** How much the young of a pile differ in size (share, ±). */
const SIZE_SPREAD = 0.12;
const GOLDEN_ANGLE = Math.PI * (3 - Math.sqrt(5));
const NO_COHORTS: BroodInfo['cohorts'] = [];

/** One stage's pile on the chamber floor (slice mm). */
export interface BroodPile {
  /** The middle of the pile. */
  readonly x: number;
  readonly z: number;
  /** How far it spreads along the floor and into the slice before the young stack up. */
  readonly spreadX: number;
  readonly spreadZ: number;
  /** Room each young one takes on the floor (mm) and how high a layer stacks (mm). */
  readonly spacing: number;
  readonly layer: number;
}

/** One brood chamber's piles: a pile per stage, and the floor's height under them. */
export interface BroodChamberLayout {
  /** The chamber's zone (Zone.id): the cohorts lying there go to its piles. */
  readonly zone: number;
  readonly piles: Readonly<Record<BroodStage, BroodPile>>;
  /** The chamber floor's height (slice mm) at x. */
  readonly floorAt: (x: number) => number;
}

/** Where the young lie (M2-02: in every brood chamber); the first takes any other zone's. */
export interface BroodLayout {
  readonly chambers: readonly BroodChamberLayout[];
}

/** One pile's mesh and the young drawn in it. */
interface PileView {
  readonly chamber: BroodChamberLayout;
  readonly stage: BroodStage;
  readonly mesh: Mesh;
  /** Each young one's size, oldest cohort first. */
  sizes: number[];
}

/**
 * The colony's young in the nest slice (M2-01, ADR-0031): eggs, larvae and pupae lie in a pile
 * each on a brood chamber's floor, as Lasius niger nurses sort them, one model per young ant:
 * the larvae grow with their progress. From M2-02 (ADR-0032) every brood chamber has its
 * piles, and the young show where the nurses carried them. Each pile is baked into one mesh,
 * rebuilt only when the young come, go, move on, grow a step or are carried; placed the same
 * way every time.
 */
export class BroodView {
  readonly object = new Group();
  readonly #loader: AssetLoader;
  readonly #layout: BroodLayout;
  readonly #piles: PileView[] = [];
  readonly #handles = new Map<BroodStage, AssetHandle<'prop'>>();
  readonly #unsubscribe: (() => void)[] = [];
  /** A number standing for what the piles show now (−1: nothing yet). */
  #key = -1;

  constructor(loader: AssetLoader, layout: BroodLayout) {
    this.#loader = loader;
    this.#layout = layout;
    this.object.name = 'Brood';
    for (const stage of STAGES) {
      const id = MODELS[stage];
      loader.retain(id);
      this.#handles.set(stage, loader.get(id));
      for (const chamber of layout.chambers) {
        const mesh = new Mesh(new BufferGeometry());
        mesh.name = `brood_${stage}_${chamber.zone}`;
        mesh.castShadow = true;
        mesh.receiveShadow = true;
        mesh.visible = false;
        this.object.add(mesh);
        this.#piles.push({ chamber, stage, mesh, sizes: [] });
      }
      this.#unsubscribe.push(
        loader.onChange(id, (handle) => {
          this.#handles.set(stage, handle);
          for (const pile of this.#piles) if (pile.stage === stage) this.#build(pile);
        }),
      );
    }
  }

  /** Young drawn now at `stage`, in every chamber or in chamber `zone`. */
  count(stage: BroodStage, zone: number | null = null): number {
    let n = 0;
    for (const pile of this.#piles) {
      if (pile.stage === stage && (zone === null || pile.chamber.zone === zone)) {
        n += pile.sizes.length;
      }
    }
    return n;
  }

  /** Shows the brood; does nothing while no pile would look different. */
  // biome-ignore lint/complexity/noExcessiveCognitiveComplexity: legacy (M2-02b, ADR-0033): split it when you next change it
  sync(brood: BroodInfo | null): void {
    const cohorts = brood?.cohorts ?? NO_COHORTS;
    let key = cohorts.length;
    for (const cohort of cohorts) {
      const grown = cohort.stage === 'larva' ? Math.floor(cohort.progress / LARVA_STEP) : 0;
      key = (Math.imul(key, 31) + STAGES.indexOf(cohort.stage)) | 0;
      key = (Math.imul(key, 31) + cohort.count) | 0;
      key = (Math.imul(key, 31) + grown) | 0;
      key = (Math.imul(key, 31) + cohort.zone) | 0;
    }
    if (key === this.#key) return;
    this.#key = key;
    const first = this.#layout.chambers[0]?.zone ?? 0;
    for (const pile of this.#piles) {
      const sizes: number[] = [];
      const zone = pile.chamber.zone;
      for (const cohort of cohorts) {
        if (cohort.stage !== pile.stage) continue;
        const here = this.#layout.chambers.some((c) => c.zone === cohort.zone)
          ? cohort.zone
          : first;
        if (here !== zone) continue;
        const grown = Math.floor(cohort.progress / LARVA_STEP) * LARVA_STEP;
        const size = pile.stage === 'larva' ? LARVA_START + (1 - LARVA_START) * grown : 1;
        for (let n = 0; n < cohort.count; n++) sizes.push(size);
      }
      pile.sizes = sizes;
      this.#build(pile);
    }
  }

  dispose(): void {
    for (const unsubscribe of this.#unsubscribe) unsubscribe();
    for (const pile of this.#piles) pile.mesh.geometry.dispose();
    for (const stage of STAGES) this.#loader.release(MODELS[stage]);
    this.object.clear();
  }

  #build(pile: PileView): void {
    const { mesh, stage, sizes, chamber } = pile;
    const data = this.#handles.get(stage)?.data;
    if (!data) return;
    const source = (data.lods[ITEM_LOD[stage]] ?? data.lods[0])?.geometry;
    mesh.geometry.dispose();
    mesh.material = data.material;
    const count = source ? sizes.length : 0;
    mesh.visible = count > 0;
    mesh.geometry =
      source && count > 0
        ? this.#bake(source, chamber.piles[stage], chamber.floorAt, sizes)
        : new BufferGeometry();
  }

  /**
   * The young of one pile, from its middle out: a few lie side by side on the floor; more than
   * one layer's room heaps up into a mound as high in the middle as their number needs.
   */
  #bake(
    source: BufferGeometry,
    pile: BroodPile,
    floorAt: (x: number) => number,
    sizes: readonly number[],
  ): BufferGeometry {
    const count = sizes.length;
    const placements = new Float32Array(count * COPY_FLOATS);
    const perLayer = Math.max(
      1,
      (Math.PI * pile.spreadX * pile.spreadZ) / (pile.spacing * pile.spacing),
    );
    const fill = count / perLayer;
    const reach = Math.sqrt(Math.min(1, fill));
    // A paraboloid holds half its cylinder: this high, it holds what one layer cannot.
    const mound = 2 * pile.layer * Math.max(0, fill - 1);
    for (let k = 0; k < count; k++) {
      const r = Math.sqrt((k + 0.5) / count);
      const angle = k * GOLDEN_ANGLE;
      const x = pile.x + r * reach * pile.spreadX * Math.cos(angle);
      const z = pile.z + r * reach * pile.spreadZ * Math.sin(angle);
      const p = k * COPY_FLOATS;
      placements[p] = x;
      placements[p + 1] = floorAt(x) + mound * (1 - r * r);
      placements[p + 2] = z;
      placements[p + 3] = copyHash(k, 2) * Math.PI * 2;
      placements[p + 4] = (sizes[k] ?? 1) * (1 + SIZE_SPREAD * (2 * copyHash(k, 1) - 1));
    }
    return bakeCopies(source, placements, count);
  }
}
