import { SampleWindow } from '@application/loop/SampleWindow';
import { PresenterScheduler } from '@application/presenters/PresenterScheduler';
import { SoilMeshSync } from '@application/soil/SoilMeshSync';
import { FOREST } from '@content/blueprints/forest';
import { GARDEN_PATCH } from '@content/blueprints/gardenPatch';
import { NEST_SLICE } from '@content/blueprints/nestSlice';
import { RngStreams } from '@domain/core/RngStreams';
import { SeededRng } from '@domain/core/SeededRng';
import { DistanceField } from '@domain/nav/DistanceField';
import type { NavGraph } from '@domain/nav/NavGraph';
import { ChunkLayout } from '@domain/soil/ChunkLayout';
import { GardenGround } from '@domain/world/GardenGround';
import { REGION_NEST, REGION_SURFACE } from '@domain/world/Region';
import { BrowserWallClock } from '@infrastructure/time/BrowserWallClock';
import { WorkerMeshingService } from '@infrastructure/workers/WorkerMeshingService';
import { MESH_PAD } from '@meshing/surfaceNets';
import { GpuTimer } from '@view3d/gfx/GpuTimer';
import { NullPostPipeline, type PostPipeline } from '@view3d/gfx/PostPipeline';
import { RendererFactory } from '@view3d/gfx/RendererFactory';
import type { WebGPURenderer } from '@view3d/gfx/three';
import { type BigForestBench, benchBigForest } from './bigForest/bigForestBench';
import {
  BIG_FOREST_HALF_MM,
  type BigForestLayout,
  layoutBigForest,
} from './bigForest/bigForestLayout';
import { type BigForestMeshes, buildBigForest } from './bigForest/bigForestMesh';
import { DetailMap } from './bigForest/detailMap';
import { type SaveGrids, saveGridsFor } from './forestSave';
import { buildGardenProps } from './gardenProps';
import { SpikeMeter } from './SpikeMeter';
import { SpikeScene } from './SpikeScene';
import { type SpikeLiveInfo, SpikeStatsPresenter } from './SpikeStatsPresenter';
import { SpikeWorld } from './SpikeWorld';
import type { GardenSpikeOptions } from './spikeOptions';

/** Simulated steps (20 ms each) before a frozen still is taken. */
const FREEZE_STEPS = 150;
/** The debug dig tool: a disc of this radius (voxels) on the cut face. */
const DIG_RADIUS_VOXELS = 2.5;
/** Distance fields built per region by the benchmark. */
const BENCH_FIELDS = 24;

/** What `__hvSpike.bench()` measures (ADR-0015). */
export interface SpikeBench {
  readonly fieldNestMs: { readonly mean: number; readonly max: number; readonly cells: number };
  readonly fieldSurfaceMs: { readonly mean: number; readonly max: number; readonly cells: number };
  readonly npcTickMs: { readonly mean: number; readonly p99: number; readonly ticks: number };
  readonly meshChunkMs: { readonly mean: number; readonly max: number; readonly chunks: number };
  /** The ground's side and the saved grids that grow with it (M7-01). */
  readonly groundMm: number;
  readonly saveGrids: SaveGrids;
  /** The page's JavaScript heap (Chrome only), MB. */
  readonly heapMb: number | null;
  /** The 20 m forest's coarse grids, regions and save (M7-02b); null on a smaller ground. */
  readonly bigForest: BigForestBench | null;
  readonly farBuildMs: number | null;
}

/**
 * One run of the measurement scene: the model (nest slice, navigation, wandering ants, game
 * loop), the meshing worker, the scene, the renderer settings, the meter and the panel's
 * presenter. The host creates the renderer through `factory`, attaches it, and calls `frame`
 * once per animation frame; the frame also steps the game loop.
 */
export class SpikeSession implements SpikeLiveInfo {
  readonly options: GardenSpikeOptions;
  readonly factory = new RendererFactory();
  readonly world: SpikeWorld;
  readonly scene: SpikeScene;
  readonly meter = new SpikeMeter();
  readonly meshTimes = new SampleWindow(512);
  readonly stats: SpikeStatsPresenter;
  readonly #presenters = new PresenterScheduler();
  readonly #post: PostPipeline = new NullPostPipeline();
  readonly #meshing = new WorkerMeshingService();
  readonly #soil: SoilMeshSync;
  readonly #dig = new Int32Array(2);
  readonly #far: BigForest | null;
  #renderer: WebGPURenderer | null = null;
  #gpu: GpuTimer | null = null;
  #lastFrameMs = -1;

