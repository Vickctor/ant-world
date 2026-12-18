import { type GrassLevel, isGrassLevel } from '@view3d/garden/grassLod';
import type { RenderBackend } from '@view3d/gfx/RendererFactory';
import { SCENE_VIEWS, type SceneView } from '@view3d/scene/ViewSwitcher';
import { REGION_SIZES_MM, type RegionSizeMm } from './bigForest/detailMap';

export const GARDEN_CAMERAS = ['overview', 'close'] as const;
/** Where the garden camera starts: the whole patch, or close to the nest entrance. */
export type GardenCamera = (typeof GARDEN_CAMERAS)[number];

export const SPIKE_SIZES_CM = [50, 100, 200, 2_000] as const;
/**
 * The ground's side (cm): the old patch alone, or a forest round it as a clearing (M7-01);
 * 2000: the 2 m forest in a 20 m one drawn by detail level (M7-02b).
 */
export type SpikeSizeCm = (typeof SPIKE_SIZES_CM)[number];

/** `/?spike=garden&n=300&backend=webgpu&view=garden&grass=medium&cam=overview&outside=50&size=200` */
export interface GardenSpikeOptions {
  readonly ants: number;
  readonly backend: RenderBackend;
  /** The view shown first; the panel switches it without reloading. */
  readonly view: SceneView;
  readonly grass: GrassLevel;
  readonly camera: GardenCamera;
  /**
   * Share of the ants whose goals lie in the garden (0–1; the URL gives percent). Measuring
   * one view at full load: 1 for the garden, 0 for the slice.
   */
  readonly outside: number;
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
  readonly sizeCm: SpikeSizeCm;
  /** The 20 m forest's region side (mm, M7-02b): what one detail level covers. */
  readonly regionMm: RegionSizeMm;
}

export const SPIKE_DEFAULTS: GardenSpikeOptions = {
  ants: 300,
  backend: 'webgpu',
  view: 'garden',
  grass: 'medium',
  camera: 'overview',
  outside: 0.5,
  freeze: false,
  orbit: false,
  seed: 1,
  repeat: 1,
  sizeCm: 50,
  regionMm: 500,
};

const MAX_ANTS = 4_096;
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
    outside: percentIn(params.get('outside')) ?? SPIKE_DEFAULTS.outside,
    freeze: params.has('freeze'),
    orbit: params.has('orbit'),
    seed: integerIn(params.get('seed'), 0, 2 ** 32 - 1) ?? SPIKE_DEFAULTS.seed,
    repeat: integerIn(params.get('repeat'), 1, MAX_REPEAT) ?? SPIKE_DEFAULTS.repeat,
    sizeCm: sizeOf(params.get('size')) ?? SPIKE_DEFAULTS.sizeCm,
    regionMm: regionOf(params.get('region')) ?? SPIKE_DEFAULTS.regionMm,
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
    outside: String(Math.round(options.outside * 100)),
  });
  if (options.seed !== SPIKE_DEFAULTS.seed) params.set('seed', String(options.seed));
  if (options.repeat !== SPIKE_DEFAULTS.repeat) params.set('repeat', String(options.repeat));
  if (options.sizeCm !== SPIKE_DEFAULTS.sizeCm) params.set('size', String(options.sizeCm));
  if (options.regionMm !== SPIKE_DEFAULTS.regionMm) {
    params.set('region', String(options.regionMm / 10));
  }
  if (options.freeze) params.set('freeze', '');
  if (options.orbit) params.set('orbit', '');
  return `?${params.toString()}`;
}

function sizeOf(raw: string | null): SpikeSizeCm | null {
  return SPIKE_SIZES_CM.find((size) => String(size) === raw) ?? null;
}

/** `region` in cm: 25, 50 or 100. */
function regionOf(raw: string | null): RegionSizeMm | null {
  return REGION_SIZES_MM.find((size) => String(size / 10) === raw) ?? null;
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

function percentIn(raw: string | null): number | null {
  const value = integerIn(raw, 0, 100);
  return value === null ? null : value / 100;
}
