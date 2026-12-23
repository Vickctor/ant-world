import type { HttpAssetSource } from '../assets/HttpAssetSource';
import {
  disposeScanTextures,
  loadScanTextures,
  type ScanTextures,
} from '../gfx/realistic/ScanTextures';
import type { WebGPURenderer } from '../gfx/three';
import {
  ACESFilmicToneMapping,
  Color,
  DirectionalLight,
  Fog,
  HemisphereLight,
  Vector3,
} from '../gfx/three';
import { SceneRoot } from '../scene/SceneRoot';
import { ColonyView } from './ColonyView';
import { GroundView } from './GroundView';
import { PlantsView } from './PlantsView';
import type { SampleQuality } from './sampleQuality';

const SUN_FROM = new Vector3(-78, 92, 142);
const SUN_COLOR = new Color(1, 0.91, 0.78);
const BOUNCE = new Color(0.5, 0.42, 0.33);
const BOUNCE_GROUND = new Color(1, 0.74, 0.5);
const SHADOW_HALF_MM = 125;
const HAZE = new Color(0.3, 0.34, 0.24);
const EXPOSURE = 0.92;

/** Everything in the realistic sample: ground, plants, colony and the forest's light. */
export class SampleScene {
  readonly root = new SceneRoot(HAZE);
  readonly #sun = new DirectionalLight(SUN_COLOR, 4.2);
  readonly #scans: ScanTextures;
  readonly #ground: GroundView;
  readonly #plants: PlantsView;
  readonly colony = new ColonyView();
  readonly #sunView = new Vector3();

  /** `source`: where `pnpm assets:build` put the scans. */
  static async load(source: HttpAssetSource, quality: SampleQuality): Promise<SampleScene> {
    const { assets, sky } = await source.manifest();
    const scans = await loadScanTextures((id) => {
      if (id === 'sky') return { url: source.address(sky ?? id) };
      const entry = assets[id];
      const mean = entry?.kind === 'texture' ? entry.mean : undefined;
      return { url: source.address(entry?.url ?? id), ...(mean && { mean }) };
    });
    return new SampleScene(scans, quality);
  }

  private constructor(scans: ScanTextures, quality: SampleQuality) {
    this.#scans = scans;
    const { scene, camera } = this.root;
    scene.environment = scans.sky;
    scene.environmentIntensity = 1.05;
    scene.environmentRotation.y = 2.2;
    scene.background = scans.sky;
    scene.backgroundBlurriness = 0.22;
    scene.backgroundIntensity = 0.55;
    scene.backgroundRotation.y = 2.2;
    scene.fog = new Fog(HAZE, 330, 720);
    camera.near = 2;
    camera.far = 1_200;
    this.#light(quality.shadowMapSize);
    this.#ground = new GroundView(scans, quality.detail);
    this.#plants = new PlantsView(scans, quality.blades);
    this.root.add(this.#ground.object, this.#plants.object, this.colony.object);
  }

  configure(renderer: WebGPURenderer): void {
    renderer.toneMapping = ACESFilmicToneMapping;
    renderer.toneMappingExposure = EXPOSURE;
  }

  update(timeS: number): void {
    this.colony.update(timeS, this.root.camera.position);
    this.#plants.update(timeS);
    this.#sunView.copy(SUN_FROM).normalize();
    this.#sunView.transformDirection(this.root.camera.matrixWorldInverse);
    this.colony.setSun(this.#sunView);
  }

  dispose(): void {
    this.#ground.dispose();
    this.#plants.dispose();
    this.colony.dispose();
    this.#sun.dispose();
    disposeScanTextures(this.#scans);
  }

  #light(shadowMapSize: number): void {
    const sun = this.#sun;
    sun.position.copy(SUN_FROM);
    sun.target.position.set(0, -28, -20);
    if (shadowMapSize > 0) {
      sun.castShadow = true;
      sun.shadow.mapSize.setScalar(shadowMapSize);
      sun.shadow.radius = 2.2;
      sun.shadow.bias = -0.0004;
      sun.shadow.normalBias = 0.22;
      const box = sun.shadow.camera;
      [box.left, box.right] = [-SHADOW_HALF_MM, SHADOW_HALF_MM];
      [box.bottom, box.top] = [-SHADOW_HALF_MM, SHADOW_HALF_MM];
      [box.near, box.far] = [10, 460];
      box.updateProjectionMatrix();
    }
    // Light thrown back by the sunlit soil reaches into the hollows from below.
    this.root.add(sun, sun.target, new HemisphereLight(BOUNCE, BOUNCE_GROUND, 0.85));
  }
}
