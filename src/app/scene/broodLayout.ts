import { BROOD_BALANCE } from '@content/balance/brood';
import { NEST_SLICE } from '@content/blueprints/nestSlice';
import type { BroodStage } from '@domain/colony/Brood';
import { AIR } from '@domain/soil/SoilMaterial';
import type { VoxelGridView } from '@domain/soil/VoxelGrid';
import {
  isWhole,
  keepsBrood,
  keepsStores,
  livable,
  nestZones,
  type Zone,
} from '@domain/world/Zone';
import type { BroodChamberLayout, BroodLayout } from '@view3d/nest/BroodView';
import type { FloorPile } from '@view3d/nest/Heap';
import type { Good, StoreChamberLayout } from '@view3d/nest/StoresView';

/**
 * The young's piles on the brood chamber's floor (M2-01): how far each spreads along the floor
 * (a share of the chamber's half width) and into the slice (mm), how far over the floor they
 * lie (voxels: the meshing's smoothing rounds the floor up a little), and per stage where its
 * pile lies (a share of the half width from the middle), the room one takes (mm) and a
 * layer's height (mm), from the props' sizes (docs/ASSETS.md).
 */
const BROOD_PILES = {
  spreadShare: 0.3,
  spreadZMm: 1.8,
  floorLiftVoxels: 0.05,
  egg: { spacing: 0.45, layer: 0.3 },
  larva: { spacing: 1.6, layer: 0.7 },
  pupa: { spacing: 2.4, layer: 1.2 },
} as const;

/**
 * Where the young lie in the slice (M2-01): on each brood chamber's floor (M2-02: both of
 * them), eggs to one side of the middle, larvae in it, pupae to the other
 * (`BROOD_BALANCE.pileAt`, where the nurses walk to), near the cut face so the player sees
 * them. The floor is read from the nest's voxels under each spot, as the meshing draws it:
 * between the last soil voxel and the first air voxel above it.
 */
export function broodLayout(
  nest: VoxelGridView,
  all: readonly Zone[] = nestZones(NEST_SLICE),
): BroodLayout {
  const { voxelMm: voxel, thicknessVoxels, chamberDepthVoxels } = NEST_SLICE;
  // Every chamber: the young may be rescued into one of any purpose (MS-07b).
  if (!all.some(keepsBrood)) {
    throw new Error('The nest slice has no brood chamber');
  }
  const zones = all;
  // The chambers' air reaches this far back from the cut face.
  const front = thicknessVoxels * voxel;
  const z = front - (chamberDepthVoxels * voxel) / 2;
  return { chambers: zones.map((zone) => broodChamber(nest, zone, z)) };
}

/** One brood chamber's floor and piles, `z` mm back in the slice. */
function broodChamber(nest: VoxelGridView, zone: Zone, z: number): BroodChamberLayout {
  const voxel = NEST_SLICE.voxelMm;
  const { x: cx, radiusX: rx } = zone;
  const spreadX = BROOD_PILES.spreadShare * rx * voxel;
  const spreadZ = BROOD_PILES.spreadZMm;
  const pile = (stage: BroodStage): FloorPile => {
    const { spacing, layer } = BROOD_PILES[stage];
    const at = BROOD_BALANCE.pileAt[stage];
    return { x: (cx + 0.5 + at * rx) * voxel, z, spreadX, spreadZ, spacing, layer };
  };
  return {
    zone: zone.id,
    floorAt: floorOf(nest, zone, z),
    piles: { egg: pile('egg'), larva: pile('larva'), pupa: pile('pupa') },
  };
}

/** The floor's height (slice mm) in `zone`, `z` mm back in the slice, as it is dug now. */
function floorOf(nest: VoxelGridView, zone: Zone, z: number): (x: number) => number {
  const voxel = NEST_SLICE.voxelMm;
  const zVoxel = Math.floor(z / voxel);
  const middle = zone.y;
  /** The lowest air voxel under the chamber's middle in column x. */
  const lowestAir = (x: number) => {
    let y = middle;
    while (y > 0 && nest.materialAt(x, y - 1, zVoxel) === AIR) y--;
    return y;
  };
  return (x) => {
    const u = x / voxel - 0.5;
    const i = Math.floor(u);
    const t = u - i;
    const y = lowestAir(i) * (1 - t) + lowestAir(i + 1) * t;
    return (y + BROOD_PILES.floorLiftVoxels) * voxel;
  };
}

