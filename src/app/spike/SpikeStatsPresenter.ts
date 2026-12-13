import type { SampleWindow } from '@application/loop/SampleWindow';
import { Presenter } from '@application/presenters/Presenter';
import type { GrassLevel } from '@view3d/garden/grassLod';
import type { RenderBackend } from '@view3d/gfx/RendererFactory';
import type { SceneView } from '@view3d/scene/ViewSwitcher';
import type { SpikeMeter } from './SpikeMeter';
import type { GardenCamera, GardenSpikeOptions } from './spikeOptions';

/** What the panel shows of the scene's and the model's live state. */
export interface SpikeLiveInfo {
  readonly view: SceneView;
  readonly grassTufts: number;
  readonly grassVisible: number;
  readonly soilChunks: number;
  readonly soilTriangles: number;
  readonly antsOutside: number;
  readonly antsInside: number;
  /** Duration of the NPC ticks (ms). */
  readonly npcTick: SampleWindow;
  /** Worker time per meshed chunk (ms). */
  readonly meshTimes: SampleWindow;
  readonly fieldBuilds: number;
}

export type SpikeStatus = 'loading' | 'running' | 'failed';

export interface SpikeStatsViewModel {
  readonly status: SpikeStatus;
  readonly error: string | null;
  readonly requestedBackend: RenderBackend;
  readonly backend: RenderBackend | null;
  readonly view: SceneView;
  readonly grass: GrassLevel;
  readonly grassTufts: number;
  readonly grassVisible: number;
  readonly camera: GardenCamera;
  readonly ants: number;
  readonly outsideShare: number;
  readonly antsOutside: number;
  readonly antsInside: number;
  readonly soilChunks: number;
  readonly soilTriangles: number;
  readonly npcMean: number;
  readonly npcP99: number;
  readonly meshMean: number;
  readonly meshMax: number;
  readonly meshChunks: number;
  readonly fieldBuilds: number;
  readonly triangles: number;
  readonly drawCalls: number;
  readonly fps: number;
  readonly cpuP50: number;
  readonly cpuP95: number;
  readonly cpuP99: number;
  readonly gpuP50: number;
  readonly gpuP95: number;
  readonly gpuP99: number;
  readonly gpuSamples: number;
  readonly hitches: number;
  readonly frames: number;
}

/** The measurement panel's view model, refreshed at 4 Hz like every presenter. */
export class SpikeStatsPresenter extends Presenter<SpikeStatsViewModel> {
  readonly #meter: SpikeMeter;
  readonly #options: GardenSpikeOptions;
  readonly #scene: SpikeLiveInfo;
  #status: SpikeStatus = 'loading';
  #error: string | null = null;
  #backend: RenderBackend | null = null;

  constructor(meter: SpikeMeter, options: GardenSpikeOptions, scene: SpikeLiveInfo) {
    super(SpikeStatsPresenter.#build(meter, options, scene, 'loading', null, null));
    this.#meter = meter;
    this.#options = options;
    this.#scene = scene;
  }

  running(backend: RenderBackend): void {
    this.#status = 'running';
    this.#backend = backend;
    this.refresh();
  }

  failed(error: unknown): void {
    this.#status = 'failed';
    this.#error = error instanceof Error ? error.message : String(error);
    this.refresh();
  }

  protected compute(): SpikeStatsViewModel {
    return SpikeStatsPresenter.#build(
      this.#meter,
      this.#options,
      this.#scene,
      this.#status,
      this.#error,
      this.#backend,
    );
  }

  static #build(
    meter: SpikeMeter,
    options: GardenSpikeOptions,
    scene: SpikeLiveInfo,
    status: SpikeStatus,
    error: string | null,
    backend: RenderBackend | null,
  ): SpikeStatsViewModel {
    const interval = meter.interval.mean;
    return {
      status,
      error,
      requestedBackend: options.backend,
      backend,
      view: scene.view,
      grass: options.grass,
      grassTufts: scene.grassTufts,
      grassVisible: scene.grassVisible,
      camera: options.camera,
      ants: options.ants,
      outsideShare: options.outside,
      antsOutside: scene.antsOutside,
      antsInside: scene.antsInside,
      soilChunks: scene.soilChunks,
      soilTriangles: scene.soilTriangles,
      npcMean: scene.npcTick.mean,
      npcP99: scene.npcTick.percentile(99),
      meshMean: scene.meshTimes.mean,
      meshMax: scene.meshTimes.max,
      meshChunks: scene.meshTimes.count,
      fieldBuilds: scene.fieldBuilds,
      triangles: meter.triangles,
      drawCalls: meter.drawCalls,
      fps: interval > 0 ? 1_000 / interval : 0,
      cpuP50: meter.cpu.percentile(50),
      cpuP95: meter.cpu.percentile(95),
      cpuP99: meter.cpu.percentile(99),
      gpuP50: meter.gpu.percentile(50),
      gpuP95: meter.gpu.percentile(95),
      gpuP99: meter.gpu.percentile(99),
      gpuSamples: meter.gpu.count,
      hitches: meter.hitches,
      frames: meter.frames,
    };
  }
}
