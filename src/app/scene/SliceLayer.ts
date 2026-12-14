import type { BroodInfo } from '@application/SimulationPort';
import { NEST_SLICE } from '@content/blueprints/nestSlice';
import type { VoxelGridView } from '@domain/soil/VoxelGrid';
import type { AssetLoader } from '@view3d/assets/AssetLoader';
import type { RegionCrowd } from '@view3d/crowd/RegionCrowd';
import { Group } from '@view3d/gfx/three';
import { BroodView } from '@view3d/nest/BroodView';
import type { LightingAim } from '@view3d/scene/LightingRig';
import { SliceCameraRig } from '@view3d/scene/SliceCameraRig';
import { SliceViewPath } from '@view3d/scene/SliceViewPath';
import { type SoilChunkMesh, SoilView } from '@view3d/soil/SoilView';
import { broodLayout } from './broodLayout';
import { soilWetArea } from './wetAreas';

const SLICE_SUN: readonly [number, number, number] = [220, 300, 420];
/** The share of the slice's width the shadows cover. */
const SLICE_SHADOW_SHARE = 0.65;

/**
 * The nest slice (M1-01; M2-02b: apart from `GameScene`): x centred, from y = 0 at the bottom
 * to the ground at the top, the cut face at z = 0. Its soil chunks are in slice space (mm from
 * the slice's corner) inside the group, with the young and the ants in the nest.
 */
export class SliceLayer {
  readonly object = new Group();
  /** Its camera, the way the camera goes into it, and its light's aim. */
  readonly rig: SliceCameraRig;
  readonly path: SliceViewPath;
  readonly aim: LightingAim;
  readonly #soil = new SoilView(soilWetArea());
  readonly #brood: BroodView;

  constructor(nest: VoxelGridView, loader: AssetLoader, ants: readonly RegionCrowd[]) {
    const voxel = NEST_SLICE.voxelMm;
    const width = NEST_SLICE.widthVoxels * voxel;
    const depth = NEST_SLICE.depthVoxels * voxel;
    this.object.name = 'NestSlice';
    this.object.position.set(-width / 2, 0, -NEST_SLICE.thicknessVoxels * voxel);
    this.#brood = new BroodView(loader, broodLayout(nest));
    this.object.add(this.#soil.object, this.#brood.object);
    for (const crowd of ants) this.object.add(crowd.object);
    this.rig = new SliceCameraRig({
      centreX: 0,
      centreY: depth / 2,
      widthMm: width,
      heightMm: depth,
      faceZ: 0,
    });
    this.aim = {
      target: [0, depth / 2, 0],
      sunOffset: SLICE_SUN,
      shadowHalfExtentMm: width * SLICE_SHADOW_SHARE,
    };
    const shaftX = (NEST_SLICE.entranceXVoxel + 0.5) * voxel - width / 2;
    this.path = new SliceViewPath(this.rig, shaftX, depth / 2);
  }

  /** A meshed soil chunk from the meshing service (positions in slice mm). */
  setChunk(key: number, mesh: SoilChunkMesh): void {
    this.#soil.setChunk(key, mesh);
  }

  /** The nest's wet soil (M1-09). */
  setMoisture(values: Float32Array, version: number): void {
    this.#soil.setMoisture(values, version);
  }

  /** The colony's young (M2-01): the brood chambers' piles follow them. */
  syncBrood(brood: BroodInfo | null): void {
    this.#brood.sync(brood);
  }

  dispose(): void {
    this.#brood.dispose();
    this.#soil.dispose();
  }
}
