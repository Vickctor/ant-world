import { GARDEN_PATCH } from '@content/blueprints/gardenPatch';
import { NEST_SLICE } from '@content/blueprints/nestSlice';
import { RngStreams } from '@domain/core/RngStreams';
import { SeededRng } from '@domain/core/SeededRng';
import { AntCrowdView } from '@view3d/crowd/AntCrowdView';
import {
  BONE_TABLE_BONES,
  BONE_TABLE_FRAMES,
  type BoneTableData,
  TEXELS_PER_BONE,
} from '@view3d/crowd/antRig';
import { buildPlaceholderAnt, type CrowdMeshData } from '@view3d/crowd/placeholderAnt';
import { bakePlaceholderClips } from '@view3d/crowd/syntheticClips';
import { GardenPropsView } from '@view3d/garden/GardenPropsView';
import { GrassField } from '@view3d/garden/GrassField';
import { GRASS_DENSITY_PER_DM2 } from '@view3d/garden/grassLod';
import { buildGrassTuft } from '@view3d/garden/grassTuft';
import { TerrainView } from '@view3d/garden/TerrainView';
import { createBoneTableTexture } from '@view3d/gfx/BoneTableTexture';
import { Color, type DataTexture, Fog, Group } from '@view3d/gfx/three';
import type { CameraRig } from '@view3d/scene/CameraRig';
import { type GardenCameraPose, GardenCameraRig } from '@view3d/scene/GardenCameraRig';
import { type LightingAim, LightingRig } from '@view3d/scene/LightingRig';
import { SceneRoot } from '@view3d/scene/SceneRoot';
import { SliceCameraRig } from '@view3d/scene/SliceCameraRig';
import { type SceneView, ViewSwitcher } from '@view3d/scene/ViewSwitcher';
import { SoilView } from '@view3d/soil/SoilView';
import { buildGardenProps, type GroundCircle } from './gardenProps';
import { placeGrassTufts } from './grassPlacement';
import { SpikeAnts } from './SpikeAnts';
import { SurfaceAnts } from './SurfaceAnts';
import { SyntheticTerrain } from './SyntheticTerrain';
import type { GardenCamera, GardenSpikeOptions } from './spikeOptions';
import { buildSyntheticSoil } from './syntheticSoil';

/** Medium quality tier (docs/ASSETS.md): 1024 shadow map, redrawn at 30 Hz. */
const SHADOW_MAP_SIZE = 1_024;
const SHADOW_EVERY_NTH_FRAME = 2;
/** The placeholder is about 4.5 mm long; the stylised ant is about 6 mm (docs/ARCHITECTURE.md). */
const ANT_SCALE = 1.33;
/** Frames simulated before a frozen still is taken; the wind stops at this time. */
const FREEZE_STEPS = 90;
const FROZEN_WIND_S = 0.8;
/** `orbit`: the garden camera turns this fast (rad/s). */
const ORBIT_RAD_S = 0.12;

const TERRAIN_CELL_MM = 5;
const SKIRT_HALF_MM = 3_000;
/** Grass grows beyond the patch edge and thins out until here, so the lawn has no hard edge. */
const GRASS_EXTENT_MM = 400;
const GARDEN_HAZE = new Color(0.36, 0.42, 0.3);
const FOG_NEAR_MM = 1_400;
const FOG_FAR_MM = 4_200;
const SLICE_BACKGROUND = new Color(0.05, 0.035, 0.025);
const SOIL_COLUMNS = 8;
const SOIL_ROWS = 5;
/** Surface ants start around the entrance; a quarter of them anywhere on the patch. */
const SURFACE_SPREAD_MM = 110;
const SURFACE_MARGIN_MM = 10;

const GARDEN_LIMITS = {
  halfMm: GARDEN_PATCH.sizeMm / 2,
  minDistanceMm: 40,
  maxDistanceMm: 1_100,
  minPitch: 0.2,
  maxPitch: 1.45,
} as const;

const GARDEN_LIGHT: LightingAim = {
  target: [0, 0, 0],
  sunOffset: [260, 620, 330],
  shadowHalfExtentMm: GARDEN_PATCH.sizeMm * 0.6,
};

function cameraPose(camera: GardenCamera): GardenCameraPose {
  const [ex, ez] = GARDEN_PATCH.entranceMm;
  return camera === 'close'
    ? { targetX: ex, targetZ: ez, yaw: 0.5, pitch: 0.5, distance: 170 }
    : { targetX: 0, targetZ: -10, yaw: 0.35, pitch: 0.72, distance: 720 };
}

/**
 * The garden measurement scene (M0-07): a 50 × 50 cm patch of synthetic terrain with grass,
 * stones and plants, placeholder ants on the surface, and the nest slice with its soil
 * chunks and ants behind a view switch. Only the active view is updated and drawn.
 */