/** How a store chamber or a treasury is laid out: kept for one food, it is a single heap. */
type PileKind = 'store' | 'sugar' | 'protein' | 'founding' | 'treasury' | 'waste';
/** Where a good's pile lies and how far it spreads (shares of the chamber's half width). */
type StorePile = readonly [at: number, spread: number];
type StorePiles = Readonly<Partial<Record<Good, StorePile>>>;

const LITTER = { waste: [-0.76, 0.2], mould: [-0.58, 0.2] } as const satisfies StorePiles;

/**
 * The stores' piles by the chamber's kind. A full store chamber looks full: its two heaps cover
 * the floor and reach over the ants. In the founding chamber the young lie beside the stores, so
 * those stay low.
 */
const STORE_PILES: Readonly<Record<PileKind, StorePiles>> = {
  store: { ...LITTER, sugar: [-0.32, 0.46], protein: [0.5, 0.33] },
  sugar: { ...LITTER, sugar: [0.05, 0.78] },
  protein: { ...LITTER, protein: [0.05, 0.78] },
  founding: { ...LITTER, sugar: [-0.3, 0.27], protein: [0.38, 0.27] },
  // The waste chamber (M8-24): one broad heap.
  waste: { waste: [0, 0.7] },
  treasury: {
    resinMg: [-0.55, 0.15],
    needlesMg: [-0.18, 0.15],
    violetSeedMg: [0.2, 0.15],
    chitinMg: [0.55, 0.15],
  },
};
const STORE_PIECE = { spacing: 0.85, layer: 0.5 } as const;
/** The food in a store chamber: larger pieces, heaped up to a share of the chamber's height. */
const HEAPED = { spacing: 1.1, layer: 0.75, pieceScale: 1.35, spreadZ: 2.4, highShare: 0.42 };
/** The litter lies before the food, towards the cut face (mm). */
const LITTER_FORWARD_MM = 2;

/** The heaps of the store chambers and the treasuries (MR-03), like the young's. */
export function storeLayout(
  nest: VoxelGridView,
  zones: readonly Zone[] = nestZones(NEST_SLICE),
): StoreChamberLayout[] {
  const { voxelMm: voxel, thicknessVoxels, chamberDepthVoxels } = NEST_SLICE;
  // A little behind the young and the ants at the cut face.
  const z = thicknessVoxels * voxel - chamberDepthVoxels * voxel * 0.6;
  return zones
    .filter((zone) => keepsStores(zone) || !livable(zone))
    .map((zone) => ({
      zone: zone.id,
      kind: storeKind(zone),
      piles: storePiles(zone, z),
      floorAt: floorOf(nest, zone, z),
    }));
}

/** The piles of store chamber or treasury `zone`, `z` mm back in the slice. */
function storePiles(zone: Zone, z: number): Partial<Record<Good, FloorPile>> {
  const voxel = NEST_SLICE.voxelMm;
  const kind = pileKind(zone);
  const heapedUp = kind !== 'treasury' && kind !== 'founding';
  const piles: Partial<Record<Good, FloorPile>> = {};
  for (const [good, [at, spread]] of Object.entries(STORE_PILES[kind]) as [Good, StorePile][]) {
    const litter = kind !== 'waste' && good in LITTER;
    const { highShare, ...heaped } = HEAPED;
    piles[good] = {
      x: (zone.x + 0.5 + at * zone.radiusX) * voxel,
      z: litter ? z + LITTER_FORWARD_MM : z,
      spreadX: spread * zone.radiusX * voxel,
      spreadZ: BROOD_PILES.spreadZMm,
      ...STORE_PIECE,
      ...(heapedUp && !litter
        ? { ...heaped, highMm: highShare * (2 * zone.radiusY + 1) * voxel }
        : {}),
    };
  }
  return piles;
}

function storeKind({ purpose }: Zone): StoreChamberLayout['kind'] {
  return purpose === 'treasury' || purpose === 'waste' ? purpose : 'store';
}

function pileKind(zone: Zone): PileKind {
  const { purpose } = zone;
  if (purpose === 'treasury' || purpose === 'founding' || purpose === 'waste') return purpose;
  if (isWhole(zone, 'sugar')) return 'sugar';
  return isWhole(zone, 'protein') ? 'protein' : 'store';
}