  constructor(options: GardenSpikeOptions) {
    this.options = options;
    const rng = new RngStreams(new SeededRng(options.seed));
    const clock = new BrowserWallClock();
    // The old patch, or a forest round it as its clearing (M7-01); in the 20 m forest the
    // 2 m one is the fine middle, the rest drawn by detail level (M7-02b).
    const far = bigForestFor(options);
    const sizeMm = far ? FOREST.sizeMm : options.sizeCm * 10;
    const ground = new GardenGround(
      sizeMm > GARDEN_PATCH.sizeMm ? { ...FOREST, sizeMm } : GARDEN_PATCH,
    );
    const props = buildGardenProps(ground, rng.stream('props'), GARDEN_PATCH.sizeMm / 2);
    this.world = new SpikeWorld({
      ants: options.ants,
      outside: options.outside,
      ground: ground.terrain,
      entranceMm: [GARDEN_PATCH.entrance.x, GARDEN_PATCH.entrance.z],
      obstacles: props.exclusions,
      seed: options.seed,
      rng,
      clock,
    });
    this.scene = new SpikeScene({
      options,
      ground,
      props,
      rng,
      snapshots: this.world.snapshots,
      far: far?.meshes ?? null,
    });
    this.#far = far;
    this.#soil = new SoilMeshSync(
      this.world.grid,
      new ChunkLayout(this.world.grid, NEST_SLICE.chunkVoxels),
      this.#meshing,
      { pad: MESH_PAD, smoothIterations: NEST_SLICE.meshSmoothIterations },
      (result) => {
        this.meshTimes.push(result.meshMs);
        this.scene.setSoilChunk(result.key, result);
      },
    );
    this.#soil.requestAll();
    if (options.freeze) {
      for (let i = 0; i < FREEZE_STEPS; i++) {
        this.world.port.step(clock.nowEpochMs());
      }
      this.world.loop.setPaused(true);
    }

