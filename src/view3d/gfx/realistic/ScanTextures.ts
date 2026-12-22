import { HDRLoader } from 'three/addons/loaders/HDRLoader.js';
import {
  type DataTexture,
  EquirectangularReflectionMapping,
  type Texture,
  TextureLoader,
} from 'three/webgpu';
import { configureTiledTexture, ScanMaps } from './ScanMaps';

export interface LeafScan {
  readonly color: Texture;
  readonly normal: Texture;
}

/** The scanned surfaces and light of the realistic sample (assets-src/scans/scans.json). */
export interface ScanTextures {
  readonly garden: ScanMaps;
  readonly nest: ScanMaps;
  readonly litter: LeafScan;
  readonly leaves: LeafScan;
  readonly sky: DataTexture;
}

export interface FoundScan {
  readonly url: string;
  readonly mean?: readonly [number, number, number];
}

/** `find`: a scan's address and mean colour by its asset id; `sky` is the light's. */
export async function loadScanTextures(find: (id: string) => FoundScan): Promise<ScanTextures> {
  const loader = new TextureLoader();
  const load = async (id: string, data: boolean): Promise<Texture> => {
    const texture = await loader.loadAsync(find(id).url);
    configureTiledTexture(texture, data);
    return texture;
  };
  const ground = async (id: string): Promise<ScanMaps> => {
    const [color, normal, arm] = await Promise.all([
      load(id, false),
      load(`${id}_normal`, true),
      load(`${id}_arm`, true),
    ]);
    return new ScanMaps({ color, normal, arm }, find(id).mean);
  };
  const leaf = async (id: string): Promise<LeafScan> => {
    const [color, normal] = await Promise.all([load(id, false), load(`${id}_normal`, true)]);
    return { color, normal };
  };
  const [garden, nest, litter, leaves, sky] = await Promise.all([
    ground('forest_ground_04'),
    ground('farm_soil'),
    leaf('leaves_030'),
    leaf('leaves_024'),
    new HDRLoader().loadAsync(find('sky').url),
  ]);
  sky.mapping = EquirectangularReflectionMapping;
  return { garden, nest, litter, leaves, sky };
}

export function disposeScanTextures(scans: ScanTextures): void {
  for (const { color, normal, arm } of [scans.garden, scans.nest]) {
    color.value.dispose();
    normal.value.dispose();
    arm.value.dispose();
  }
  for (const scan of [scans.litter, scans.leaves]) {
    scan.color.dispose();
    scan.normal.dispose();
  }
  scans.sky.dispose();
}
