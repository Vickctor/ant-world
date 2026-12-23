import type { SnapshotBuffer } from '@application/SnapshotBuffer';
import { BIG_FOREST } from '@content/blueprints/bigForest';
import { GARDEN_PATCH } from '@content/blueprints/gardenPatch';
import { NEST_SLICE } from '@content/blueprints/nestSlice';
import type { RngStreams } from '@domain/core/RngStreams';
import type { GardenGround } from '@domain/world/GardenGround';
import { REGION_NEST, REGION_SURFACE } from '@domain/world/Region';
import { AntCrowdView } from '@view3d/crowd/AntCrowdView';
import { createAntColorTable } from '@view3d/crowd/antColors';
import { CrowdMaterials } from '@view3d/crowd/CrowdMaterials';
import type { CrowdMeshData } from '@view3d/crowd/crowdMesh';
import { SnapshotCrowdWriter } from '@view3d/crowd/SnapshotCrowdWriter';
import { GardenPropsView } from '@view3d/garden/GardenPropsView';
import { GrassField } from '@view3d/garden/GrassField';
import { GRASS_DENSITY_PER_DM2 } from '@view3d/garden/grassLod';
import { grassTufts } from '@view3d/garden/grassTuft';
import { TerrainView } from '@view3d/garden/TerrainView';
import { buildTerrainMesh, buildTerrainSkirt } from '@view3d/garden/terrainMesh';
import { Color, type DataTexture, Fog, Group } from '@view3d/gfx/three';
import type { CameraRig } from '@view3d/scene/CameraRig';
import { type GardenCameraPose, GardenCameraRig } from '@view3d/scene/GardenCameraRig';
import { type LightingAim, LightingRig } from '@view3d/scene/LightingRig';
import { SceneRoot } from '@view3d/scene/SceneRoot';
import { SliceCameraRig } from '@view3d/scene/SliceCameraRig';
import { type SceneView, ViewSwitcher } from '@view3d/scene/ViewSwitcher';
import { SlicePicker } from '@view3d/soil/SlicePicker';
import { type SoilChunkMesh, SoilView } from '@view3d/soil/SoilView';
import { placeGrassTufts } from '../scene/grassPlacement';
import { groundWetArea, soilWetArea } from '../scene/wetAreas';
import type { BigForestMeshes } from './forest/bigForestMesh';
import type { GardenProps, GroundCircle } from './gardenProps';
import { antAnimation } from './spikeAnt';
import type { GardenCamera, GardenSpikeOptions } from './spikeOptions';

/** Medium quality tier (docs/ASSETS.md): 1024 shadow map, redrawn at 30 Hz. */
const SHADOW_MAP_SIZE = 1_024;
const SHADOW_EVERY_NTH_FRAME = 2;
/** The placeholder is about 4.5 mm long; the stylised ant is about 6 mm (docs/ARCHITECTURE.md). */
const ANT_SCALE = 1.33;
/** The wind of a frozen still stops at this time. */
const FROZEN_WIND_S = 0.8;
/** `orbit`: the garden camera turns this fast (rad/s). */
const ORBIT_RAD_S = 0.12;

const SKIRT_HALF_MM = 6_000;
/** Grass grows beyond the ground's edge and thins out this far, so it has no hard edge. */
const GRASS_FRINGE_MM = 150;
const GARDEN_HAZE = new Color(0.36, 0.42, 0.3);
/** The haze starts and ends this many half sides out: the same look at any ground size. */
const FOG_NEAR_HALVES = 5.6;
const FOG_FAR_HALVES = 16.8;
const FAR_CLIP_HALVES = 8;
const SLICE_BACKGROUND = new Color(0.05, 0.035, 0.025);

/** The camera's bounds over a ground of `halfMm`: the overview reaches the whole of it. */
function gardenLimits(halfMm: number) {
  return {
    halfMm,
    minDistanceMm: 40,
    maxDistanceMm: Math.max(1_100, halfMm * 4.4),
    minPitch: 0.2,
    maxPitch: 1.45,
  } as const;
}

function gardenLight(halfMm: number): LightingAim {
  return { target: [0, 0, 0], sunOffset: [260, 620, 330], shadowHalfExtentMm: halfMm * 1.2 };
}

function cameraPose(camera: GardenCamera, halfMm: number): GardenCameraPose {
  const { x: ex, z: ez } = GARDEN_PATCH.entrance;
  return camera === 'close'
    ? { targetX: ex, targetZ: ez, yaw: 0.5, pitch: 0.5, distance: 170 }
    : { targetX: 0, targetZ: -10, yaw: 0.35, pitch: 0.72, distance: halfMm * 2.88 };
}

export interface SpikeSceneInput {
  readonly options: GardenSpikeOptions;
  readonly ground: GardenGround;
  readonly props: GardenProps;
  readonly rng: RngStreams;
  /** Where the simulated ants come from. */
  readonly snapshots: SnapshotBuffer;
  /** The 20 m forest beyond the ground, by detail level (M7-02b). */
  readonly far?: BigForestMeshes | null;
}

