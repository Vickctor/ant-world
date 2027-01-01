import type { BroodInfo } from '@application/SimulationPort';
import type { BroodStage } from '@domain/colony/Brood';
import { SoftMaterial } from '../gfx/realistic/SoftMaterial';
import { type BufferGeometry, Group } from '../gfx/three';
import { buildCocoon, buildEgg, buildLarva } from './broodShapes';
import { type FloorPile, Heap } from './Heap';

const STAGES: readonly BroodStage[] = ['egg', 'larva', 'pupa'];
/**
 * A newly hatched larva's size, as a share of a grown one's: a little bigger than the egg it
 * left, so it shows in the pile.
 */
const LARVA_START = 0.5;
/** Larvae are redrawn when their growth moves on by this much. */
const LARVA_STEP = 0.1;
/** The young growing into soldiers are bigger (M8-01b), as the soldiers are. */
const SOLDIER_SIZE = 1.25;
/** The young are cut up less finely than the sample's: there may be hundreds of them. */
const DETAIL = 0.55;
const NO_COHORTS: BroodInfo['cohorts'] = [];

/** One brood chamber's piles: a pile per stage, and the floor's height under them. */
export interface BroodChamberLayout {
  /** The chamber's zone (Zone.id): the cohorts lying there go to its piles. */
  readonly zone: number;
  readonly piles: Readonly<Record<BroodStage, FloorPile>>;
  /** The chamber floor's height (slice mm) at x. */
  readonly floorAt: (x: number) => number;
}

/** Where the young lie (M2-02: in every brood chamber); the first takes any other zone's. */
export interface BroodLayout {
  readonly chambers: readonly BroodChamberLayout[];
}

/** One stage's heap in one chamber. */
interface StageHeap {
  readonly zone: number;
  readonly stage: BroodStage;
  readonly heap: Heap;
}

/**
 * The colony's young in the nest slice (M2-01, ADR-0031): eggs, larvae and pupae lie in a pile
 * each on a brood chamber's floor, as Lasius niger nurses sort them, one shape per young ant
 * (MR-03: pearly, letting the light through); the larvae grow with their progress. From M2-02
 * (ADR-0032) every brood chamber has its piles, and the young show where the nurses carried
 * them. A pile is laid out again only when it would look different.
 */
export class BroodView {
  readonly object = new Group();
  readonly #layout: BroodLayout;
  readonly #material = new SoftMaterial();
  readonly #shapes: Readonly<Record<BroodStage, BufferGeometry>> = {
    egg: buildEgg(DETAIL),
    larva: buildLarva(DETAIL),
    pupa: buildCocoon(DETAIL),
  };
  readonly #heaps: StageHeap[] = [];
  /** A number standing for what the piles show now (−1: nothing yet). */
  #key = -1;

  constructor(layout: BroodLayout) {
    this.#layout = layout;
    this.object.name = 'Brood';
    for (const { zone, piles, floorAt } of layout.chambers) {
      for (const stage of STAGES) {
        const name = `brood_${stage}_${zone}`;
        const heap = new Heap(name, this.#shapes[stage], this.#material, piles[stage], floorAt);
        this.object.add(heap.mesh);
        this.#heaps.push({ zone, stage, heap });
      }
    }
  }

  get layout(): BroodLayout {
    return this.#layout;
  }

  /** Young drawn now at `stage`, in every chamber or in chamber `zone`. */
  count(stage: BroodStage, zone: number | null = null): number {
    let n = 0;
    for (const heap of this.#heaps) {
      if (heap.stage === stage && (zone === null || heap.zone === zone)) n += heap.heap.count;
    }
    return n;
  }

  /** Shows the brood; does nothing while no pile would look different. */
  sync(brood: BroodInfo | null): void {
    const cohorts = brood?.cohorts ?? NO_COHORTS;
    const key = keyOf(cohorts);
    if (key === this.#key) return;
    this.#key = key;
    for (const { zone, stage, heap } of this.#heaps) heap.lay(this.#sizes(cohorts, stage, zone));
  }

  dispose(): void {
    for (const { heap } of this.#heaps) heap.dispose();
    for (const stage of STAGES) this.#shapes[stage].dispose();
    this.#material.dispose();
    this.object.clear();
  }

  /** The size of each young one at `stage` in chamber `zone`, oldest cohort first. */
  #sizes(cohorts: BroodInfo['cohorts'], stage: BroodStage, zone: number): number[] {
    const sizes: number[] = [];
    for (const cohort of cohorts) {
      if (cohort.stage !== stage || this.#chamberOf(cohort.zone) !== zone) continue;
      const grown = Math.floor(cohort.progress / LARVA_STEP) * LARVA_STEP;
      const grownSize = stage === 'larva' ? LARVA_START + (1 - LARVA_START) * grown : 1;
      const size = grownSize * (cohort.soldier ? SOLDIER_SIZE : 1);
      for (let n = 0; n < cohort.count; n++) sizes.push(size);
    }
    return sizes;
  }

  /** The chamber whose piles show the young of `zone`. */
  #chamberOf(zone: number): number {
    const { chambers } = this.#layout;
    return chambers.some((chamber) => chamber.zone === zone) ? zone : (chambers[0]?.zone ?? 0);
  }
}

/** One number for everything that shows of the young. */
function keyOf(cohorts: BroodInfo['cohorts']): number {
  let key = cohorts.length;
  const add = (value: number) => {
    key = (Math.imul(key, 31) + value) | 0;
  };
  for (const cohort of cohorts) {
    add(STAGES.indexOf(cohort.stage));
    add(cohort.count);
    add(cohort.stage === 'larva' ? Math.floor(cohort.progress / LARVA_STEP) : 0);
    add(cohort.zone);
    add(cohort.soldier ? 1 : 0);
  }
  return key;
}
