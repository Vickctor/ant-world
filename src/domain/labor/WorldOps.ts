import type { Corpses } from '../colony/Corpses';
import type { StoreRoom } from '../colony/StoreRoom';
import type { Resource, Stores } from '../colony/Stores';
import type { Treasury } from '../colony/Treasury';
import type { Waste } from '../colony/Waste';
import type { EventSink } from '../core/DomainEvent';
import { type Mg, mg } from '../core/units';
import type { NestDigging } from '../nest/NestDigging';
import type { FoodTasting } from '../progress/MilestoneTracker';
import { AIR, type SoilMaterialTable } from '../soil/SoilMaterial';
import type { VoxelGrid } from '../soil/VoxelGrid';
import type { AphidColonies } from '../world/AphidColony';
import type { EntranceMound } from '../world/EntranceMound';
import {
  emptyLoad,
  FOOD_KINDS,
  type FoodKind,
  type FoodLoad,
  isMaterialKind,
  type MaterialKind,
} from '../world/FoodItem';
import type { CarryMode, FoodKindBalance } from '../world/FoodSpawner';
import type { ForageGrounds } from '../world/ForageGrounds';
import type { SurfaceFood } from '../world/SurfaceFood';

/**
 * The only way the colony's work changes the world (docs/ARCHITECTURE.md "Munka: élőben és
 * távollétben"): the walking ants (M1-06), the time-away labour (M2-05) and later the
 * player's own ant all act through it. Digging (M3-01) takes the nest's soil a pellet at a time
 * and carries it out to the entrance, where the mound grows.
 * The nest's waste (M1-10) comes in with the food and goes out to the midden.
 */
export interface WorldOps {
  /**
   * Takes up to `freshMg` of a piece of food's mass (a bite, a crop) into `load`; returns the
   * food taken (mg of sugar, protein and water), 0 when the piece is gone. A piece eaten up leaves
   * the garden.
   */
  takeFood(item: number, freshMg: number, load: FoodLoad, events: EventSink): number;
  /**
   * Drinks up to `freshMg` of the honeydew waiting at plant `plant`'s aphids into `load`
   * (M1-07); returns the food taken (mg of sugar), 0 when there is none.
   */
  milkAphids(plant: number, freshMg: number, load: FoodLoad): number;
  /**
   * Food that reached the nest goes into the stores; what the store chambers have no room for
   * spoils in the nest as waste (M3-02c).
   */
  depositToStore(resource: Resource, amount: Mg): void;
  /** Waste that reached the nest (a bite's husk, or a cleaner's load brought back) lies there. */
  depositWaste(amount: Mg): void;
  /**
   * A rare material a squad brought home goes into the treasury (M5-05a); what it has no room
   * for is lost.
   */
  depositMaterial(kind: MaterialKind, amount: Mg): void;
  /** Picks up to `amount` of the nest's waste; returns how much there was (M1-10). */
  takeWaste(amount: Mg): number;
  /** A cleaner drops its load on the midden. */
  dumpWaste(amount: Mg): void;
  /**
   * Picks up the body of dead ant `id` (M2-03); returns its mass (mg), 0 when it is not
   * there any more.
   */
  takeCorpse(id: number): number;
  /**
   * Takes one pellet of soil from nest voxel `cell` (M3-01); returns its volume (mm³), 0 when
   * the voxel is no soil that can be dug. Its last pellet takes the voxel out of the grid.
   */
  dig(cell: number): number;
  /** Soil carried out drops on the mound by the entrance (mm³), at (x, z) mm (M3-01b). */
  deposit(mm3: number, x: number, z: number): void;
  /** The soil on the mound the builders may take (mm³, M8-02). */
  soilStock(): number;
  /** Takes `mm3` of soil from the mound for the earthworks (M8-02); false when there is none. */
  takeSoil(mm3: number): boolean;
}

