import { HDRLoader } from 'three/addons/loaders/HDRLoader.js';
import {
  type DataTexture,
  EquirectangularReflectionMapping,
  RepeatWrapping,
  SRGBColorSpace,
  type Texture,
  TextureLoader,
} from 'three/webgpu';

/** A scanned ground: colour, normal, and occlusion–roughness–metalness in one. */
export interface GroundScan {
  readonly color: Texture;
  readonly normal: Texture;
  readonly arm: Texture;
}

export interface LeafScan {
  readonly color: Texture;
  readonly normal: Texture;
}

/** The scanned (CC0) surfaces and light of the realistic look; see public/sample/SOURCES.md. */
export interface ScanTextures {
  readonly garden: GroundScan;
  readonly nest: GroundScan;
  readonly litter: LeafScan;
  readonly leaves: LeafScan;
  readonly sky: DataTexture;
}

const ANISOTROPY = 8;

export async function loadScanTextures(baseUrl: string): Promise<ScanTextures> {
  const loader = new TextureLoader();
  const load = async (name: string, color: boolean): Promise<Texture> => {
    const texture = await loader.loadAsync(`${baseUrl}${name}.webp`);
    texture.wrapS = RepeatWrapping;
    texture.wrapT = RepeatWrapping;
    texture.anisotropy = ANISOTROPY;
    if (color) texture.colorSpace = SRGBColorSpace;
    return texture;
  };
  const ground = async (name: string): Promise<GroundScan> => {
    const [color, normal, arm] = await Promise.all([
      load(name, true),
      load(`${name}_normal`, false),
      load(`${name}_arm`, false),
    ]);
    return { color, normal, arm };
  };
  const leaf = async (name: string): Promise<LeafScan> => {
    const [color, normal] = await Promise.all([load(name, true), load(`${name}_normal`, false)]);
    return { color, normal };
  };
  const [garden, nest, litter, leaves, sky] = await Promise.all([
    ground('forest_ground_04'),
    ground('farm_soil'),
    leaf('leaves_030'),
    leaf('leaves_024'),
    new HDRLoader().loadAsync(`${baseUrl}shady_patch.hdr`),
  ]);
  sky.mapping = EquirectangularReflectionMapping;
  return { garden, nest, litter, leaves, sky };
}

export function disposeScanTextures(scans: ScanTextures): void {
  for (const scan of [scans.garden, scans.nest]) {
    scan.color.dispose();
    scan.normal.dispose();
    scan.arm.dispose();
  }
  for (const scan of [scans.litter, scans.leaves]) {
    scan.color.dispose();
    scan.normal.dispose();
  }
  scans.sky.dispose();
}
