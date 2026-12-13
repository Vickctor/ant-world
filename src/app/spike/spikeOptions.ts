import { type GrassLevel, isGrassLevel } from '@view3d/garden/grassLod';
import type { RenderBackend } from '@view3d/gfx/RendererFactory';
import { SCENE_VIEWS, type SceneView } from '@view3d/scene/ViewSwitcher';

export const GARDEN_CAMERAS = ['overview', 'close'] as const;
/** Where the garden camera starts: the whole patch, or close to the nest entrance. */
export type GardenCamera = (typeof GARDEN_CAMERAS)[number];

/** `/?spike=garden&n=300&backend=webgpu&view=garden&grass=medium&cam=overview&soil=1750` */
export interface GardenSpikeOptions {
  readonly ants: number;
  readonly backend: RenderBackend;
  /** The view shown first; the panel switches it without reloading. */
  readonly view: SceneView;
  readonly grass: GrassLevel;
  readonly camera: GardenCamera;
  /** Triangles per soil chunk of the nest slice (40 chunks). 1750 matches the 70k budget. */
  readonly soilTriangles: number;
  /** A still frame: ants placed by a fixed number of steps, no motion, no wind. */
  readonly freeze: boolean;
  /** The garden camera turns slowly: the grass is re-packed every frame (worst case). */
  readonly orbit: boolean;
  readonly seed: number;
  /**
   * Draws the scene this many times per frame. The slope of GPU time over `repeat` is the
   * true cost of one scene draw: a lightly loaded GPU runs at low clocks, so a single draw's
   * timestamp overstates it.
   */
  readonly repeat: number;
}

export const SPIKE_DEFAULTS: GardenSpikeOptions = {
  ants: 300,
  backend: 'webgpu',
  view: 'garden',
  grass: 'medium',
  camera: 'overview',
  soilTriangles: 1_750,
  freeze: false,
  orbit: false,
  seed: 1,
  repeat: 1,
};

const MAX_ANTS = 4_096;
const MIN_SOIL = 200;
const MAX_SOIL = 20_000;
const MAX_REPEAT = 64;

/** The garden spike options, or null when the URL does not ask for the spike. */
export function parseSpikeOptions(search: string): GardenSpikeOptions | null {
  const params = new URLSearchParams(search);
  if (params.get('spike') !== 'garden') {
    return null;
  }
  const backend = params.get('backend');
  const grass = params.get('grass');
  return {
    ants: integerIn(params.get('n'), 1, MAX_ANTS) ?? SPIKE_DEFAULTS.ants,
    backend: backend === 'webgl2' || backend === 'webgpu' ? backend : SPIKE_DEFAULTS.backend,
    view: oneOf(SCENE_VIEWS, params.get('view')) ?? SPIKE_DEFAULTS.view,
    grass: isGrassLevel(grass) ? grass : SPIKE_DEFAULTS.grass,
    camera: oneOf(GARDEN_CAMERAS, params.get('cam')) ?? SPIKE_DEFAULTS.camera,
    soilTriangles:
      integerIn(params.get('soil'), MIN_SOIL, MAX_SOIL) ?? SPIKE_DEFAULTS.soilTriangles,
    freeze: params.has('freeze'),
    orbit: params.has('orbit'),
    seed: integerIn(params.get('seed'), 0, 2 ** 32 - 1) ?? SPIKE_DEFAULTS.seed,
    repeat: integerIn(params.get('repeat'), 1, MAX_REPEAT) ?? SPIKE_DEFAULTS.repeat,
  };
}

/** The URL query of a variant, for the panel's switch links. */
export function spikeQuery(options: GardenSpikeOptions): string {
  const params = new URLSearchParams({
    spike: 'garden',
    n: String(options.ants),
    backend: options.backend,
    view: options.view,
    grass: options.grass,
    cam: options.camera,
    soil: String(options.soilTriangles),
  });
  if (options.seed !== SPIKE_DEFAULTS.seed) params.set('seed', String(options.seed));
  if (options.repeat !== SPIKE_DEFAULTS.repeat) params.set('repeat', String(options.repeat));
  if (options.freeze) params.set('freeze', '');
  if (options.orbit) params.set('orbit', '');
  return `?${params.toString()}`;
}

function oneOf<T extends string>(values: readonly T[], raw: string | null): T | null {
  return values.find((value) => value === raw) ?? null;
}

function integerIn(raw: string | null, min: number, max: number): number | null {
  if (raw === null || !/^\d+$/.test(raw)) {
    return null;
  }
  const value = Number(raw);
  return value >= min && value <= max ? value : null;
}
