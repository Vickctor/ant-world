import type { BigForestBlueprint } from './BigForest';
import type { ForestAreasBlueprint } from './ForestAreas';
import type {
  BushSpecies,
  ForestSpeciesBlueprint,
  SaplingSpecies,
  TrunkSpecies,
} from './forestSpecies';
import type { LandformsBlueprint } from './Landforms';
import type { Pool } from './Pools';

/**
 * The fruiting plants in the clearing's sun, placed by hand near the nest (M5-02f, ADR-0093):
 * wild strawberries, a raspberry, a wild apple, the plants of a sunny woodland clearing.
 */
export interface ClearingPlants {
  readonly bushes: readonly {
    readonly x: number;
    readonly z: number;
    readonly radiusMm: number;
    readonly species: BushSpecies;
  }[];
  readonly saplings: readonly {
    readonly x: number;
    readonly z: number;
    readonly heightMm: number;
    readonly species: SaplingSpecies;
  }[];
  readonly strawberries: readonly { readonly x: number; readonly z: number }[];
}

/** One sine factor of a relief term: x and z wave numbers (rad/mm) and a phase (rad). */
export type GardenWave = readonly [kx: number, kz: number, phase: number];

/** A relief term: `amplitude · sin(a) · sin(b)`, so the ground rolls in two directions. */
export interface ReliefTerm {
  readonly amplitudeMm: number;
  readonly a: GardenWave;
  readonly b: GardenWave;
}

/** A stone on the ground; `variant` picks one of the stone models. */
export interface GardenStone {
  readonly x: number;
  readonly z: number;
  /** Radius of its footprint (mm): ants walk around it. */
  readonly radiusMm: number;
  readonly variant: number;
  readonly yaw: number;
}

/** A fallen leaf lying flat on the ground; ants walk over it. */
export interface FallenLeaf {
  readonly x: number;
  readonly z: number;
  readonly variant: number;
  readonly yaw: number;
  readonly scale: number;
}

export const GARDEN_PLANT_KINDS = ['dandelion'] as const;
export type GardenPlantKind = (typeof GARDEN_PLANT_KINDS)[number];

/** A garden plant; its rosette covers `radiusMm`, which ants walk around. */
export interface GardenPlant {
  readonly kind: GardenPlantKind;
  readonly x: number;
  readonly z: number;
  readonly radiusMm: number;
  readonly yaw: number;
}

/**
 * The garden patch as data (`content/blueprints/gardenPatch.ts`, ADR-0011): a hand-composed
 * patch, the same in every game. Millimetres, x to the right, z towards the default camera,
 * the patch centred on the origin.
 */
export interface GardenBlueprint {
  readonly sizeMm: number;
  /** Edge of the height field's grid cells; the drawn ground uses the same grid. */
  readonly cellMm: number;
  readonly relief: readonly ReliefTerm[];
  /** The relief fades out between this share of the half size and the patch edge. */
  readonly edgeFalloff: number;
  readonly lawn: {
    /** The lawn covers the far side, behind this line (z), which waves along x. */
    readonly edgeZMm: number;
    readonly waves: readonly {
      readonly amplitudeMm: number;
      readonly k: number;
      readonly phase: number;
    }[];
    /** Half the width of the lawn's soft edge. */
    readonly blendMm: number;
    /** The lawn's ground stands this much above bare soil. */
    readonly raiseMm: number;
  };
  readonly entrance: {
    readonly x: number;
    readonly z: number;
    /** The crater-like mound of dug-out soil around the hole. */
    readonly moundHeightMm: number;
    readonly moundRadiusMm: number;
    readonly moundWidthMm: number;
    readonly holeRadiusMm: number;
    readonly holeDepthMm: number;
  };
  /** Where the colony will carry its waste (M1-10): on the surface, near the entrance. */
  readonly midden: { readonly x: number; readonly z: number; readonly radiusMm: number };
  readonly stones: readonly GardenStone[];
  readonly leaves: readonly FallenLeaf[];
  readonly plants: readonly GardenPlant[];
  /** Seeds the scattered grass, so the lawn grows the same in every game. */
  readonly grassSeed: number;
  /** Hills, hollows and gullies (M9-01c, ADR-0125); none: the rolling relief alone. */
  readonly landforms?: LandformsBlueprint;
  /** Shallow water that never dries (M9-01e); none without. */
  readonly pools?: readonly Pool[];
  /** The forest round the old patch (M7-02, ADR-0088); none: the patch alone. */
  readonly forest?: ForestBlueprint;
  /** The 20 m forest round the 2 m one (M7-02c, ADR-0095); none: the ground ends at its edge. */
  readonly outer?: BigForestBlueprint;
  /** The ferny, mossy and flowery parts of both forests (M7-04); none: all plain. */
  readonly areas?: ForestAreasBlueprint;
}

/** One harmonic of a wavy outline: wave count, amplitude (share of the radius), phase. */
export type OutlineWave = readonly [k: number, amplitude: number, phase: number];

/**
 * The forest round the old patch (M7-02, ADR-0088): the patch is a clearing in its middle,
 * and the forest's things are laid out from `layoutSeed`, the same in every game.
 */
export interface ForestBlueprint {
  /** The old patch's side (mm): its relief fades out at its edge, as it always did. */
  readonly patchMm: number;
  /** The clearing's wavy edge round the centre, and how wide it blends into the forest floor. */
  readonly clearing: {
    readonly radiusMm: number;
    readonly blendMm: number;
    readonly waves: readonly OutlineWave[];
  };
  /** The forest floor's cover: mostly grass and moss, with a few bare, leafy patches. */
  readonly floor: { readonly coverMin: number; readonly cover: number; readonly patchy: number };
  /** The big trunks, by hand: centre (mm), radius and kind (a pine where not named). */
  readonly trunks: readonly {
    readonly x: number;
    readonly z: number;
    readonly radiusMm: number;
    readonly species?: TrunkSpecies;
  }[];
  readonly layoutSeed: number;
  /** What the bushes, young trees and clumps are (M5-02f); all plain without. */
  readonly species?: ForestSpeciesBlueprint;
  /** The fruiting plants in the clearing (M5-02f); none without. */
  readonly clearingPlants?: ClearingPlants;
  /** How many of each thing per square metre of forest. */
  readonly perM2: {
    readonly saplings: number;
    readonly bushes: number;
    readonly logs: number;
    readonly stones: number;
    readonly flowerClumps: number;
    readonly mushrooms: number;
    readonly ferns: number;
    readonly moss: number;
  };
}