/**
 * The garden measurement scene (M0-07, M0-08): a 50 × 50 cm patch of synthetic terrain with
 * grass, stones and plants, and the nest slice with its meshed soil, behind a view switch.
 * The ants of each view are drawn from the simulation's render snapshots. Only the active
 * view is updated and drawn.
 */
export class SpikeScene {
  readonly root: SceneRoot;
  readonly #switcher: ViewSwitcher;
  readonly #lighting: LightingRig;
  readonly #garden = new Group();
  readonly #slice = new Group();
  readonly #terrain: TerrainView;
  readonly #props: GardenPropsView;
  readonly #far: readonly GardenPropsView[];
  readonly #grass: GrassField | null;
  readonly #soil = new SoilView(soilWetArea());
  readonly #surfaceCrowd: AntCrowdView;
  readonly #sliceCrowd: AntCrowdView;
  readonly #surfaceWriter: SnapshotCrowdWriter;
  readonly #sliceWriter: SnapshotCrowdWriter;
  readonly #snapshots: SnapshotBuffer;
  readonly #picker = new SlicePicker();
  readonly #picked = new Float32Array(2);
  readonly #boneTable: DataTexture;
  readonly #colorTable = createAntColorTable();
  readonly #crowdMaterials: CrowdMaterials;
  readonly #gardenRig: GardenCameraRig;
  readonly #frozen: boolean;
  readonly #orbit: boolean;
  #windSeconds = 0;
  #frame = 0;
  #surfaceShown = 0;
  #sliceShown = 0;

  constructor(input: SpikeSceneInput) {
    const { options, ground, props, rng } = input;
    const far = input.far ?? null;
    const half = far ? BIG_FOREST.sizeMm / 2 : ground.halfMm;
    const light = gardenLight(half);
    this.#snapshots = input.snapshots;
    this.root = new SceneRoot(GARDEN_HAZE);
    // The 20 m forest's overview reaches far beyond the game's clip plane (M7-02b).
    if (far) this.root.camera.far = half * FAR_CLIP_HALVES;
    this.#frozen = options.freeze;
    this.#orbit = options.orbit;
    this.#lighting = new LightingRig(
      { shadowMapSize: SHADOW_MAP_SIZE, shadowEveryNthFrame: SHADOW_EVERY_NTH_FRAME },
      light,
    );
    const { table, antMesh, animation } = antAnimation();
    this.#boneTable = table;
    this.#crowdMaterials = new CrowdMaterials(table, this.#colorTable);
    this.#surfaceWriter = new SnapshotCrowdWriter(animation, ANT_SCALE, options.ants);
    this.#sliceWriter = new SnapshotCrowdWriter(animation, ANT_SCALE, options.ants);