/** The nest's soil the diggers take (M3-01): the grid, the digging, how big a pellet is. */
export interface DigSoil {
  readonly grid: VoxelGrid;
  readonly materials: SoilMaterialTable;
  readonly digging: NestDigging;
  /** Pellets in one voxel. */
  readonly pelletsPerVoxel: number;
  /** The mound the pellets raise (M3-01b); none: only counted. */
  readonly mound?: EntranceMound | null;
}

/** What one kind of food is to the ants: how they carry it and how rich it is. */
export interface FoodNature {
  readonly carry: CarryMode;
  /** mg of sugar, protein and water per mg of its mass. */
  readonly density: number;
  readonly radiusMm: number;
}

/** The food kinds' nature, from their balance (content/balance/food.ts). */
export function foodNatures(
  kinds: Readonly<Record<FoodKind, FoodKindBalance>>,
): Readonly<Record<FoodKind, FoodNature>> {
  const natures = {} as Record<FoodKind, FoodNature>;
  for (const kind of FOOD_KINDS) {
    const k = kinds[kind];
    if (!(k.freshMg > 0)) throw new RangeError(`Food ${kind} needs a mass`);
    natures[kind] = {
      carry: k.carry,
      density: (k.sugarMg + k.proteinMg + k.waterMg + (k.materialMg ?? 0)) / k.freshMg,
      radiusMm: k.radiusMm,
    };
  }
  return natures;
}

/**
 * What the colony's work has done since the game was made (not saved): the food it brought
 * into the stores, the honeydew milked (part of the sugar), the waste carried out and the
 * bodies taken away. The calibration (M2-05) and an absence's summary (M2-06) take differences.
 */
export interface WorkTally {
  sugarMg: number;
  proteinMg: number;
  waterMg: number;
  honeydewMg: number;
  dumpedMg: number;
  bodies: number;
  /** Soil carried out to the mound (mm³; M3-01). */
  soilMm3: number;
}

/**
 * The colony's world operations on the garden's food, the plants' aphids, the nest's stores,
 * its waste and its dead (M1-06, M1-07, M1-10, M2-03).
 */
export class ColonyWorldOps implements WorldOps {
  /**
   * What the work brought in and carried out since the game started here (mg; not saved): the
   * walking ants' and the time-away labour's alike (M2-05: the calibration measures by it).
   */
  readonly tally: WorkTally = {
    sugarMg: 0,
    proteinMg: 0,
    waterMg: 0,
    honeydewMg: 0,
    dumpedMg: 0,
    bodies: 0,
    soilMm3: 0,
  };
  readonly #food: SurfaceFood;
  readonly #aphids: AphidColonies | null;
  readonly #stores: Stores;
  readonly #waste: Waste;
  readonly #natures: Readonly<Record<FoodKind, FoodNature>>;
  readonly #corpses: Corpses | null;
  /** The field journal's note of the foods the colony has tasted (M2-07). */
  readonly #tasting: FoodTasting | null;
  /** The nest's soil, where there is digging (M3-01). */
  readonly #soil: DigSoil | null;
  /** The store chambers' room (M3-02c); none: everything fits. */
  readonly #room: StoreRoom | null;
  /** The rare materials' treasury (M5-05a). */
  readonly #treasury: Treasury | null;
  /** The foraging grounds the food taken exhausts (MJ-01). */
  readonly #grounds: ForageGrounds | null;

  constructor(
    food: SurfaceFood,
    aphids: AphidColonies | null,
    stores: Stores,
    waste: Waste,
    natures: Readonly<Record<FoodKind, FoodNature>>,
    corpses: Corpses | null = null,
    tasting: FoodTasting | null = null,
    soil: DigSoil | null = null,
    room: StoreRoom | null = null,
    treasury: Treasury | null = null,
    grounds: ForageGrounds | null = null,
  ) {
    this.#grounds = grounds;
    this.#treasury = treasury;
    this.#food = food;
    this.#aphids = aphids;
    this.#stores = stores;
    this.#waste = waste;
    this.#natures = natures;
    this.#corpses = corpses;
    this.#tasting = tasting;
    this.#soil = soil;
    this.#room = room;
  }