export class SpikeScene {
  readonly root: SceneRoot;
  readonly #switcher: ViewSwitcher;
  readonly #lighting: LightingRig;
  readonly #garden = new Group();
  readonly #slice = new Group();
  readonly #terrain: TerrainView;
  readonly #props: GardenPropsView;
  readonly #grass: GrassField | null;
  readonly #soil = new SoilView();
  readonly #surfaceCrowd: AntCrowdView;
  readonly #sliceCrowd: AntCrowdView;
  readonly #surfaceAnts: SurfaceAnts;
  readonly #sliceAnts: SpikeAnts;
  readonly #boneTable: DataTexture;
  readonly #gardenRig: GardenCameraRig;
  readonly #frozen: boolean;
  readonly #orbit: boolean;
  #windSeconds = 0;
  #frame = 0;

  constructor(options: GardenSpikeOptions) {
    const rng = new RngStreams(new SeededRng(options.seed));
    this.root = new SceneRoot(GARDEN_HAZE);
    this.#frozen = options.freeze;
    this.#orbit = options.orbit;
    this.#lighting = new LightingRig(
      { shadowMapSize: SHADOW_MAP_SIZE, shadowEveryNthFrame: SHADOW_EVERY_NTH_FRAME },
      GARDEN_LIGHT,
    );

