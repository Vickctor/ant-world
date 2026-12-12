import type { RenderBackend } from '@view3d/gfx/RendererFactory';

export type SpikeHost = 'plain' | 'r3f';

/** `/?spike=crowd&n=300&backend=webgpu&host=plain&soil=1750&freeze` */
export interface CrowdSpikeOptions {
  readonly ants: number;
  readonly backend: RenderBackend;
  readonly host: SpikeHost;
  /** Triangles per soil chunk (40 chunks). 1750 matches the 70k soil budget. */
  readonly soilTriangles: number;
  /** A still frame: ants placed by a fixed number of steps, then no motion (image comparison). */
  readonly freeze: boolean;
  readonly seed: number;
  /**
   * Draws the scene this many times per frame. The slope of GPU time over `repeat` is the
   * true cost of one scene draw: a lightly loaded GPU runs at low clocks, so a single draw's
   * timestamp overstates it.
   */
  readonly repeat: number;
}

export const SPIKE_DEFAULTS: CrowdSpikeOptions = {
  ants: 300,
  backend: 'webgpu',
  host: 'plain',
  soilTriangles: 1_750,
  freeze: false,
  seed: 1,
  repeat: 1,
};

const MAX_ANTS = 4_096;
const MIN_SOIL = 200;
const MAX_SOIL = 20_000;
const MAX_REPEAT = 64;

/** The crowd spike options, or null when the URL does not ask for the spike. */
export function parseSpikeOptions(search: string): CrowdSpikeOptions | null {
  const params = new URLSearchParams(search);
  if (params.get('spike') !== 'crowd') {
    return null;
  }
  const backend = params.get('backend');
  const host = params.get('host');
  return {
    ants: integerIn(params.get('n'), 1, MAX_ANTS) ?? SPIKE_DEFAULTS.ants,
    backend: backend === 'webgl2' || backend === 'webgpu' ? backend : SPIKE_DEFAULTS.backend,
    host: host === 'r3f' || host === 'plain' ? host : SPIKE_DEFAULTS.host,
    soilTriangles:
      integerIn(params.get('soil'), MIN_SOIL, MAX_SOIL) ?? SPIKE_DEFAULTS.soilTriangles,
    freeze: params.has('freeze'),
    seed: integerIn(params.get('seed'), 0, 2 ** 32 - 1) ?? SPIKE_DEFAULTS.seed,
    repeat: integerIn(params.get('repeat'), 1, MAX_REPEAT) ?? SPIKE_DEFAULTS.repeat,
  };
}

/** The URL query of a variant, for the panel's switch links. */
export function spikeQuery(options: CrowdSpikeOptions): string {
  const params = new URLSearchParams({
    spike: 'crowd',
    n: String(options.ants),
    backend: options.backend,
    host: options.host,
    soil: String(options.soilTriangles),
  });
  if (options.seed !== SPIKE_DEFAULTS.seed) params.set('seed', String(options.seed));
  if (options.repeat !== SPIKE_DEFAULTS.repeat) params.set('repeat', String(options.repeat));
  if (options.freeze) params.set('freeze', '');
  return `?${params.toString()}`;
}

function integerIn(raw: string | null, min: number, max: number): number | null {
  if (raw === null || !/^\d+$/.test(raw)) {
    return null;
  }
  const value = Number(raw);
  return value >= min && value <= max ? value : null;
}