    this.stats = new SpikeStatsPresenter(this.meter, options, this);
    this.#presenters.add(this.stats);
  }

  get ready(): boolean {
    return this.#renderer !== null && this.meter.frames > 0 && this.#soil.pending === 0;
  }

  get view() {
    return this.scene.view;
  }

  get grassTufts(): number {
    return this.scene.grassTufts;
  }

  get grassVisible(): number {
    return this.scene.grassVisible;
  }

  get soilChunks(): number {
    return this.scene.soilChunks;
  }

  get soilTriangles(): number {
    return this.scene.soilTriangles;
  }

  get antsOutside(): number {
    return this.world.wander.countIn(REGION_SURFACE);
  }

  get antsInside(): number {
    return this.world.wander.countIn(REGION_NEST);
  }

  get npcTick(): SampleWindow {
    return this.world.npc.samples;
  }

  get fieldBuilds(): number {
    return this.world.pathfinder.builds;
  }

  /** Creates the renderer with the requested backend. */
  createRenderer(canvas: HTMLCanvasElement): Promise<WebGPURenderer> {
    return this.factory.create({
      canvas,
      backend: this.options.backend,
      antialias: true,
      trackTimestamp: true,
    });
  }

  attach(renderer: WebGPURenderer): void {
    this.factory.configure(renderer);
    renderer.setPixelRatio(1);
    this.#renderer = renderer;
    this.#gpu = new GpuTimer(renderer, this.meter.recordGpu);
    this.stats.running(RendererFactory.backendOf(renderer));
  }

  resize(width: number, height: number): void {
    this.scene.resize(width, height);
  }

  /** Garden ↔ nest slice; the panel shows the new view at once. */
  readonly toggleView = (): void => {
    this.scene.toggleView();
    this.#presenters.refreshNow();
  };

  /**
   * The debug dig tool (slice view): digs out the cut face under the pointer, or fills it in.
   * Returns whether the pointer was on the slice.
   */
  readonly dig = (ndcX: number, ndcY: number, fill: boolean): boolean => {
    if (!this.scene.pickSliceVoxel(ndcX, ndcY, this.#dig)) return false;
    this.digAt(this.#dig[0] ?? 0, this.#dig[1] ?? 0, fill);
    return true;
  };

  /** Digs out (or fills in) the cut face around voxel column (x, y). */
  digAt(x: number, y: number, fill: boolean): void {
    this.world.port.send({
      type: 'DebugDig',
      x,
      y,
      radius: DIG_RADIUS_VOXELS,
      depth: NEST_SLICE.tunnelDepthVoxels,
      fill,
    });
  }

  /** One frame: step the model, re-mesh dug chunks, update, render, measure. */
  frame(nowMs: number): void {
    const renderer = this.#renderer;
    if (!renderer) {
      return;
    }
    this.meter.begin(nowMs);
    const dt = this.#lastFrameMs < 0 ? 0 : (nowMs - this.#lastFrameMs) / 1_000;
    this.#lastFrameMs = nowMs;
    const { loop, port, snapshots } = this.world;
    loop.frame();
    this.#soil.update();
    this.scene.update(dt, snapshots.blendNow(loop.alpha, port.stepMs));
    for (let i = 0; i < this.options.repeat; i++) {
      this.#post.render(renderer, this.scene.root.scene, this.scene.root.camera);
    }
    this.meter.end(
      performance.now(),
      renderer.info.render.drawCalls,
      renderer.info.render.triangles,
    );
    this.#gpu?.afterFrame();
    this.#presenters.onFrame(nowMs);
  }

  resetStats(): void {
    this.meter.reset(performance.now());
    this.world.npc.samples.reset();
    this.meshTimes.reset();
    this.#presenters.refreshNow();
  }

  /** Times distance fields on both graphs and reports the live NPC and meshing figures. */
  bench(): SpikeBench {
    const { nest, surface } = this.world;
    return {
      fieldNestMs: timeFields(nest),
      fieldSurfaceMs: timeFields(surface),
      npcTickMs: {
        mean: this.npcTick.mean,
        p99: this.npcTick.percentile(99),
        ticks: this.npcTick.count,
      },
      meshChunkMs: {
        mean: this.meshTimes.mean,
        max: this.meshTimes.max,
        chunks: this.meshTimes.count,
      },
      groundMm: this.options.sizeCm * 10,
      saveGrids: saveGridsFor(this.options.sizeCm * 5, new SeededRng(this.options.seed)),
      heapMb: heapMb(),
      bigForest: this.#far ? benchBigForest(this.#far.layout, this.options.seed) : null,
      farBuildMs: this.#far?.meshes.ms ?? null,
    };
  }

  dispose(): void {
    this.#soil.dispose();
    this.#meshing.dispose();
    this.#post.dispose();
    this.scene.dispose();
    this.#renderer?.dispose();
    this.#renderer = null;
  }
}

/** Builds whole fields to goals spread over the graph's walkable cells; mean and max time. */
function timeFields(graph: NavGraph): { mean: number; max: number; cells: number } {
  const field = new DistanceField(graph.cellCount);
  const walkable: number[] = [];
  for (let cell = 0; cell < graph.cellCount; cell++) {
    if (graph.isWalkable(cell)) walkable.push(cell);
  }
  let total = 0;
  let max = 0;
  for (let i = 0; i < BENCH_FIELDS; i++) {
    const goal = walkable[Math.floor((i * walkable.length) / BENCH_FIELDS)] ?? 0;
    const start = performance.now();
    field.reset(graph, goal);
    field.complete();
    const ms = performance.now() - start;
    total += ms;
    max = Math.max(max, ms);
  }
  return { mean: total / BENCH_FIELDS, max, cells: walkable.length };
}

/** Chrome's `performance.memory`, where there is one. */
function heapMb(): number | null {
  const memory = (performance as { memory?: { usedJSHeapSize: number } }).memory;
  return memory ? Math.round(memory.usedJSHeapSize / 1e5) / 10 : null;
}

interface BigForest {
  readonly layout: BigForestLayout;
  readonly meshes: BigForestMeshes;
}

/** The 20 m forest round the fine 2 m one (M7-02b), or null on a smaller ground. */
function bigForestFor(options: GardenSpikeOptions): BigForest | null {
  if (options.sizeCm * 10 <= FOREST.sizeMm) return null;
  const inner = FOREST.sizeMm / 2;
  const layout = layoutBigForest(inner);
  const map = new DetailMap(BIG_FOREST_HALF_MM, inner, options.regionMm);
  return { layout, meshes: buildBigForest(layout, map) };
}