    const table = bakePlaceholderClips();
    this.#boneTable = createBoneTableTexture(
      table.texels,
      BONE_TABLE_FRAMES,
      BONE_TABLE_BONES * TEXELS_PER_BONE,
    );
    const antMesh = buildPlaceholderAnt();

    // Garden
    const terrain = new SyntheticTerrain(
      { ...GARDEN_PATCH, cellMm: TERRAIN_CELL_MM },
      rng.stream('terrain'),
    );
    this.#terrain = new TerrainView(
      terrain.buildMesh(),
      terrain.buildSkirt(SKIRT_HALF_MM, [GARDEN_HAZE.r, GARDEN_HAZE.g, GARDEN_HAZE.b]),
    );
    const props = buildGardenProps(terrain, rng.stream('props'));
    this.#props = new GardenPropsView(props.mesh);
    this.#grass = this.#buildGrass(options, terrain, props.exclusions, rng);
    this.#surfaceCrowd = this.#crowd(antMesh, options.ants);
    this.#surfaceAnts = new SurfaceAnts(
      options.ants,
      terrain,
      {
        halfMm: terrain.halfMm - SURFACE_MARGIN_MM,
        centre: terrain.entranceMm,
        spreadMm: SURFACE_SPREAD_MM,
        obstacles: props.exclusions,
      },
      { table, scale: ANT_SCALE },
      rng.stream('surfaceAnts'),
    );
    this.#surfaceAnts.writeLooks(this.#surfaceCrowd.looks);
    this.#surfaceCrowd.commitLooks();
    this.#garden.name = 'Garden';
    this.#garden.add(this.#terrain.object, this.#props.object, this.#surfaceCrowd.object);
    if (this.#grass) this.#garden.add(this.#grass.object);
    this.#gardenRig = new GardenCameraRig(
      GARDEN_LIMITS,
      (x, z) => terrain.heightAt(x, z),
      cameraPose(options.camera),
    );

    // Nest slice
    const slice = this.#buildSlice(options, rng, table, antMesh);
    this.#sliceCrowd = slice.crowd;
    this.#sliceAnts = slice.ants;

    this.root.add(this.#lighting.object, this.#garden, this.#slice);
    const fog = new Fog(GARDEN_HAZE, FOG_NEAR_MM, FOG_FAR_MM);
    this.#switcher = new ViewSwitcher(
      this.root.camera,
      {
        garden: {
          object: this.#garden,
          rig: this.#gardenRig,
          enter: () => {
            this.root.setBackground(GARDEN_HAZE);
            this.root.scene.fog = fog;
            this.#lighting.aim(GARDEN_LIGHT);
          },
        },
        slice: {
          object: this.#slice,
          rig: slice.rig,
          enter: () => {
            this.root.setBackground(SLICE_BACKGROUND);
            this.root.scene.fog = null;
            this.#lighting.aim(slice.light);
          },
        },
      },
      options.view,
    );

    if (this.#frozen) {
      for (let i = 0; i < FREEZE_STEPS; i++) {
        this.#surfaceAnts.update(1 / 60, this.#surfaceCrowd.instances);
        this.#sliceAnts.update(1 / 60, this.#sliceCrowd.instances);
      }
      this.#surfaceCrowd.commit(this.#surfaceAnts.count);
      this.#sliceCrowd.commit(this.#sliceAnts.count);
      this.#windSeconds = FROZEN_WIND_S;
      this.#grass?.setTime(this.#windSeconds);
    }
  }

  get view(): SceneView {
    return this.#switcher.active;
  }

  /** The rig that takes the player's gestures in the active view. */
  get cameraRig(): CameraRig {
    return this.#switcher.rig;
  }

  /** Grass tufts in the garden in all, and drawn in the last frame. */
  get grassTufts(): number {
    return this.#grass?.tuftCount ?? 0;
  }

  get grassVisible(): number {
    return this.#switcher.active === 'garden' ? (this.#grass?.visibleCount ?? 0) : 0;
  }

  toggleView(): void {
    this.#switcher.toggle();
  }

  resize(width: number, height: number): void {
    this.root.resize(width, height);
    this.#switcher.apply();
  }

  /** Once per frame, before rendering. */
  update(dtSeconds: number): void {
    const dt = Math.min(dtSeconds, 0.1);
    const garden = this.#switcher.active === 'garden';
    if (!this.#frozen) {
      if (garden) {
        this.#surfaceAnts.update(dt, this.#surfaceCrowd.instances);
        this.#surfaceCrowd.commit(this.#surfaceAnts.count);
        this.#windSeconds += dt;
        this.#grass?.setTime(this.#windSeconds);
      } else {
        this.#sliceAnts.update(dt, this.#sliceCrowd.instances);
        this.#sliceCrowd.commit(this.#sliceAnts.count);
      }
    }
    if (garden && this.#orbit) {
      this.#gardenRig.orbit(dt * ORBIT_RAD_S, 0);
    }
    this.#switcher.apply();
    if (garden) {
      this.#grass?.update(this.root.camera);
    }
    this.#lighting.update(this.#frame);
    this.#frame++;
  }

  dispose(): void {
    this.#terrain.dispose();
    this.#props.dispose();
    this.#grass?.dispose();
    this.#soil.dispose();
    this.#surfaceCrowd.dispose();
    this.#sliceCrowd.dispose();
    this.#boneTable.dispose();
  }

  #crowd(mesh: CrowdMeshData, capacity: number): AntCrowdView {
    return new AntCrowdView(mesh, this.#boneTable, capacity);
  }

  #buildGrass(
    options: GardenSpikeOptions,
    terrain: SyntheticTerrain,
    exclusions: readonly GroundCircle[],
    rng: RngStreams,
  ): GrassField | null {
    const density = GRASS_DENSITY_PER_DM2[options.grass];
    if (density <= 0) {
      return null;
    }
    const tufts = placeGrassTufts(
      terrain,
      exclusions,
      density,
      GRASS_EXTENT_MM,
      rng.stream('grass'),
    );
    const grass = new GrassField(buildGrassTuft(), tufts.count);
    grass.setTufts(tufts.data, tufts.rank, tufts.count);
    return grass;
  }

  #buildSlice(
    options: GardenSpikeOptions,
    rng: RngStreams,
    table: BoneTableData,
    antMesh: CrowdMeshData,
  ): { crowd: AntCrowdView; ants: SpikeAnts; rig: SliceCameraRig; light: LightingAim } {
    const voxel = NEST_SLICE.voxelMm;
    const width = NEST_SLICE.widthVoxels * voxel;
    const depth = NEST_SLICE.depthVoxels * voxel;
    const thickness = NEST_SLICE.thicknessVoxels * voxel;
    // Set back from the front so every ant stays visible: the spike measures the worst case.
    const faceZ = -thickness / 2 + 2;
    const chunks = buildSyntheticSoil(
      { widthMm: width, heightMm: depth, faceZ, columns: SOIL_COLUMNS, rows: SOIL_ROWS },
      options.soilTriangles,
      rng.stream('soil'),
    );
    for (let i = 0; i < chunks.length; i++) {
      const chunk = chunks[i];
      if (chunk) this.#soil.setChunk(i, chunk);
    }

    const crowd = this.#crowd(antMesh, options.ants);
    const margin = 4;
    const ants = new SpikeAnts(
      options.ants,
      {
        minX: -width / 2 + margin,
        maxX: width / 2 - margin,
        minY: margin,
        maxY: depth - margin,
        minZ: -1,
        maxZ: 2.5,
      },
      { table, scale: ANT_SCALE },
      rng.stream('ants'),
    );
    ants.writeLooks(crowd.looks);
    crowd.commitLooks();
    this.#slice.name = 'NestSlice';
    this.#slice.add(this.#soil.object, crowd.object);

    return {
      crowd,
      ants,
      rig: new SliceCameraRig({
        centreX: 0,
        centreY: depth / 2,
        widthMm: width,
        heightMm: depth,
        faceZ,
      }),
      light: {
        target: [0, depth / 2, 0],
        sunOffset: [220, 300, 420],
        shadowHalfExtentMm: width * 0.65,
      },
    };
  }
}
