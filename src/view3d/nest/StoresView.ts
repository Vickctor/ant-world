import type { ChambersInfo, TreasuryInfo } from '@application/chamberInfo';
import type { WasteInfo } from '@application/SimulationPort';
import { SoftMaterial } from '../gfx/realistic/SoftMaterial';
import { type BufferGeometry, Color, Group } from '../gfx/three';
import { buildHoneydew, buildLump } from './broodShapes';
import { type FloorPile, Heap } from './Heap';

/**
 * What lies in the store chambers and the treasuries, with its look (sRGB; the resin glows). The
 * insects' pieces are of several colours, shell and flesh, so they stand out from the soil.
 * `pieces` make a full pile where the layout sets no height for it.
 */
const GOODS = {
  sugar: { colors: ['#ffffff'], clear: true, pieces: 60 },
  protein: { colors: ['#7a3b26', '#cdb58c', '#5e5a38', '#94603a'], clear: false, pieces: 45 },
  waste: { colors: ['#4a4038'], clear: false, pieces: 40 },
  mould: { colors: ['#c8d8b4'], clear: false, pieces: 30 },
  resinMg: { colors: ['#ffb347'], clear: true, pieces: 24 },
  needlesMg: { colors: ['#7a5233'], clear: false, pieces: 24 },
  violetSeedMg: { colors: ['#c8a876'], clear: false, pieces: 24 },
  chitinMg: { colors: ['#5a6440'], clear: false, pieces: 24 },
} as const;
export type Good = keyof typeof GOODS;

const FOODS = ['sugar', 'protein'] as const;
const RARE = [
  'resinMg',
  'needlesMg',
  'violetSeedMg',
  'chitinMg',
] as const satisfies readonly (Good & keyof TreasuryInfo)[];

const NOTHING: TreasuryInfo = {
  resinMg: 0,
  needlesMg: 0,
  violetSeedMg: 0,
  chitinMg: 0,
  roomMg: 0,
};

/** One piece of waste stands for this much (mg). */
const WASTE_MG_PER_PIECE = 0.5;

/** One tuft of mould stands for this much (mg). */
const MOULD_MG_PER_PIECE = 0.2;

/** One chamber's heaps: what lies where on its floor. */
export interface StoreChamberLayout {
  readonly zone: number;
  readonly kind: 'store' | 'treasury' | 'waste';
  readonly piles: Readonly<Partial<Record<Good, FloorPile>>>;
  readonly floorAt: (x: number) => number;
}

/**
 * What the colony has put by, seen in the nest slice (MR-03): honeydew drops and crumbs of
 * insect in the store chambers, resin, needles, violet seeds and chitin in the treasuries, and the
 * waste the cleaners have not carried out yet beside the food or in the waste chambers (M8-24). A
 * heap is as large as the chamber is full of it.
 */
export class StoresView {
  readonly object = new Group();
  readonly #layout: readonly StoreChamberLayout[];
  readonly #material = new SoftMaterial();
  readonly #drop: BufferGeometry = buildHoneydew();
  readonly #lump: BufferGeometry = buildLump();
  readonly #heaps = new Map<string, Heap>();
  readonly #shown = new Map<string, number>();

  constructor(layout: readonly StoreChamberLayout[]) {
    this.#layout = layout;
    this.object.name = 'Stores';
    for (const { zone, piles, floorAt } of layout) {
      for (const good of Object.keys(piles) as Good[]) {
        const pile = piles[good];
        if (!pile) continue;
        const shape = GOODS[good].clear ? this.#drop : this.#lump;
        const heap = new Heap(`store_${good}_${zone}`, shape, this.#material, pile, floorAt);
        this.#heaps.set(`${zone} ${good}`, heap);
        this.object.add(heap.mesh);
      }
    }
  }

  /** Pieces of `good` drawn in chamber `zone`. */
  count(good: Good, zone: number): number {
    return this.#heaps.get(`${zone} ${good}`)?.count ?? 0;
  }

  /** Follows the stores; only a heap that changed is laid again. */
  sync(info: ChambersInfo | null, waste: WasteInfo | null = null): void {
    const larders = this.#countOf('store');
    const apartMg = waste?.apartMg ?? 0;
    // The mouldy part of the waste is drawn apart (M10-03).
    const mouldMg = waste?.mouldMg ?? 0;
    const wasteEach = ((waste?.nestMg ?? 0) - apartMg - mouldMg) / Math.max(1, larders);
    const mouldEach = mouldMg / Math.max(1, larders);
    for (const { zone, kind } of this.#layout) {
      if (kind === 'treasury') {
        this.#syncTreasury(zone, info?.treasury ?? NOTHING);
      } else if (kind === 'waste') {
        this.#syncDump(zone, apartMg / this.#countOf('waste'));
      } else {
        this.#syncFood(zone, info);
        this.#fill(zone, 'waste', wasteEach, GOODS.waste.pieces * WASTE_MG_PER_PIECE);
        this.#fill(zone, 'mould', mouldEach, GOODS.mould.pieces * MOULD_MG_PER_PIECE);
      }
    }
  }

  dispose(): void {
    for (const heap of this.#heaps.values()) heap.dispose();
    this.#drop.dispose();
    this.#lump.dispose();
    this.#material.dispose();
    this.object.clear();
  }

  #countOf(kind: StoreChamberLayout['kind']): number {
    let n = 0;
    for (const chamber of this.#layout) if (chamber.kind === kind) n++;
    return n;
  }

  /** A waste chamber's heap, up to as many pieces as it has room for. */
  #syncDump(zone: number, mg: number): void {
    const room = this.#heaps.get(`${zone} waste`)?.room ?? 0;
    const pieces = Number.isFinite(room) ? room : GOODS.waste.pieces;
    this.#fill(zone, 'waste', mg, pieces * WASTE_MG_PER_PIECE);
  }

  #syncFood(zone: number, info: ChambersInfo | null): void {
    const food = info?.chambers.find((chamber) => chamber.id === zone)?.food;
    for (const good of FOODS)
      this.#fill(zone, good, food?.[good].mg ?? 0, food?.[good].heapMg ?? 0);
  }

  /** The rare materials are kept in common: every treasury shows them as full. */
  #syncTreasury(zone: number, held: TreasuryInfo): void {
    for (const good of RARE) this.#fill(zone, good, held[good], held.roomMg);
  }

  #fill(zone: number, good: Good, mg: number, roomMg: number): void {
    const key = `${zone} ${good}`;
    const heap = this.#heaps.get(key);
    if (!heap) return;
    const { colors } = GOODS[good];
    const pieces = Number.isFinite(heap.room) ? heap.room : GOODS[good].pieces;
    const share = roomMg > 0 ? Math.min(1, mg / roomMg) : 0;
    const count = mg > 0 ? Math.max(1, Math.round(share * pieces)) : 0;
    if (this.#shown.get(key) === count) return;
    this.#shown.set(key, count);
    heap.lay(
      new Array<number>(count).fill(1),
      colors.map((color) => new Color(color)),
    );
  }
}