  milkAphids(plant: number, freshMg: number, load: FoodLoad): number {
    const fresh = this.#aphids?.byPlant(plant)?.milk(freshMg) ?? 0;
    // Honeydew from the stalk is the same as a drop of it in the grass: sugar, no protein.
    load.sugarMg = fresh * this.#natures.honeydew.density;
    load.proteinMg = 0;
    load.waterMg = 0;
    load.materialMg = 0;
    this.tally.honeydewMg += load.sugarMg;
    if (load.sugarMg > 0) this.#tasting?.taste('honeydew');
    return load.sugarMg;
  }

  takeFood(item: number, freshMg: number, load: FoodLoad, events: EventSink): number {
    const piece = this.#food.byId(item);
    if (!piece || piece.eaten) {
      emptyLoad(load);
      return 0;
    }
    const taken = piece.take(freshMg * this.#natures[piece.kind].density, load);
    // A depot's food was tasted, and taken from its ground, where it was found (M8-03).
    const stock = piece.kind === 'depot';
    if (taken > 0 && !stock && !isMaterialKind(piece.kind)) this.#tasting?.taste(piece.kind);
    if (!stock) this.#grounds?.harvest(piece.x, piece.z, load.sugarMg, load.proteinMg);
    if (piece.eaten) {
      this.#food.removeById(item);
      if (!stock) events.emit({ type: 'FoodEaten', id: piece.id, kind: piece.kind });
    } else {
      this.#food.touch();
    }
    return taken;
  }

  depositToStore(resource: Resource, amount: Mg): void {
    if (!(amount > 0)) return;
    const fits = Math.min(amount, this.#room?.roomFor(this.#stores, resource) ?? amount);
    if (fits < amount) this.#waste.add(amount - fits);
    this.#stores.deposit(resource, mg(fits));
    const tally = this.tally;
    if (resource === 'sugar') tally.sugarMg += fits;
    else if (resource === 'protein') tally.proteinMg += fits;
    else tally.waterMg += fits;
  }

  depositWaste(amount: Mg): void {
    if (amount > 0) this.#waste.add(amount);
  }

  depositMaterial(kind: MaterialKind, amount: Mg): void {
    const treasury = this.#treasury;
    if (!treasury || !(amount > 0)) return;
    const room = this.#room ? this.#room.treasuryCapacity() - treasury.totalMg : amount;
    const fits = Math.min(amount, Math.max(0, room));
    if (fits > 0) treasury.deposit(kind, fits);
  }

  takeWaste(amount: Mg): number {
    return amount > 0 ? this.#waste.take(amount) : 0;
  }

  dumpWaste(amount: Mg): void {
    if (!(amount > 0)) return;
    this.#waste.dump(amount);
    this.tally.dumpedMg += amount;
  }

  takeCorpse(id: number): number {
    const massMg = this.#corpses?.remove(id)?.massMg ?? 0;
    if (massMg > 0) this.tally.bodies++;
    return massMg;
  }

  dig(cell: number): number {
    const soil = this.#soil;
    if (!soil) return 0;
    const { grid, digging, pelletsPerVoxel } = soil;
    const material = grid.material(cell);
    if (material === AIR || !soil.materials.get(material).diggable) {
      digging.forget(cell);
      return 0;
    }
    if (digging.takePellet(cell, pelletsPerVoxel)) grid.set(cell, AIR);
    return (grid.voxelMm * grid.voxelMm * grid.voxelMm) / pelletsPerVoxel;
  }

  deposit(mm3: number, x: number, z: number): void {
    if (!(mm3 > 0)) return;
    this.#soil?.digging.deposit(mm3);
    this.#soil?.mound?.deposit(mm3, x, z);
    this.tally.soilMm3 += mm3;
  }

  soilStock(): number {
    return this.#soil?.mound?.stockMm3 ?? 0;
  }

  takeSoil(mm3: number): boolean {
    return this.#soil?.mound?.take(mm3) ?? false;
  }
}