    // Garden
    this.#terrain = new TerrainView(
      buildTerrainMesh(ground),
      far?.ground ??
        buildTerrainSkirt(ground, SKIRT_HALF_MM, [GARDEN_HAZE.r, GARDEN_HAZE.g, GARDEN_HAZE.b]),
      groundWetArea(ground.blueprint.sizeMm),
    );
    this.#props = new GardenPropsView(props.mesh);
    this.#grass = this.#buildGrass(options, ground, props.exclusions, rng);
    this.#surfaceCrowd = this.#crowd(antMesh, options.ants);
    this.#garden.name = 'Garden';
    this.#garden.add(this.#terrain.object, this.#props.object, this.#surfaceCrowd.object);
    if (this.#grass) this.#garden.add(this.#grass.object);
    this.#far = far ? [new GardenPropsView(far.unseen), new GardenPropsView(far.past)] : [];
    for (const view of this.#far) this.#garden.add(view.object);
    this.#gardenRig = new GardenCameraRig(
      gardenLimits(half),
      (x, z) => ground.terrain.heightAt(x, z),
      cameraPose(options.camera, half),
    );

    // Nest slice
    const slice = this.#buildSlice(options, antMesh);
    this.#sliceCrowd = slice.crowd;

    this.root.add(this.#lighting.object, this.#garden, this.#slice);
    const fog = new Fog(GARDEN_HAZE, half * FOG_NEAR_HALVES, half * FOG_FAR_HALVES);
    this.#switcher = this.#views(options.view, slice, light, fog);
    if (this.#frozen) {
      this.#windSeconds = FROZEN_WIND_S;
      this.#grass?.setTime(this.#windSeconds);
    }
  }

  /** The garden and the slice behind one switch, each with its sky, haze and light. */
  #views(
    first: SceneView,
    slice: { rig: SliceCameraRig; light: LightingAim },
    light: LightingAim,
    fog: Fog,
  ): ViewSwitcher {
    return new ViewSwitcher(
      this.root.camera,
      {
        garden: {
          object: this.#garden,
          rig: this.#gardenRig,
          enter: () => {
            this.root.setBackground(GARDEN_HAZE);
            this.root.scene.fog = fog;
            this.#lighting.aim(light);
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
      first,
    );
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

  get soilChunks(): number {
    return this.#soil.chunkCount;
  }

  get soilTriangles(): number {
    return this.#soil.triangleCount;
  }

  /** Ants drawn in the active view in the last frame. */
  get antsShown(): number {
    return this.#switcher.active === 'garden' ? this.#surfaceShown : this.#sliceShown;
  }

  toggleView(): void {
    this.#switcher.toggle();
  }

  /** A meshed soil chunk from the meshing service (positions in slice mm). */
  setSoilChunk(key: number, mesh: SoilChunkMesh): void {
    this.#soil.setChunk(key, mesh);
  }

  /**
   * The slice voxel column under the pointer (normalised device coordinates), written to
   * `out` as (x, y); false outside the slice or in the garden view.
   */
  pickSliceVoxel(ndcX: number, ndcY: number, out: Int32Array): boolean {
    if (this.#switcher.active !== 'slice') return false;
    if (!this.#picker.pick(this.root.camera, ndcX, ndcY, 0, this.#picked)) return false;
    const voxel = NEST_SLICE.voxelMm;
    const x = Math.floor(((this.#picked[0] ?? 0) - this.#slice.position.x) / voxel);
    const y = Math.floor(((this.#picked[1] ?? 0) - this.#slice.position.y) / voxel);
    if (x < 0 || y < 0 || x >= NEST_SLICE.widthVoxels || y >= NEST_SLICE.depthVoxels) {
      return false;
    }
    out[0] = x;
    out[1] = y;
    return true;
  }

  resize(width: number, height: number): void {
    this.root.resize(width, height);
    this.#switcher.apply();
  }

  /**
   * Once per frame, before rendering. `blend`: how far between the last two snapshots the
   * ants are drawn (the loop's interpolation, docs/ARCHITECTURE.md "Pillanatkép").
   */
  update(dtSeconds: number, blend: number): void {
    const dt = Math.min(dtSeconds, 0.1);
    const garden = this.#switcher.active === 'garden';
    const { previous, current } = this.#snapshots;
    if (garden) {
      const crowd = this.#surfaceCrowd;
      this.#surfaceShown = this.#surfaceWriter.write(
        previous,
        current,
        blend,
        REGION_SURFACE,
        dt,
        crowd.instances,
        crowd.looks,
      );
      crowd.commit(this.#surfaceShown);
      crowd.commitLooks();
      if (!this.#frozen) {
        this.#windSeconds += dt;
        this.#grass?.setTime(this.#windSeconds);
      }
    } else {
      const crowd = this.#sliceCrowd;
      this.#sliceShown = this.#sliceWriter.write(
        previous,
        current,
        blend,
        REGION_NEST,
        dt,
        crowd.instances,
        crowd.looks,
      );
      crowd.commit(this.#sliceShown);
      crowd.commitLooks();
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
    for (const view of this.#far) view.dispose();
    this.#grass?.dispose();
    this.#soil.dispose();
    this.#surfaceCrowd.dispose();
    this.#sliceCrowd.dispose();
    this.#crowdMaterials.dispose();
    this.#boneTable.dispose();
    this.#colorTable.dispose();
  }

  #crowd(mesh: CrowdMeshData, capacity: number): AntCrowdView {
    return new AntCrowdView(mesh, this.#crowdMaterials, capacity);
  }

  #buildGrass(
    options: GardenSpikeOptions,
    ground: GardenGround,
    exclusions: readonly GroundCircle[],
    rng: RngStreams,
  ): GrassField | null {
    const density = GRASS_DENSITY_PER_DM2[options.grass];
    if (density <= 0) {
      return null;
    }
    const tufts = placeGrassTufts(
      ground,
      exclusions,
      density,
      ground.halfMm + GRASS_FRINGE_MM,
      rng.stream('grass'),
    );
    const grass = new GrassField(grassTufts(), tufts.count);
    grass.setTufts(tufts.data, tufts.rank, tufts.count);
    return grass;
  }

  /**
   * The slice in the world: x centred, the top at y = 0… depth, the cut face at z = 0. Soil
   * chunks and ants live in slice space (mm from the slice's corner) inside the group.
   */
  #buildSlice(
    options: GardenSpikeOptions,
    antMesh: CrowdMeshData,
  ): { crowd: AntCrowdView; rig: SliceCameraRig; light: LightingAim } {
    const voxel = NEST_SLICE.voxelMm;
    const width = NEST_SLICE.widthVoxels * voxel;
    const depth = NEST_SLICE.depthVoxels * voxel;
    const thickness = NEST_SLICE.thicknessVoxels * voxel;
    const crowd = this.#crowd(antMesh, options.ants);
    this.#slice.name = 'NestSlice';
    this.#slice.position.set(-width / 2, 0, -thickness);
    this.#slice.add(this.#soil.object, crowd.object);

    return {
      crowd,
      rig: new SliceCameraRig({
        centreX: 0,
        centreY: depth / 2,
        widthMm: width,
        heightMm: depth,
        faceZ: 0,
      }),
      light: {
        target: [0, depth / 2, 0],
        sunOffset: [220, 300, 420],
        shadowHalfExtentMm: width * 0.65,
      },
    };
  }
}
