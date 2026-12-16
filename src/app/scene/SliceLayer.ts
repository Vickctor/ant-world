import type { DiggingInfo } from '@application/diggingInfo';
import type { BroodInfo } from '@application/SimulationPort';
import { LABOR_BALANCE } from '@content/balance/labor';
import { NEST_SLICE } from '@content/blueprints/nestSlice';
import type { VoxelGridView } from '@domain/soil/VoxelGrid';
import type { AssetLoader } from '@view3d/assets/AssetLoader';
import type { RegionCrowd } from '@view3d/crowd/RegionCrowd';
import { Group, type PerspectiveCamera } from '@view3d/gfx/three';
import { BroodView } from '@view3d/nest/BroodView';
import { DigMarkView, type DigRect } from '@view3d/nest/DigMarkView';
import type { LightingAim } from '@view3d/scene/LightingRig';
import { SliceCameraRig } from '@view3d/scene/SliceCameraRig';
import { SliceViewPath } from '@view3d/scene/SliceViewPath';
import { SlicePicker } from '@view3d/soil/SlicePicker';
import { type SoilChunkMesh, SoilView } from '@view3d/soil/SoilView';
import { broodLayout } from './broodLayout';
import { soilWetArea } from './wetAreas';

const SLICE_SUN: readonly [number, number, number] = [220, 300, 420];
/** The share of the slice's width the shadows cover. */
const SLICE_SHADOW_SHARE = 0.65;

/**
 * The nest slice (M1-01; M2-02b: apart from `GameScene`): x centred, from y = 0 at the bottom
 * to the ground at the top, the cut face at z = 0. Its soil chunks are in slice space (mm from
 * the slice's corner) inside the group, with the young and the ants in the nest, and the
 * player's dig marks on the cut face (M3-01).
 */
export class SliceLayer {
  readonly object = new Group();
  /** Its camera, the way the camera goes into it, and its light's aim. */
  readonly rig: SliceCameraRig;
  readonly path: SliceViewPath;
  readonly aim: LightingAim;
  readonly #soil = new SoilView(soilWetArea());
  readonly #brood: BroodView;
  readonly #digMarks: DigMarkView;
  readonly #picker = new SlicePicker();
  readonly #picked = new Float32Array(2);
  readonly #voxel = new Int32Array(2);

  constructor(nest: VoxelGridView, loader: AssetLoader, ants: readonly RegionCrowd[]) {
    const voxel = NEST_SLICE.voxelMm;
    const width = NEST_SLICE.widthVoxels * voxel;
    const depth = NEST_SLICE.depthVoxels * voxel;
    this.object.name = 'NestSlice';
    this.object.position.set(-width / 2, 0, -NEST_SLICE.thicknessVoxels * voxel);
    this.#brood = new BroodView(loader, broodLayout(nest));
    this.#digMarks = new DigMarkView(
      voxel,
      NEST_SLICE.thicknessVoxels * voxel,
      LABOR_BALANCE.dig.marks.maxMarks,
    );
    this.object.add(this.#soil.object, this.#brood.object, this.#digMarks.object);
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

  /** The player's dig marks (M3-01): their outlines follow them. */
  syncDigging(digging: DiggingInfo | null): void {
    this.#digMarks.sync(digging);
  }

  /** The outline of the dig mark being drawn; null hides it. */
  aimDig(rect: DigRect | null): void {
    this.#digMarks.aim(rect);
  }

  /**
   * The voxel of the cut face under (ndcX, ndcY), as [x, y] grid voxels (x across, y up) in a
   * reused array; null off the slice.
   */
  pickVoxel(camera: PerspectiveCamera, ndcX: number, ndcY: number): Int32Array | null {
    const point = this.#picked;
    if (!this.#picker.pick(camera, ndcX, ndcY, 0, point)) return null;
    const voxel = NEST_SLICE.voxelMm;
    const x = Math.floor(((point[0] ?? 0) + (NEST_SLICE.widthVoxels * voxel) / 2) / voxel);
    const y = Math.floor((point[1] ?? 0) / voxel);
    if (x < 0 || x >= NEST_SLICE.widthVoxels || y < 0 || y >= NEST_SLICE.depthVoxels) return null;
    this.#voxel[0] = x;
    this.#voxel[1] = y;
    return this.#voxel;
  }

  dispose(): void {
    this.#digMarks.dispose();
    this.#brood.dispose();
    this.#soil.dispose();
  }
}
