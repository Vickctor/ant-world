import { QUALITY_TIERS, type QualityTier } from '@application/ports/SettingsStore';
import type { RenderBackend } from '@view3d/gfx/RendererFactory';
import type { SamplePose } from '@view3d/sample/SampleCameraRig';
import { parseRepeat } from '../launchOptions';

export const SAMPLE_VIEWS = ['section', 'garden', 'nest', 'ant', 'queen'] as const;
export type SampleView = (typeof SAMPLE_VIEWS)[number];

/** `/?sample=realistic&view=nest&quality=high&backend=webgl2&freeze=4` */
export interface SampleOptions {
  readonly view: SampleView;
  readonly quality: QualityTier;
  readonly backend: RenderBackend;
  /** Holds the scene at this second, for comparable pictures; null lets it run. */
  readonly freeze: number | null;
  /** Draws every frame this many times, to measure the GPU. */
  readonly repeat: number;
}

export const SAMPLE_POSES: Readonly<Record<SampleView, SamplePose>> = {
  section: { target: [2, -40, -6], yaw: -0.2, pitch: 0.2, distance: 205 },
  garden: { target: [-2, 1, -20], yaw: 0.3, pitch: 0.4, distance: 108 },
  nest: { target: [0, -58, -5], yaw: 0.12, pitch: 0.06, distance: 104 },
  // The ant's target follows the ant.
  ant: { target: [0, 0, 0], yaw: -0.6, pitch: 0.42, distance: 12 },
  queen: { target: [13, -81, -5], yaw: -0.22, pitch: 0.12, distance: 40 },
};

/** Reads `?sample=…`; null when the page is not the sample. */
export function parseSampleOptions(search: string): SampleOptions | null {
  const params = new URLSearchParams(search);
  if (!params.has('sample')) return null;
  const freeze = Number(params.get('freeze') || Number.NaN);
  return {
    view: SAMPLE_VIEWS.find((view) => view === params.get('view')) ?? 'section',
    quality: QUALITY_TIERS.find((tier) => tier === params.get('quality')) ?? 'medium',
    backend: params.get('backend') === 'webgl2' ? 'webgl2' : 'webgpu',
    freeze: Number.isFinite(freeze) ? freeze : null,
    repeat: parseRepeat(params.get('repeat')),
  };
}
