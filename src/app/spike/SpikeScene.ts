import { GLASS_FARM } from '@content/blueprints/glassFarm';
import { RngStreams } from '@domain/core/RngStreams';
import { SeededRng } from '@domain/core/SeededRng';
import { AntCrowdView } from '@view3d/crowd/AntCrowdView';
import { BONE_TABLE_BONES, BONE_TABLE_FRAMES, TEXELS_PER_BONE } from '@view3d/crowd/antRig';
import { buildPlaceholderAnt } from '@view3d/crowd/placeholderAnt';
import { bakePlaceholderClips } from '@view3d/crowd/syntheticClips';
import { createBoneTableTexture } from '@view3d/gfx/BoneTableTexture';
import { Color, type DataTexture } from '@view3d/gfx/three';
import { HabitatView } from '@view3d/habitat/HabitatView';
import { LightingRig } from '@view3d/scene/LightingRig';
import { SceneRoot } from '@view3d/scene/SceneRoot';
import { SoilView } from '@view3d/soil/SoilView';
import { SpikeAnts } from './SpikeAnts';
import type { CrowdSpikeOptions } from './spikeOptions';
import { buildSyntheticSoil } from './syntheticSoil';

const SOIL_COLUMNS = 8;
const SOIL_ROWS = 5;
/** Medium quality tier (docs/ASSETS.md): 1024 shadow map, redrawn at 30 Hz. */
const SHADOW_MAP_SIZE = 1_024;
const SHADOW_EVERY_NTH_FRAME = 2;
const DESK_BACKGROUND = new Color(0.05, 0.035, 0.025);
/** The placeholder is about 4.5 mm long; the stylised ant is about 6 mm (docs/ARCHITECTURE.md). */
const ANT_SCALE = 1.33;
/** Frames simulated before a frozen still is taken. */
const FREEZE_STEPS = 90;

/**
 * The render measurement scene (M0-05), independent of who drives it: the plain loop and the
 * React Three Fiber host build exactly this and call `update` once per frame.
 */
export class SpikeScene {
  readonly root: SceneRoot;
  readonly crowd: AntCrowdView;
  readonly soil = new SoilView();
  readonly #habitat: HabitatView;
  readonly #lighting: LightingRig;
  readonly #ants: SpikeAnts;
  readonly #boneTable: DataTexture;
  readonly #frozen: boolean;
  #frame = 0;

  constructor(options: CrowdSpikeOptions) {
    const voxel = GLASS_FARM.voxelMm;
    const width = GLASS_FARM.widthVoxels * voxel;
    const height = GLASS_FARM.heightVoxels * voxel;
    const depth = GLASS_FARM.depthVoxels * voxel;
    const soilHeight = GLASS_FARM.soilTopVoxel * voxel;
    const rng = new RngStreams(new SeededRng(options.seed));

    this.root = new SceneRoot(DESK_BACKGROUND, { widthMm: width, heightMm: height });
    this.#habitat = new HabitatView({
      widthMm: width,
      heightMm: height,
      depthMm: depth,
      frameMm: GLASS_FARM.frameMm,
    });
    this.#lighting = new LightingRig({
      shadowMapSize: SHADOW_MAP_SIZE,
      shadowEveryNthFrame: SHADOW_EVERY_NTH_FRAME,
      shadowHalfExtentMm: width * 0.65,
      target: [0, height / 2, 0],
    });

    const soilLayout = {
      widthMm: width,
      heightMm: soilHeight,
      // Set back from the glass so every ant stays visible: the spike measures the worst case.
      faceZ: -depth / 2 + 2,
      columns: SOIL_COLUMNS,
      rows: SOIL_ROWS,
    };
    const chunks = buildSyntheticSoil(soilLayout, options.soilTriangles, rng.stream('soil'));
    for (let i = 0; i < chunks.length; i++) {
      const chunk = chunks[i];
      if (chunk) this.soil.setChunk(i, chunk);
    }

    const table = bakePlaceholderClips();
    this.#boneTable = createBoneTableTexture(
      table.texels,
      BONE_TABLE_FRAMES,
      BONE_TABLE_BONES * TEXELS_PER_BONE,
    );
    this.crowd = new AntCrowdView(buildPlaceholderAnt(), this.#boneTable, options.ants);
    const margin = 4;
    this.#ants = new SpikeAnts(
      options.ants,
      {
        minX: -width / 2 + margin,
        maxX: width / 2 - margin,
        minY: margin,
        maxY: height - margin,
        minZ: -1,
        maxZ: 2.5,
      },
      { table, scale: ANT_SCALE },
      rng.stream('ants'),
    );
    this.#ants.writeLooks(this.crowd.looks);
    this.crowd.commitLooks();

    this.root.add(this.#habitat.object, this.#lighting.object, this.soil.object, this.crowd.object);

    this.#frozen = options.freeze;
    if (this.#frozen) {
      for (let i = 0; i < FREEZE_STEPS; i++) {
        this.#ants.update(1 / 60, this.crowd.instances);
      }
      this.crowd.commit(this.#ants.count);
    }
  }

  get triangleCount(): number {
    return this.crowd.triangleCount + this.soil.triangleCount;
  }

  /** Once per frame, before rendering. */
  update(dtSeconds: number): void {
    if (!this.#frozen) {
      this.#ants.update(Math.min(dtSeconds, 0.1), this.crowd.instances);
      this.crowd.commit(this.#ants.count);
    }
    this.#lighting.update(this.#frame);
    this.#frame++;
  }

  dispose(): void {
    this.crowd.dispose();
    this.soil.dispose();
    this.#habitat.dispose();
    this.#boneTable.dispose();
  }
}
