import { Presenter } from '@application/presenters/Presenter';
import type { RenderBackend } from '@view3d/gfx/RendererFactory';
import type { SpikeMeter } from './SpikeMeter';
import type { CrowdSpikeOptions, SpikeHost } from './spikeOptions';

export type SpikeStatus = 'loading' | 'running' | 'failed';

export interface SpikeStatsViewModel {
  readonly status: SpikeStatus;
  readonly error: string | null;
  readonly requestedBackend: RenderBackend;
  readonly backend: RenderBackend | null;
  readonly host: SpikeHost;
  readonly ants: number;
  readonly soilTriangles: number;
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
  readonly #options: CrowdSpikeOptions;
  #status: SpikeStatus = 'loading';
  #error: string | null = null;
  #backend: RenderBackend | null = null;

  constructor(meter: SpikeMeter, options: CrowdSpikeOptions) {
    super(SpikeStatsPresenter.#build(meter, options, 'loading', null, null));
    this.#meter = meter;
    this.#options = options;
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
      this.#status,
      this.#error,
      this.#backend,
    );
  }

  static #build(
    meter: SpikeMeter,
    options: CrowdSpikeOptions,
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
      host: options.host,
      ants: options.ants,
      soilTriangles: options.soilTriangles,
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
